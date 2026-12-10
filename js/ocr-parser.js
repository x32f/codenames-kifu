(() => {
  const TESSERACT_CDN_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";

  let tesseractLoadPromise = null;
  let workerPromise = null;

  function loadTesseractScript() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (tesseractLoadPromise) return tesseractLoadPromise;

    tesseractLoadPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${TESSERACT_CDN_URL}"]`);
      if (existing) {
        existing.addEventListener("load", () => resolve(window.Tesseract), { once: true });
        existing.addEventListener("error", () => reject(new Error("Tesseract.js の読み込みに失敗しました")), { once: true });
        return;
      }

      const script = document.createElement("script");
      script.src = TESSERACT_CDN_URL;
      script.async = true;
      script.onload = () => {
        if (window.Tesseract) resolve(window.Tesseract);
        else reject(new Error("Tesseract オブジェクトが見つかりません"));
      };
      script.onerror = () => reject(new Error("Tesseract.js の読み込みに失敗しました"));
      document.head.appendChild(script);
    });

    return tesseractLoadPromise;
  }

  async function getJapaneseWorker(onProgress) {
    if (workerPromise) return workerPromise;

    workerPromise = (async () => {
      const Tesseract = await loadTesseractScript();
      const worker = await Tesseract.createWorker("jpn", 1, {
        logger: (m) => {
          if (typeof onProgress === "function" && m && typeof m.progress === "number") {
            onProgress(m);
          }
        }
      });
      return worker;
    })().catch((err) => {
      workerPromise = null;
      throw err;
    });

    return workerPromise;
  }

  function loadImageFromSource(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("画像の読み込みに失敗しました"));
      img.src = src;
    });
  }

  // 割合指定（0〜1）で領域を切り出し、OCR向けに拡大・強調したCanvasを返す
  async function cropAndUpscale(imageSource, rect, scale = 2) {
    const img = await loadImageFromSource(imageSource);
    const sw = img.naturalWidth || img.width;
    const sh = img.naturalHeight || img.height;

    const sx = Math.max(0, Math.floor(sw * rect.x));
    const sy = Math.max(0, Math.floor(sh * rect.y));
    const cw = Math.max(1, Math.floor(sw * rect.w));
    const ch = Math.max(1, Math.floor(sh * rect.h));

    const canvas = document.createElement("canvas");
    canvas.width = cw * scale;
    canvas.height = ch * scale;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, sx, sy, cw, ch, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imageData.data;
    const contrast = 1.3;
    const intercept = 128 * (1 - contrast);

    for (let i = 0; i < d.length; i += 4) {
      const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const v = Math.max(0, Math.min(255, gray * contrast + intercept));
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas;
  }

  function normalizeToken(str) {
    return String(str || "")
      .replace(/[\s\u3000・、。.,!！?？「」『』【】()（）\[\]［］:：;；/\\|｜\-ー_~～'"`✓✔]/g, "")
      .trim();
  }

  function levenshtein(a, b) {
    const s = String(a || "");
    const t = String(b || "");
    const m = s.length;
    const n = t.length;
    if (m === 0) return n;
    if (n === 0) return m;

    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = s[i - 1] === t[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + cost
        );
      }
    }
    return dp[m][n];
  }

  function matchDictionaryWord(rawText, dictWords) {
    const clean = normalizeToken(rawText);
    if (!clean) return { word: "", matched: false, score: 0 };

    const list = Array.isArray(dictWords) && dictWords.length ? dictWords : [];
    if (!list.length) return { word: clean, matched: false, score: 0 };

    if (list.includes(clean)) {
      return { word: clean, matched: true, score: 1 };
    }

    let bestWord = clean;
    let bestScore = -1;

    for (const candidate of list) {
      const dist = levenshtein(clean, candidate);
      const maxLen = Math.max(clean.length, candidate.length, 1);
      let score = 1 - dist / maxLen;

      if (candidate.includes(clean) || clean.includes(candidate)) {
        score += 0.12;
      }

      if (score > bestScore) {
        bestScore = score;
        bestWord = candidate;
      }
    }

    return {
      word: bestScore >= 0.45 ? bestWord : clean,
      matched: bestScore >= 0.45,
      score: Number(bestScore.toFixed(3))
    };
  }

  async function recognizeText(imageSource, onProgress) {
    const worker = await getJapaneseWorker(onProgress);
    const { data } = await worker.recognize(imageSource);
    return String(data?.text || "");
  }

  // 盤面5x5を25マスに切り出して1マスずつOCRする
  async function parseBoardFromImage(imageSource, dictWords = [], onProgress) {
    const boardCanvas = await cropAndUpscale(
      imageSource,
      { x: 0.015, y: 0.31, w: 0.97, h: 0.45 },
      1.5
    );

    const cols = 5;
    const rows = 5;
    const cellW = Math.floor(boardCanvas.width / cols);
    const cellH = Math.floor(boardCanvas.height / rows);
    const cards = [];

    for (let idx = 0; idx < 25; idx++) {
      const r = Math.floor(idx / cols);
      const c = idx % cols;

      const tileCanvas = document.createElement("canvas");
      const padX = Math.floor(cellW * 0.06);
      const cropY = Math.floor(cellH * 0.52);
      const cropH = Math.floor(cellH * 0.44);
      tileCanvas.width = Math.max(1, (cellW - padX * 2) * 2);
      tileCanvas.height = Math.max(1, cropH * 2);

      const tctx = tileCanvas.getContext("2d");
      tctx.drawImage(
        boardCanvas,
        c * cellW + padX,
        r * cellH + cropY,
        cellW - padX * 2,
        cropH,
        0,
        0,
        tileCanvas.width,
        tileCanvas.height
      );

      if (typeof onProgress === "function") {
        onProgress({ status: "board", progress: (idx + 1) / 25, index: idx });
      }

      const rawText = await recognizeText(tileCanvas);
      const matched = matchDictionaryWord(rawText, dictWords);
      cards.push({
        index: idx,
        raw: normalizeToken(rawText),
        word: matched.word,
        color: "neutral",
        confidence: matched.score
      });
    }

    return cards;
  }

  // GAME LOG 枠を切り出して拡大OCRする
  async function recognizeGameLogFromImage(imageSource, onProgress) {
    const logCanvas = await cropAndUpscale(
      imageSource,
      { x: 0.28, y: 0.08, w: 0.44, h: 0.22 },
      2.5
    );
    return recognizeText(logCanvas, onProgress);
  }

  function parseBoardFromText(rawText, dictWords = []) {
    const tokens = String(rawText || "")
      .split(/\r?\n/)
      .map((line) => normalizeToken(line))
      .filter(Boolean);

    const cards = [];
    for (let i = 0; i < 25; i++) {
      const token = tokens[i] || "";
      const matched = matchDictionaryWord(token, dictWords);
      cards.push({
        index: i,
        raw: token,
        word: matched.word,
        color: "neutral",
        confidence: matched.score
      });
    }
    return cards;
  }

  function mergeAndDedupeLogLines(logTextList) {
    const merged = [];
    const recentWindow = [];
    const WINDOW_SIZE = 12;

    for (const rawText of logTextList) {
      const lines = String(rawText || "")
        .split(/\r?\n/)
        .map((l) => l.replace(/\s+/g, " ").trim())
        .filter(Boolean);

      for (const line of lines) {
        const norm = normalizeToken(line);
        if (!norm || /^(GAMELOG|GAME|LOG|NEWS|RULES|OPERATIVES|SPYMASTERS)$/i.test(norm)) {
          continue;
        }

        const isDuplicate = recentWindow.some((prev) => {
          if (prev === norm) return true;
          const dist = levenshtein(prev, norm);
          const maxLen = Math.max(prev.length, norm.length, 1);
          return maxLen >= 3 && dist / maxLen <= 0.25;
        });

        if (!isDuplicate) {
          merged.push(line);
          recentWindow.push(norm);
          if (recentWindow.length > WINDOW_SIZE) {
            recentWindow.shift();
          }
        }
      }
    }

    return merged;
  }

  function parseActionsFromLogLines(lines, cards = [], dictWords = []) {
    const actions = [];
    let currentTeam = "red";
    const cardWords = new Set((cards || []).map((c) => c && c.word).filter(Boolean));

    const findCardIndex = (rawWord) => {
      const matched = matchDictionaryWord(rawWord, dictWords);
      const targetWord = matched.word || normalizeToken(rawWord);
      if (!targetWord || !Array.isArray(cards)) return -1;
      return cards.findIndex((c) => c && c.word === targetWord);
    };

    for (const line of lines) {
      const turnMatch = line.match(/\b([1-9])(?:ST|ND|RD|TH)\b(?:\s*[:：\-]?\s*([0-9０-9]))?/i);
      if (turnMatch) {
        const turnNum = Number(turnMatch[1]);
        currentTeam = turnNum % 2 === 1 ? "red" : "blue";
        if (turnMatch[2] !== undefined) {
          const count = Number(
            String(turnMatch[2]).replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
          );
          actions.push({
            type: "clue",
            team: currentTeam,
            word: "",
            count: Math.max(0, Math.min(9, count || 0)),
            rawLine: line
          });
        }
        continue;
      }

      if (/ターン.*終了|パス|end\s*turn/i.test(line)) {
        actions.push({
          type: "endTurn",
          team: currentTeam,
          rawLine: line
        });
        continue;
      }

      const matched = matchDictionaryWord(line, dictWords);
      if (matched.matched && (cardWords.has(matched.word) || findCardIndex(matched.word) >= 0)) {
        const idx = findCardIndex(matched.word);
        actions.push({
          type: "guess",
          team: currentTeam,
          cardIndex: idx >= 0 ? idx : 0,
          rawWord: matched.word,
          rawLine: line
        });
      }
    }

    return actions;
  }

  window.KifuOcrParser = {
    recognizeText,
    parseBoardFromImage,
    recognizeGameLogFromImage,
    parseBoardFromText,
    mergeAndDedupeLogLines,
    parseActionsFromLogLines,
    matchDictionaryWord
  };
})();
