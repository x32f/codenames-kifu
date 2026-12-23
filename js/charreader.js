// 単語ラベルの文字を1文字ずつ読む。
// 対象はひらがな・カタカナ（ー含む）・英大文字・数字。漢字は読まない。
// 文字ごとの見本をフォントで描き、ラベルの文字列と見比べて、文字の区切りと中身を同時に決める。
(() => {
  const EM = 20; // 比較時の文字の大きさ（px）
  const SS = 4; // 見本を描くときの拡大率
  const TAU = 0.3; // これ未満の一致度の文字は、点数がマイナスになる
  const FONT = '700 SIZEpx "Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic", Meiryo, sans-serif';

  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCharCode(a + i));
  const CHARS = [...range(0x3041, 0x3096), ...range(0x30a1, 0x30fa), "ー", ...range(65, 90), ...range(48, 57)];

  let groups; // 幅ごとにまとめた見本
  function templates() {
    if (groups) return groups;
    const big = EM * SS;
    const cv = Object.assign(document.createElement("canvas"), { width: big * 2, height: big });
    const g = cv.getContext("2d", { willReadFrequently: true });
    g.font = FONT.replace("SIZE", big);
    g.textBaseline = "middle";
    const byWidth = new Map();
    for (const ch of CHARS) {
      const wc = Math.max(3, Math.round(g.measureText(ch).width / SS));
      g.fillStyle = "#000"; g.fillRect(0, 0, cv.width, cv.height);
      g.fillStyle = "#fff"; g.fillText(ch, 0, big / 2);
      const px = g.getImageData(0, 0, wc * SS, big).data;
      const v = new Float32Array(EM * wc);
      for (let y = 0; y < EM; y++) for (let x = 0; x < wc; x++) {
        let s = 0;
        for (let b = 0; b < SS; b++) for (let a = 0; a < SS; a++) s += px[(((y * SS + b) * wc * SS) + x * SS + a) * 4];
        v[y * wc + x] = s / (SS * SS * 255);
      }
      if (!normalize(v)) continue;
      if (!byWidth.has(wc)) byWidth.set(wc, { wc, items: [] });
      byWidth.get(wc).items.push({ ch, v });
    }
    return (groups = [...byWidth.values()]);
  }

  // 平均を引いて長さ1にそろえる（見分けられない真っ白な窓は false）
  function normalize(v) {
    let m = 0;
    for (const a of v) m += a;
    m /= v.length;
    let n = 0;
    for (let i = 0; i < v.length; i++) { v[i] -= m; n += v[i] * v[i]; }
    if (n < 1e-3) return false;
    n = Math.sqrt(n);
    for (let i = 0; i < v.length; i++) v[i] /= n;
    return true;
  }

  // 文字の高さから、1文字分の枠の大きさを仮定して、文字列の帯を作る（枠の高さ = EM）
  function strip(ink, box, E, dy) {
    const s = EM / E, margin = 3 / s;
    const xa = box.x0 - margin, cy = (box.y0 + box.y1 + 1) / 2 + dy * E;
    const W = Math.round((box.x1 - box.x0 + 1 + 2 * margin) * s);
    const v = new Float32Array(EM * W);
    for (let y = 0; y < EM; y++) for (let x = 0; x < W; x++) {
      let t = 0;
      for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) {
        t += ink(Math.floor(xa + ((x + (a + 0.5) / 3) / s)), Math.floor(cy - E / 2 + ((y + (b + 0.5) / 3) / s)));
      }
      v[y * W + x] = t / 9;
    }
    return { v, W };
  }

  // 帯を左から右へ区切りながら、見本との一致度の合計が最大になる読み方を探す
  function readStrip({ v, W }) {
    const G = templates(), NEG = -1e9, size = W + EM * 2;
    const dp = new Float32Array(size).fill(NEG), from = new Array(size);
    for (let p = 0; p <= 4; p++) dp[p] = 0;
    for (let p = 0; p < W - 2; p++) {
      if (dp[p] <= NEG / 2) continue;
      for (const grp of G) {
        const { wc } = grp, win = new Float32Array(EM * wc);
        for (let y = 0; y < EM; y++) for (let x = 0; x < wc; x++) win[y * wc + x] = p + x < W ? v[y * W + p + x] : 0;
        if (!normalize(win)) continue;
        for (const it of grp.items) {
          let s = 0;
          for (let i = 0; i < win.length; i++) s += win[i] * it.v[i];
          const val = dp[p] + wc * (s - TAU);
          for (let j = -1; j <= 1; j++) {
            const q = p + wc + j, cost = val - Math.abs(j) * 0.05;
            if (q > p && q < size && cost > dp[q]) { dp[q] = cost; from[q] = { p, ch: it.ch, s, wc }; }
          }
        }
      }
    }
    let end = -1;
    for (let q = W - 4; q < size; q++) if (dp[q] > NEG / 2 && (end < 0 || dp[q] > dp[end])) end = q;
    if (end < 0) return { text: "", score: -1 };
    let text = "", sum = 0, width = 0;
    for (let q = end; q > 4 && from[q]; q = from[q].p) {
      const f = from[q];
      text = f.ch + text; sum += f.s * f.wc; width += f.wc;
    }
    return { text, score: width ? sum / width : -1 };
  }

  // img: ImageData、r: ラベルの範囲、floor: 文字とみなす明るさの下限
  function readText({ data, width }, r, floor) {
    const ink = (x, y) => {
      if (x < r.x || x >= r.x + r.w || y < r.y || y >= r.y + r.h) return 0;
      const i = (y * width + x) * 4;
      return Math.max(0, Math.min(1, (Math.min(data[i], data[i + 1], data[i + 2]) - floor) / (235 - floor)));
    };
    const box = { x0: 1e9, x1: -1, y0: 1e9, y1: -1 };
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if (ink(x, y) > 0.5) { box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y); }
    }
    if (box.x1 < 0) return { text: "", score: -1 };
    const h = box.y1 - box.y0 + 1;
    let best = { text: "", score: -1 };
    // 文字の高さ÷枠の高さ（かな≒0.94、英数字≒0.72）と、縦位置のずれを少しずつ変えて試す
    for (const ratio of [0.72, 0.84, 0.94]) for (const dy of [-0.05, 0, 0.05]) {
      const res = readStrip(strip(ink, box, h / ratio, dy));
      if (res.score > best.score) best = res;
    }
    return best;
  }

  window.CharReader = { readText };
})();
