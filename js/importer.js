(() => {
  const PLATE = { blue: [40, 81, 123], red: [123, 51, 29], neutral: [144, 116, 89], assassin: [42, 42, 42] };
  const EMOJI = { "🟦": "blue", "🟥": "red", "⬜": "neutral", "⬛": "assassin" };
  const JA = { red: "赤", blue: "青", neutral: "白", assassin: "黒" };

  // 空行は、ゲームのログで「別のチームのターンに替わった」場所に入る（同じチームが続くときは入らない）。
  // 時間切れで同じチームが続く場合の見分けに使うので、各ターンに blankBefore（直前に空行があったか）を残す。
  function parseLog(text) {
    const turns = [];
    let blank = false;
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) { blank = true; continue; }
      let m;
      if ((m = line.match(/ gives clue (.+) (\S+)$/))) turns.push({ word: m[1], count: m[2], taps: [], ended: false, blankBefore: turns.length > 0 && blank });
      else if ((m = line.match(/^(\S+) .*? taps (.+)$/)) && turns.length) turns.at(-1).taps.push({ word: m[2], color: EMOJI[m[1].replace("\uFE0F", "")] });
      else if (/ends guessing$/.test(line) && turns.length) turns.at(-1).ended = true;
      else throw new Error(`解釈できないログの行です: ${line}`);
      blank = false;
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
  let inkBuf = new Float64Array(0); // 領域の「文字らしさ」の表（使い回す）
  function glyph({ data, width }, r, floor) {
    // 領域の各画素の「文字らしさ」(0〜1)を、最初に1回だけ表にする（同じ計算を何度も繰り返さない。結果は従来と同じ）
    if (inkBuf.length < r.w * r.h) inkBuf = new Float64Array(r.w * r.h);
    const map = inkBuf, span = 235 - floor;
    for (let y = 0; y < r.h; y++) {
      let p = ((r.y + y) * width + r.x) * 4;
      for (let x = 0; x < r.w; x++, p += 4) map[y * r.w + x] = Math.max(0, Math.min(1, (Math.min(data[p], data[p + 1], data[p + 2]) - floor) / span));
    }
    let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if (map[(y - r.y) * r.w + (x - r.x)] > 0.5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    if (x1 < 0) return null;
    const W = 96, H = 24, bw = x1 - x0 + 1, bh = y1 - y0 + 1, v = new Float32Array(W * H);
    // 標本を取る位置は、列・行ごとに先に決めておく
    const xs = new Int32Array(W * 3), ys = new Int32Array(H * 3);
    for (let i = 0; i < W; i++) for (let a = 0; a < 3; a++) xs[i * 3 + a] = x0 + Math.floor(((i + (a + 0.5) / 3) / W) * bw) - r.x;
    for (let j = 0; j < H; j++) for (let b = 0; b < 3; b++) ys[j * 3 + b] = (y0 + Math.floor(((j + (b + 0.5) / 3) / H) * bh) - r.y) * r.w;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let sum = 0;
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) sum += map[ys[j * 3 + b] + xs[i * 3 + a]];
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
    // 文字が描かれた範囲（余白を十分に付ける）だけを取り出して調べる。全体を調べる場合と結果は同じで、速い
    const m = g.measureText(word);
    let rx = 0, ry = 0, rw = 480, rh = 64;
    if (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent > 0) {
      rx = Math.max(0, Math.floor(8 - m.actualBoundingBoxLeft) - 6);
      ry = Math.max(0, Math.floor(32 - m.actualBoundingBoxAscent) - 6);
      rw = Math.min(480, Math.ceil(8 + m.actualBoundingBoxRight) + 6) - rx;
      rh = Math.min(64, Math.ceil(32 + m.actualBoundingBoxDescent) + 6) - ry;
      if (rw <= 0 || rh <= 0) { rx = 0; ry = 0; rw = 480; rh = 64; }
    }
    return glyph(g.getImageData(rx, ry, rw, rh), { x: 0, y: 0, w: rw, h: rh }, 40);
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
    // ログにない単語：まず1文字ずつ読む。その結果が辞書の単語と一致すれば、それを採用する。
    // 一致しないとき（漢字を含む単語など）だけ、辞書の全単語との見比べ（重い処理）に進む。
    // どちらも裏付けがないので、必ず確認対象にする
    for (const c of cells.filter((c) => !c.word)) {
      const chars = window.CharReader.readText(img, c.area, c.floor);
      const text = chars.text, mixed = /[A-Z0-9]/.test(text) && /[ぁ-ヺー]/.test(text); // 英数字とかなの混在は誤読とみなす
      Object.assign(c, { charText: chars.text, charScore: chars.score, kana: chars.kana, latin: chars.latin });
      if (known.has(text) && chars.score >= CHAR_OK) { c.word = text; continue; } // 辞書の単語と一致する読み方
      const [a] = rest.map((w) => ({ w, s: similarity(c.shape, shapeOf(w)) })).sort((a, b) => b.s - a.s);
      Object.assign(c, { dictWord: a.w, dictScore: a.s });
      if (a.s >= DICT_SURE) c.word = a.w;
      else c.word = text && !mixed && chars.score >= CHAR_OK ? text : a.w; // 辞書にない単語
    }
    return debug ? cells : cells.map(({ word, color, sure }) => ({ word, color, sure }));
  }

  // 25枚の色の枚数を検査して、先攻と単語の一覧を返す。単語が空欄のカードは「#番号」とし、同じ単語が複数あってもよい
  function validateCards(cells) {
    const count = (c) => cells.filter((x) => x.color === c).length;
    const firstTeam = count("blue") > count("red") ? "blue" : "red";
    const other = firstTeam === "red" ? "blue" : "red";
    if (count(firstTeam) !== 9 || count(other) !== 8 || count("assassin") !== 1 || count("neutral") !== 7) throw new Error(`色の枚数が不正です（赤${count("red")}、青${count("blue")}、白${count("neutral")}、黒${count("assassin")}。先攻9・後攻8・白7・黒1にしてください）`);
    const words = cells.map((c, i) => c.word.trim() || `#${i + 1}`);
    return { firstTeam, other, words };
  }

  // 各ターンの手番（チーム）を、選ばれたカードの色だけから決める。ヒントを出した人の名前は使わない。
  // ・最後の1枚以外は自チームの色のはず（外れた時点でターンが終わるため）。
  // ・手番は先攻から交互に進むが、時間切れでターンが飛ばされると同じチームが続く。
  //   そこで、飛ばされたターンの数が最も少なくなるように、各ターンを「何番目の手番か」に割り当てる。
  // sameTeam[i]（i番目のターンが、直前のターンと同じチームか）が分かるときは、それも条件にする
  function assignSlots(firstTeam, other, allowedTeams, sameTeam = null) {
    const teamOf = (s) => (s % 2 ? other : firstTeam);
    const S = allowedTeams.length * 2 + 2, INF = 1e9;
    const cost = allowedTeams.map(() => new Array(S).fill(INF));
    const from = allowedTeams.map(() => new Array(S).fill(-1));
    allowedTeams.forEach((allowed, i) => {
      for (let s = 0; s < S; s++) {
        if (!allowed.includes(teamOf(s))) continue;
        if (i === 0) { cost[0][s] = s; continue; }
        for (let p = 0; p < s; p++) {
          // 同じチームなら手番の間隔は偶数、別のチームなら奇数
          if (sameTeam && sameTeam[i] !== undefined && ((s - p) % 2 === 0) !== sameTeam[i]) continue;
          const c = cost[i - 1][p] + (s - p - 1);
          if (c < cost[i][s]) { cost[i][s] = c; from[i][s] = p; }
        }
      }
    });
    const last = allowedTeams.length - 1;
    let s = 0;
    for (let k = 1; k < S; k++) if (cost[last][k] < cost[last][s]) s = k;
    if (cost[last][s] >= INF) throw new Error("ログからターンのチームを決められませんでした");
    const slots = [];
    for (let i = last; i >= 0; i--) { slots[i] = s; s = from[i][s]; }
    return { slots, teamOf };
  }

  // ゲームが決着したか：暗殺者を選んだ、または、どちらかのチームのカードが全部めくられた
  function isGameOver(revealed, cells) {
    const idx = [...revealed];
    if (idx.some((i) => cells[i]?.color === "assassin")) return true;
    return ["red", "blue"].some((color) => {
      const all = cells.map((c, i) => (c.color === color ? i : -1)).filter((i) => i >= 0);
      return all.length > 0 && all.every((i) => revealed.has(i));
    });
  }

  // 1ターン = { team, skipped（ヒントを出せないまま時間切れ）, word, count, cards（選んだカードの番号の列）, ended（推測終了） }。
  // ここから、棋譜の操作（ヒント・カード選択・✓・⏱・ターン終了）を、次の規則で自動で決める。
  //  ・推測終了にチェックがある → ✓ とターン終了
  //  ・最後に選んだカードが自チームの色ではない（外れ）／ヒントの枚数+1枚に達した → ターン終了
  //  ・ゲームが決着した → 何も足さない
  //  ・どの終了条件も満たさないまま次のターンがある → 途中で時間切れ（⏱ とターン終了）
  //  ・最新のターンで、どの終了条件も満たさない → ターン終了は入れない（進行中）
  //  ・skipped のターン → ⏱ とターン終了
  // info.timeouts に、時間切れとして補った箇所を書き込む（画面での案内用）
  function turnsToActions(list, cells, info = {}) {
    info.timeouts ??= [];
    const out = [], revealed = new Set();
    const clueWord = (from, step) => { for (let k = from; k >= 0 && k < list.length; k += step) if (!list[k].skipped) return list[k].word; return null; };
    list.forEach((t, n) => {
      const team = t.team;
      if (t.skipped) {
        out.push({ type: "timeout", team }, { type: "endTurn", team });
        info.timeouts.push({ kind: "skip", team, prev: clueWord(n - 1, -1), next: clueWord(n + 1, 1) });
        return;
      }
      out.push({ type: "clue", team, word: t.word.trim(), count: t.count });
      for (const ci of t.cards) { out.push({ type: "guess", team, cardIndex: ci }); revealed.add(ci); }
      if (isGameOver(revealed, cells)) return;
      const lastColor = t.cards.length ? cells[t.cards.at(-1)]?.color : null;
      const missed = lastColor && lastColor !== team;
      const limit = Number.isFinite(t.count) && t.count >= 1 && t.cards.length >= t.count + 1;
      if (t.ended && !limit) out.push({ type: "check", team }, { type: "endTurn", team });
      else if (missed || limit) out.push({ type: "endTurn", team });
      else if (n < list.length - 1) {
        out.push({ type: "timeout", team }, { type: "endTurn", team });
        info.timeouts.push({ kind: "mid", team, word: t.word.trim() });
      }
    });
    return out;
  }

  // ログから、ターンの一覧（上の形）と、盤面の単語を作る
  function buildTurns(cells, logTurns, info = {}) {
    const { firstTeam, other, words } = validateCards(cells);
    const used = new Set();
    const parsed = logTurns.map((t, n) => {
      const raw = String(t.count).trim();
      const num = /^(∞|inf(inity)?|unlimited|無制限|無限大?)$/i.test(raw) ? Infinity : Number(raw);
      if (num !== Infinity && (!Number.isInteger(num) || num < 0 || num > 9)) throw new Error(`この形式で保存できない枚数です: ${t.count}`);
      const taps = t.taps.map((tap) => {
        const same = words.map((_, k) => k).filter((k) => words[k] === tap.word && !used.has(k));
        if (!same.length) throw new Error(`盤面にない単語です: ${tap.word}`);
        const i = same.find((k) => !tap.color || cells[k].color === tap.color) ?? same[0];
        if (tap.color && tap.color !== cells[i].color) throw new Error(`「${tap.word}」の色がログ（${JA[tap.color]}）と違います`);
        used.add(i);
        return { i, color: cells[i].color };
      });
      // 最後以外のカードが全部同じチームの色なら、そのチームの手番
      const body = taps.slice(0, -1).map((x) => x.color);
      let allowed = ["red", "blue"];
      if (body.length) {
        if (!["red", "blue"].includes(body[0]) || body.some((c) => c !== body[0])) throw new Error(`${n + 1}番目のヒント「${t.word}」：選ばれたカードの色が不自然です（最後の1枚以外は自チームの色のはずです）`);
        allowed = [body[0]];
      }
      // 「ends guessing」で自分から終えたなら、最後のカードは自チームの色のはず（外れた後には終えられない）
      if (t.ended && taps.length) {
        const lastColor = taps.at(-1).color;
        allowed = allowed.filter((x) => x === lastColor);
        if (!allowed.length) throw new Error(`${n + 1}番目のヒント「${t.word}」：最後に選んだカードの色と、回答を終えたチームが合いません`);
      }
      return { t, num, taps, allowed };
    });
    // 空行の情報があれば手がかりにする。カードの色と食い違うときは、空行を使わずに判定する
    const allowedList = parsed.map((p) => p.allowed);
    const hasBlankInfo = logTurns.slice(1).some((t) => t.blankBefore);
    const sameTeam = hasBlankInfo ? logTurns.map((t, n) => (n > 0 ? !t.blankBefore : undefined)) : null;
    let assigned;
    try {
      assigned = assignSlots(firstTeam, other, allowedList, sameTeam);
    } catch (err) {
      if (!sameTeam) throw err;
      assigned = assignSlots(firstTeam, other, allowedList, null);
      info.blankLinesIgnored = true;
    }
    const { slots, teamOf } = assigned;
    // 前のターンとの間に飛ばされた手番があれば、時間切れのターンとして補う
    const model = [];
    let prevSlot = -1;
    parsed.forEach((p, n) => {
      for (let s = prevSlot + 1; s < slots[n]; s++) model.push({ team: teamOf(s), skipped: true, word: "", count: 1, cards: [], ended: false });
      prevSlot = slots[n];
      model.push({ team: teamOf(slots[n]), skipped: false, word: p.t.word, count: p.num, cards: p.taps.map((x) => x.i), ended: !!p.t.ended });
    });
    return { firstTeam, words, model };
  }

  function buildKifu(cells, logTurns, info = {}) {
    info.timeouts = [];
    const { firstTeam, words, model } = buildTurns(cells, logTurns, info);
    const actions = turnsToActions(model, cells, info);
    return { version: 1, firstTeam, cards: cells.map((c, index) => ({ index, word: words[index], color: c.color })), actions };
  }

  // ログだけから盤面を作る：ログに出た単語を、出た順に並べる（実際の位置は分からない）。
  // 出なかったカードは空欄にし、色は「先攻9・後攻8・白7・黒1」になるように仮に割り当てる。
  function cellsFromLog(logTurns) {
    const cells = [], seen = new Set();
    for (const t of logTurns) for (const tap of t.taps) {
      if (seen.has(tap.word)) continue;
      seen.add(tap.word);
      cells.push({ word: tap.word, color: tap.color || "neutral", sure: true });
    }
    if (cells.length > 25) throw new Error(`ログに出る単語が25個を超えています（${cells.length}個）`);
    // 先攻：最初に2枚以上選んだターンの色（最後の1枚以外は自チームの色）。分からなければ赤
    const lead = logTurns.find((t) => t.taps.length >= 2 && ["red", "blue"].includes(t.taps[0].color));
    const first = lead ? lead.taps[0].color : "red";
    const need = { [first]: 9, [first === "red" ? "blue" : "red"]: 8, neutral: 7, assassin: 1 };
    for (const c of cells) need[c.color] = (need[c.color] ?? 0) - 1;
    const rest = Object.entries(need).flatMap(([color, n]) => Array(Math.max(0, n)).fill(color));
    while (cells.length < 25) cells.push({ word: "", color: rest.shift() ?? "neutral", sure: false });
    return cells;
  }

  // 何もない状態の盤面（単語は空欄、色は先攻赤9・後攻青8・白7・黒1）
  function defaultCells() {
    return [...Array(9).fill("red"), ...Array(8).fill("blue"), ...Array(7).fill("neutral"), "assassin"].map((color) => ({ word: "", color, sure: true }));
  }

  // 画像ファイルから25マスを読み取る（turns を省くと、ログなしで読む）
  async function readImage(file, turns = [{ word: "", count: "0", taps: [], ended: false }]) {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1200 / bmp.width);
    const cv = Object.assign(document.createElement("canvas"), { width: Math.round(bmp.width * scale), height: Math.round(bmp.height * scale) });
    const g = cv.getContext("2d");
    g.drawImage(bmp, 0, 0, cv.width, cv.height);
    return readBoard(g.getImageData(0, 0, cv.width, cv.height), turns, window.KifuCodec.words);
  }

  // 取っ手をつかんで別のカードの上で離すと、2枚のカードを入れ替える（マウスでも指でも動くよう、ポインターイベントで実装）
  function startDrag(e, from, srcBox, container, onSwap) {
    if (e.button) return;
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const ghost = Object.assign(document.createElement("div"), { className: "drag-ghost", textContent: srcBox.querySelector("input").value || `#${from + 1}` });
    document.body.append(ghost);
    srcBox.classList.add("dragging");
    let target = null, last = e, raf = 0;
    const indexOf = (box) => [...container.children].indexOf(box);
    const move = (ev) => {
      last = ev;
      ghost.style.left = `${ev.clientX + 12}px`;
      ghost.style.top = `${ev.clientY + 12}px`;
      const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".import-card");
      target?.classList.remove("drop-target");
      target = under && container.contains(under) && under !== srcBox ? under : null;
      target?.classList.add("drop-target");
    };
    // 画面の上下の端に近づけている間は、自動でスクロールする（盤面が画面に収まらない場合のため）
    const tick = () => {
      const y = last.clientY, dy = y < 70 ? -6 : y > window.innerHeight - 70 ? 6 : 0;
      if (dy) { window.scrollBy(0, dy); move(last); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const end = (commit) => {
      cancelAnimationFrame(raf);
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", cancel);
      handle.removeEventListener("lostpointercapture", cancel);
      ghost.remove();
      srcBox.classList.remove("dragging");
      target?.classList.remove("drop-target");
      if (commit && target) onSwap(from, indexOf(target));
    };
    const up = () => end(true);
    const cancel = () => end(false);
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", cancel);
    handle.addEventListener("lostpointercapture", cancel); // 取っ手が画面から消えた場合も、後始末をする
    move(e);
  }

  // 5×5の盤面を、単語の入力欄と色の選択欄つきで表示する（変更は cells に反映され、container に cellchange が届く）。
  // onSwap を渡すと、各カードの上の取っ手をドラッグして、カードを入れ替えられる。
  function renderCells(container, cells, { onSwap } = {}) {
    container.innerHTML = "";
    cells.forEach((c, i) => {
      const box = document.createElement("div");
      box.className = `card import-card color-${c.color}${c.sure ? "" : " unsure"}`;
      const input = Object.assign(document.createElement("input"), { value: c.word, placeholder: `#${i + 1}`, ariaLabel: `${i + 1}枚目の単語` });
      input.addEventListener("input", () => { c.word = input.value; box.classList.remove("unsure"); container.dispatchEvent(new Event("cellchange")); });
      const select = document.createElement("select");
      select.ariaLabel = `${i + 1}枚目の色`;
      for (const k of Object.keys(JA)) select.add(new Option(JA[k], k, false, k === c.color));
      select.addEventListener("change", () => { box.classList.replace(`color-${c.color}`, `color-${select.value}`); c.color = select.value; container.dispatchEvent(new Event("cellchange")); });
      if (onSwap) {
        const handle = Object.assign(document.createElement("span"), { className: "drag-handle", textContent: "⠿", title: "ドラッグして入れ替え", ariaLabel: `${i + 1}枚目のカードをドラッグして入れ替え` });
        handle.setAttribute("role", "button");
        handle.addEventListener("pointerdown", (e) => startDrag(e, i, box, container, onSwap));
        box.append(handle);
      }
      box.append(input, select);
      container.append(box);
    });
  }

  window.KifuImporter = { parseLog, readBoard, buildKifu, buildTurns, turnsToActions, isGameOver, validateCards, readImage, renderCells, cellsFromLog, defaultCells, JA };
})();
