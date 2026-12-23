// 単語ラベルの文字を1文字ずつ読む。
// 対象はひらがな・カタカナ（ー含む）・英大文字・数字。漢字は読まない。
// 文字ごとの見本をフォントで描き、ラベルの文字列と見比べて、文字の区切りと中身を同時に決める。
(() => {
  const EM = 20; // 比較時の文字の大きさ（px）
  const SS = 4; // 見本を描くときの拡大率
  const LATIN_BIAS = 0.05; // 英数字の読み取りに課す減点（かなの読み取りとの比較用）
  const TAU = 0.3; // これ未満の一致度の文字は、点数がマイナスになる
  const FONT = '700 SIZEpx "Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic", Meiryo, sans-serif';

  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCharCode(a + i));
  const CHARS = [...range(0x3041, 0x3096), ...range(0x30a1, 0x30fa), "ー"]; // 1文字ずつ区切って読む方式の対象はかなのみ（英数字は下の別方式）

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

  // ---- 英大文字・数字：すき間で文字を切り分け、1文字ずつ形で見分ける ----
  // ゲームの英字は縦長の細いフォントなので、幅を無視して形だけを比べる（縦横を決まった大きさに引き伸ばす）。
  // 「I」は引き伸ばすと真っ白な板になるので、細い塊は「I」として別に扱う。
  const LW = 14, LH = 24, NARROW = 0.3, ASPECT_W = 0.25;
  const LETTERS = range(65, 90), DIGITS = range(48, 57);
  let latinTemplates;

  // 範囲 [xa,xb]×[ya,yb] の明るさを、LW×LH に引き伸ばして平均を引き、長さ1にそろえる
  function shapeVector(get, xa, xb, ya, yb) {
    const v = new Float32Array(LW * LH), w = xb - xa + 1, h = yb - ya + 1;
    for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
      let t = 0;
      for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) {
        t += get(Math.floor(xa + ((x + (a + 0.5) / 3) / LW) * w), Math.floor(ya + ((y + (b + 0.5) / 3) / LH) * h));
      }
      v[y * LW + x] = t / 9;
    }
    return normalize(v) ? v : null;
  }

  function latinGlyphs() {
    if (latinTemplates) return latinTemplates;
    const S = 64, cv = Object.assign(document.createElement("canvas"), { width: S * 2, height: S * 2 });
    const g = cv.getContext("2d", { willReadFrequently: true });
    latinTemplates = [];
    for (const ch of [...LETTERS, ...DIGITS]) {
      if (ch === "I") continue; // 「I」は引き伸ばすと真っ白な板になるので、細い塊として別に扱う
      g.fillStyle = "#000"; g.fillRect(0, 0, cv.width, cv.height);
      g.fillStyle = "#fff"; g.font = FONT.replace("SIZE", S); g.textBaseline = "middle"; g.fillText(ch, S / 2, S);
      const d = g.getImageData(0, 0, cv.width, cv.height).data;
      const px = (x, y) => (x < 0 || y < 0 || x >= cv.width || y >= cv.height ? 0 : d[(y * cv.width + x) * 4] / 255);
      let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (px(x, y) > 0.5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const v = shapeVector(px, x0, x1, y0, y1);
      if (v) latinTemplates.push({ ch, v, asp: (x1 - x0 + 1) / (y1 - y0 + 1), digit: ch >= "0" && ch <= "9" });
    }
    // フォントによって「M」は形が大きく違う（中央のVが途中で止まる形がある）ので、図形で描いた見本も加える
    const m = new Path2D("M0 0H12L20 20L28 0H40V56H29V16L22 28H18L11 16V56H0Z");
    g.fillStyle = "#000"; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = "#fff"; g.setTransform(2, 0, 0, 2, 20, 10); g.fill(m); g.setTransform(1, 0, 0, 1, 0, 0);
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    const px = (x, y) => (x < 0 || y < 0 || x >= cv.width || y >= cv.height ? 0 : d[(y * cv.width + x) * 4] / 255);
    const v = shapeVector(px, 20, 100, 10, 122);
    if (v) latinTemplates.push({ ch: "M", v, asp: 81 / 113, digit: false });
    return latinTemplates;
  }

  // 1つの塊 [xa,xb] の形を取り出す（縦は塊の中の文字部分だけ）
  function partShape(ink, xa, xb, box) {
    let y0 = 1e9, y1 = -1;
    for (let y = box.y0; y <= box.y1; y++) for (let x = xa; x <= xb; x++) if (ink(x, y) > 0.5) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (y1 < 0) return null;
    const asp = (xb - xa + 1) / (y1 - y0 + 1);
    return { asp, narrow: asp < NARROW, v: asp < NARROW ? null : shapeVector(ink, xa, xb, y0, y1) };
  }

  const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  const NARROW_SCORE = 0.9; // 細い塊（I）の一致度として扱う値
  const shapeScore = (p) => (!p.v ? (p.narrow ? NARROW_SCORE : -1) : Math.max(...latinGlyphs().map((t) => dot(p.v, t.v))));

  function readLatin(ink, box) {
    const cols = [];
    for (let x = box.x0; x <= box.x1; x++) {
      let n = 0;
      for (let y = box.y0; y <= box.y1; y++) if (ink(x, y) > 0.5) n++;
      cols.push(n);
    }
    const blobs = [];
    for (let i = 0, s = -1; i <= cols.length; i++) {
      if (i < cols.length && cols[i] > 0) { if (s < 0) s = i; } else if (s >= 0) { blobs.push([s + box.x0, i - 1 + box.x0]); s = -1; }
    }
    const H = box.y1 - box.y0 + 1;
    const wide = blobs.map(([a, b]) => b - a + 1).filter((w) => w >= H * 0.4).sort((a, b) => a - b);
    // 1文字の幅の見積もり。くっついた塊が多くても引きずられないよう、高さからの上限も掛ける
    const med = Math.min(wide.length ? wide[wide.length >> 1] : H * 0.55, H * 0.62);
    // くっついた文字を考えて、1〜3文字に分けた場合を比べる（分けた方が明らかに良いときだけ分ける）
    const parts = [];
    for (const [a, b] of blobs) {
      const width = b - a + 1;
      let best = null;
      for (let k = 1; k <= 3; k++) {
        if (k > 1 && width < med * (k - 0.6)) break;
        const r = Math.max(1, Math.round(med * 0.3));
        const options = []; // 切り方の候補（各文字の左右の端）
        if (k === 1) options.push([[a, b]]);
        else if (k === 2) {
          // 2文字：切れ目の位置と、重なり（Tの横棒がAにかぶる場合など）を変えて試す
          const mid = Math.round(a + width / 2);
          for (let cut = mid - r; cut <= mid + r; cut++) for (const o of [0, 2, 4]) options.push([[a, cut], [cut + 1 - o, b]]);
        } else {
          const cuts = [a];
          for (let i = 1; i < k; i++) {
            const mid = Math.round(a + (width * i) / k);
            let cut = mid;
            for (let x = mid - r; x <= mid + r; x++) if (x > cuts.at(-1) + 1 && x < b - 1 && cols[x - box.x0] < cols[cut - box.x0]) cut = x;
            cuts.push(cut);
          }
          cuts.push(b + 1);
          options.push(Array.from({ length: k }, (_, i) => [cuts[i], cuts[i + 1] - 1]));
        }
        for (const opt of options) {
          if (opt.some(([x0, x1]) => x1 - x0 < 1)) continue;
          const ps = opt.map(([x0, x1]) => partShape(ink, x0, x1, box));
          if (ps.some((p) => !p)) continue;
          const mean = ps.reduce((t, p) => t + shapeScore(p), 0) / k;
          // 分けた場合は、分けない場合より明らかに良いときだけ採る
          if (!best || mean > best.mean + (best.k === k ? 0 : 0.02)) best = { ps, mean, k };
        }
      }
      if (best) parts.push(...best.ps);
    }
    if (!parts.length) return { text: "", score: -1 };
    const T = latinGlyphs(), letters = T.filter((t) => !t.digit), digits = T.filter((t) => t.digit);
    const rank = (p, pool, f) => pool.map((t) => ({ t, s: dot(p.v, t.v), adj: dot(p.v, t.v) - ASPECT_W * Math.abs(Math.log(p.asp / (t.asp * f))) })).sort((x, y) => y.adj - x.adj)[0];
    // 1回目：形だけで読み、フォントの細さの係数 f を求める
    const ratios = parts.filter((p) => p.v).map((p) => { const r = rank(p, letters, 1).t; return p.asp / r.asp; }).sort((x, y) => x - y);
    const f = ratios.length ? ratios[ratios.length >> 1] : 1;
    // 数字か英字か：「0」と「O」は紛らわしいので投票から除く
    let dv = 0, lv = 0;
    for (const p of parts.filter((p) => p.v)) {
      const t = rank(p, T, 1).t;
      if (t.digit && t.ch !== "0") dv++;
      else if (!t.digit && t.ch !== "O") lv++;
    }
    // 語の中で数字が多ければ数字を、英字が多ければ英字を少し優先する（同数なら優先しない）。文字ごとに決めるので混在した語も読める
    const digitBias = dv > lv ? 0.05 : dv === lv && dv > 0 ? 0 : -0.05;
    let text = "", sum = 0;
    for (const p of parts) {
      if (!p.v) { text += dv > lv ? "1" : "I"; sum += NARROW_SCORE; continue; }
      const r = T.map((t) => ({ t, s: dot(p.v, t.v), adj: dot(p.v, t.v) - ASPECT_W * Math.abs(Math.log(p.asp / (t.asp * f))) + (t.digit ? digitBias : 0) })).sort((x, y) => y.adj - x.adj)[0];
      text += r.t.ch; sum += r.s;
    }
    // 「0」と「O」は字形が近いので、まわりの文字から決める（数字が多ければ0、そうでなければO）
    text = text.replace(/[0O]/g, dv > lv ? "0" : "O");
    return { text, score: sum / parts.length };
  }

  // ひらがなとカタカナが混ざった読み取りは、多いほうの文字種にそろえる（ベ/べ、ヘ/へ などの取り違え対策）
  function unifyScript(text) {
    const hira = (ch) => ch >= "\u3041" && ch <= "\u3096", kata = (ch) => ch >= "\u30a1" && ch <= "\u30f6";
    const h = [...text].filter(hira).length, k = [...text].filter(kata).length;
    if (!h || !k || h === k) return text;
    const shift = (ch, d) => String.fromCharCode(ch.charCodeAt(0) + d);
    return [...text].map((ch) => (h > k && kata(ch) ? shift(ch, -0x60) : k > h && hira(ch) ? shift(ch, 0x60) : ch)).join("");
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
    const latin = readLatin(ink, box); // 英数字のほうが当てはまる場合に備えて、どちらも読んで良いほうを採る
    // 文字の高さ÷枠の高さ（かな≒0.94、英数字≒0.72）と、縦位置のずれを少しずつ変えて試す
    for (const ratio of [0.72, 0.84, 0.94]) for (const dy of [-0.05, 0, 0.05]) {
      const res = readStrip(strip(ink, box, h / ratio, dy));
      if (res.score > best.score) best = res;
    }
    best = { ...best, text: unifyScript(best.text) };
    return { ...(latin.score - LATIN_BIAS > best.score ? latin : best), kana: best, latin };
  }

  window.CharReader = { readText };
})();
