(() => {
  const PLATE = { blue: [40, 81, 123], red: [123, 51, 29], neutral: [144, 116, 89], assassin: [42, 42, 42] };
  const EMOJI = { "🟦": "blue", "🟥": "red", "⬜": "neutral", "⬛": "assassin" };
  const JA = { red: "赤", blue: "青", neutral: "白", assassin: "黒" };

  function parseLog(text) {
    const turns = [];
    for (const line of text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
      let m;
      if ((m = line.match(/ gives clue (.+) (\S+)$/))) turns.push({ word: m[1], count: m[2], taps: [], ended: false });
      else if ((m = line.match(/^(\S+) .*? taps (.+)$/)) && turns.length) turns.at(-1).taps.push({ word: m[2], color: EMOJI[m[1].replace("\uFE0F", "")] });
      else if (/ends guessing$/.test(line) && turns.length) turns.at(-1).ended = true;
      else throw new Error(`解釈できないログの行です: ${line}`);
    }
    if (!turns.length) throw new Error("ログにヒントがありません");
    return turns;
  }

  const colorAt = (d, i) => Object.keys(PLATE).find((k) => PLATE[k].every((v, c) => Math.abs(d[i + c] - v) <= 12));
  const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

  // 単語ラベルの色の長方形を探し、5×5 の位置を割り出す
  function detectGrid({ data, width, height }) {
    const mask = new Uint8Array(width * height);
    const names = Object.keys(PLATE);
    for (let p = 0; p < mask.length; p++) mask[p] = names.indexOf(colorAt(data, p * 4)) + 1;
    const seen = new Uint8Array(mask.length), boxes = [];
    for (let s = 0; s < mask.length; s++) {
      if (!mask[s] || seen[s]) continue;
      const stack = [s];
      let n = 0, x0 = width, x1 = 0, y0 = height, y1 = 0;
      seen[s] = 1;
      while (stack.length) {
        const p = stack.pop(), x = p % width, y = (p / width) | 0;
        n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
          if (q >= 0 && q < mask.length && !seen[q] && mask[q] === mask[s]) { seen[q] = 1; stack.push(q); }
        }
      }
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      if (w > width * 0.1 && w < width * 0.2 && w / h > 1.6 && w / h < 4 && n / (w * h) > 0.55) boxes.push({ x: x0 + w / 2, y: y0 + h / 2, w, h });
    }
    const groups = boxes.map((a) => boxes.filter((b) => Math.abs(a.w - b.w) < a.w * 0.07 && Math.abs(a.h - b.h) < a.h * 0.15));
    const best = groups.sort((a, b) => b.length - a.length)[0] || [];
    const w = median(best.map((b) => b.w)), h = median(best.map((b) => b.h));
    const lines = (key, gap) => {
      const out = [];
      for (const v of best.map((b) => b[key]).sort((a, b) => a - b)) {
        if (out.length && v - out.at(-1).at(-1) < gap) out.at(-1).push(v);
        else out.push([v]);
      }
      return out.map(median);
    };
    const xs = best.length ? lines("x", w / 2) : [], ys = best.length ? lines("y", h / 2) : [];
    if (xs.length !== 5 || ys.length !== 5) throw new Error("スクショから5×5の盤面を検出できませんでした。盤面全体が写った画像を使ってください。");
    return ys.flatMap((y) => xs.map((x) => ({ x: Math.round(x - w / 2), y: Math.round(y - h / 2), w: Math.round(w), h: Math.round(h) })));
  }

  function cellColor({ data, width }, r) {
    const votes = {};
    for (let y = r.y; y < r.y + r.h; y += 2) for (let x = r.x; x < r.x + r.w; x += 2) {
      const c = colorAt(data, (y * width + x) * 4);
      if (c) votes[c] = (votes[c] || 0) + 1;
    }
    return Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0] || "neutral";
  }

  // 白い文字を切り出し、大きさをそろえた特徴ベクトルにする
  function glyph({ data, width }, r, floor) {
    const ink = (x, y) => {
      const i = (y * width + x) * 4;
      return Math.max(0, Math.min(1, (Math.min(data[i], data[i + 1], data[i + 2]) - floor) / (235 - floor)));
    };
    let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if (ink(x, y) > 0.5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    if (x1 < 0) return null;
    const W = 96, H = 24, bw = x1 - x0 + 1, bh = y1 - y0 + 1, v = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let sum = 0;
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) sum += ink(x0 + Math.floor(((i + (a + 0.5) / 3) / W) * bw), y0 + Math.floor(((j + (b + 0.5) / 3) / H) * bh));
      v[j * W + i] = sum / 9;
    }
    const blur = v.map((_, k) => {
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += v[k + dy * W + dx] || 0;
      return s / 9;
    });
    const mean = blur.reduce((a, b) => a + b, 0) / blur.length;
    const z = blur.map((a) => a - mean), norm = Math.hypot(...z) || 1;
    return { v: z.map((a) => a / norm), aspect: bw / bh };
  }

  const similarity = (a, b) => {
    if (!a || !b) return -1;
    let s = 0;
    for (let i = 0; i < a.v.length; i++) s += a.v[i] * b.v[i];
    return s - 0.25 * Math.abs(Math.log(a.aspect / b.aspect));
  };

  let canvas;
  function renderWord(word) {
    canvas ||= Object.assign(document.createElement("canvas"), { width: 480, height: 64 });
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#000"; g.fillRect(0, 0, 480, 64);
    g.fillStyle = "#fff"; g.font = '700 32px "Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic", Meiryo, sans-serif';
    g.textBaseline = "middle"; g.fillText(word, 8, 32);
    return glyph(g.getImageData(0, 0, 480, 64), { x: 0, y: 0, w: 480, h: 64 }, 40);
  }

  // codec.js の辞書にない単語の候補（必要に応じて追加）
  const EXTRA_WORDS = ["エージェント", "トリップ", "バミューダ"];

  const DICT_SURE = 0.78; // 辞書の単語とこれ以上一致すれば、辞書の単語を採用する
  const CHAR_OK = 0.6; // 1文字ずつ読んだ結果の一致度がこれ未満なら、使わない

  function readBoard(img, turns, dictionary, debug = false) {
    const cells = detectGrid(img).map((r) => {
      const color = cellColor(img, r), pad = Math.round(r.h * 0.1);
      const floor = Math.max(...PLATE[color]) + 20;
      const area = { x: r.x + pad, y: r.y + pad, w: r.w - 2 * pad, h: r.h - 2 * pad };
      return { color, area, floor, shape: glyph(img, area, floor), word: "", sure: false };
    });
    const cache = new Map();
    const shapeOf = (w) => cache.get(w) || cache.set(w, renderWord(w)).get(w);
    // 先にログの単語を、同じ色のマスに割り当てる
    const logged = new Map(turns.flatMap((t) => t.taps).map((t) => [t.word, t.color]));
    const pairs = [];
    for (const [word, color] of logged) cells.forEach((c, i) => {
      if (!color || color === c.color) pairs.push({ word, i, s: similarity(c.shape, shapeOf(word)) });
    });
    const used = new Set();
    for (const p of pairs.sort((a, b) => b.s - a.s)) {
      if (used.has(p.word) || cells[p.i].word) continue;
      Object.assign(cells[p.i], { word: p.word, sure: p.s > 0.5 });
      used.add(p.word);
    }
    const missing = [...logged.keys()].filter((w) => !used.has(w));
    if (missing.length) throw new Error(`ログの単語を盤面に配置できません: ${missing.join("、")}（スクショとログが同じゲームか確認してください）`);
    const rest = [...new Set([...dictionary, ...EXTRA_WORDS])].filter((w) => !used.has(w));
    const known = new Set(rest);
    for (const c of cells.filter((c) => !c.word)) {
      const [a] = rest.map((w) => ({ w, s: similarity(c.shape, shapeOf(w)) })).sort((a, b) => b.s - a.s);
      // ログにない単語は、辞書とほぼ一致すればその単語（漢字を含む単語もここで読める）、
      // そうでなければ1文字ずつ読んだ結果を使う。どちらも裏付けがないので必ず確認対象にする
      const chars = window.CharReader.readText(img, c.area, c.floor);
      Object.assign(c, { dictWord: a.w, dictScore: a.s, charText: chars.text, charScore: chars.score, kana: chars.kana, latin: chars.latin });
      const text = chars.text, mixed = /[A-Z0-9]/.test(text) && /[ぁ-ヺー]/.test(text); // 英数字とかなの混在は誤読とみなす
      if (known.has(text) && chars.score >= CHAR_OK) c.word = text; // 辞書の単語と一致する読み方
      else if (a.s >= DICT_SURE) c.word = a.w;
      else c.word = text && !mixed && chars.score >= CHAR_OK ? text : a.w; // 辞書にない単語
    }
    return debug ? cells : cells.map(({ word, color, sure }) => ({ word, color, sure }));
  }

  function buildKifu(cells, turns) {
    const count = (c) => cells.filter((x) => x.color === c).length;
    const firstTeam = count("blue") > count("red") ? "blue" : "red";
    const other = firstTeam === "red" ? "blue" : "red";
    if (count(firstTeam) !== 9 || count(other) !== 8 || count("assassin") !== 1) throw new Error(`色の枚数が不正です（赤${count("red")}、青${count("blue")}、黒${count("assassin")}）`);
    const words = cells.map((c) => c.word.trim());
    if (words.some((w) => !w) || new Set(words).size !== 25) throw new Error("空欄か重複した単語があります");
    const actions = [];
    turns.forEach((t, n) => {
      const team = n % 2 ? other : firstTeam;
      const raw = String(t.count).trim();
      const num = /^(∞|inf(inity)?|unlimited|無制限|無限大?)$/i.test(raw) ? Infinity : Number(raw);
      if (num !== Infinity && (!Number.isInteger(num) || num < 0 || num > 9)) throw new Error(`この形式で保存できない枚数です: ${t.count}`);
      actions.push({ type: "clue", team, word: t.word, count: num });
      for (const tap of t.taps) {
        const i = words.indexOf(tap.word);
        if (i < 0) throw new Error(`盤面にない単語です: ${tap.word}`);
        if (tap.color && tap.color !== cells[i].color) throw new Error(`「${tap.word}」の色がログ（${JA[tap.color]}）と違います`);
        actions.push({ type: "guess", team, cardIndex: i });
      }
      if (t.ended) actions.push({ type: "check", team });
      if (t.ended || n < turns.length - 1) actions.push({ type: "endTurn", team });
    });
    return { version: 1, firstTeam, cards: cells.map((c, index) => ({ index, word: words[index], color: c.color })), actions };
  }

  window.KifuImporter = { parseLog, readBoard, buildKifu };

  const $ = (id) => document.getElementById(id);
  let turns, cells;
  const say = (msg, error = false) => { $("importStatus").textContent = msg; $("importStatus").classList.toggle("error", error); };

  $("logFile").addEventListener("change", async (e) => { if (e.target.files[0]) $("logText").value = await e.target.files[0].text(); });

  $("readBtn").addEventListener("click", async () => {
    $("importBoard").innerHTML = ""; $("createBtn").hidden = true;
    try {
      const file = $("shotFile").files[0];
      if (!file) throw new Error("スクショを選んでください");
      turns = parseLog($("logText").value);
      say("読み取り中…");
      await new Promise((r) => setTimeout(r, 30));
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1200 / bmp.width);
      const cv = Object.assign(document.createElement("canvas"), { width: Math.round(bmp.width * scale), height: Math.round(bmp.height * scale) });
      const g = cv.getContext("2d");
      g.drawImage(bmp, 0, 0, cv.width, cv.height);
      cells = readBoard(g.getImageData(0, 0, cv.width, cv.height), turns, window.KifuCodec.words);
      cells.forEach((c, i) => {
        const box = document.createElement("div");
        box.className = `card import-card color-${c.color}${c.sure ? "" : " unsure"}`;
        const input = Object.assign(document.createElement("input"), { value: c.word, ariaLabel: `${i + 1}枚目の単語` });
        input.addEventListener("input", () => { c.word = input.value; box.classList.remove("unsure"); });
        const select = document.createElement("select");
        select.ariaLabel = `${i + 1}枚目の色`;
        for (const k of Object.keys(JA)) select.add(new Option(JA[k], k, false, k === c.color));
        select.addEventListener("change", () => { box.classList.replace(`color-${c.color}`, `color-${select.value}`); c.color = select.value; });
        box.append(input, select);
        $("importBoard").append(box);
      });
      $("createBtn").hidden = false;
      say("単語と色を確認してください。オレンジ枠はログで裏付けできないマスです。");
    } catch (err) { say(err.message, true); }
  });

  $("createBtn").addEventListener("click", async () => {
    try {
      const hash = await window.KifuCodec.encodeKifuToHash(buildKifu(cells, turns));
      $("shareUrlInput").value = `${location.origin}${location.pathname}${hash}`;
      location.hash = hash;
      window.KifuHistory?.add(hash);
      say("棋譜を作成しました。「共有URLをコピー」で共有できます。");
    } catch (err) { say(err.message, true); }
  });
})();
