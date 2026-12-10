(() => {
  const TESSERACT_CDN_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";

  let tesseractLoadPromise = null;
  let workerPromise = null;

  // Tesseract.js スクリプトを動的に読み込む（重複読み込み防止）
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

  // 日本語OCRワーカーを初期化して再利用する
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

  // 文字列の正規化（空白・記号ゆれの除去）
  function normalizeToken(str) {
    return String(str || "")
      .replace(/[\s\u3000・、。.,!！?？「」『』【】()（）\[\]［］:：;；/\\|｜\-ー_~～'"`]/g, "")
      .trim();
  }

  // レーベンシュタイン距離（文字単位）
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

  // 辞書配列から最も近い単語候補を返す
  function matchDictionaryWord(rawText, dictWords) {
    const clean = normalizeToken(rawText);
    if (!clean) return { word: "", matched: false, score: 0 };

    const list = Array.isArray(dictWords) && dictWords.length ? dictWords : [];
    if (!list.length) return { word: clean, matched: false, score: 0 };

    // 完全一致優先
    if (list.includes(clean)) {
      return { word: clean, matched: true, score: 1 };
    }

    let bestWord = clean;
    let bestScore = -1;

    for (const candidate of list) {
      const dist = levenshtein(clean, candidate);
      const maxLen = Math.max(clean.length, candidate.length, 1);
      let score = 1 - dist / maxLen;

      // 短い語は誤爆しやすいので部分一致ボーナスを控えめにする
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

  // 1枚の画像ソース（DataURL / Canvas / File）からOCRテキストを取得
  async function recognizeText(imageSource, onProgress) {
    const worker = await getJapaneseWorker(onProgress);
    const { data } = await worker.recognize(imageSource);
    return String(data?.text || "");
  }

  // 盤面OCRテキストから25枚のカード候補を抽出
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

  // 複数ログテキストを結合し、連続・近接する重複行を間引く
  function mergeAndDedupeLogLines(logTextList) {
    const merged = [];
    const recentWindow = [];
    const WINDOW_SIZE = 8;

    for (const rawText of logTextList) {
      const lines = String(rawText || "")
        .split(/\r?\n/)
        .map((l) => l.replace(/\s+/g, " ").trim())
        .filter(Boolean);

      for (const line of lines) {
        const norm = normalizeToken(line);
        if (!norm) continue;

        const isDuplicate = recentWindow.some((prev) => {
          if (prev === norm) return true;
          const dist = levenshtein(prev, norm);
          const maxLen = Math.max(prev.length, norm.length, 1);
          return maxLen >= 4 && dist / maxLen <= 0.2;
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

  // ログ行群から操作イベント（clue / guess / endTurn）へ仮パースする
  function parseActionsFromLogLines(lines, cards = [], dictWords = []) {
    const actions = [];
    let currentTeam = "red";

    const findCardIndex = (rawWord) => {
      const matched = matchDictionaryWord(rawWord, dictWords);
      const targetWord = matched.word || normalizeToken(rawWord);
      if (!targetWord || !Array.isArray(cards)) return -1;
      return cards.findIndex((c) => c && c.word === targetWord);
    };

    for (const line of lines) {
      if (/青|ブルー|blue/i.test(line)) currentTeam = "blue";
      else if (/赤|レッド|red/i.test(line)) currentTeam = "red";

      // ターン終了系
      if (/ターン.*終了|パス|end\s*turn/i.test(line)) {
        actions.push({
          type: "endTurn",
          team: currentTeam,
          rawLine: line
        });
        continue;
      }

      // ヒント系（「単語 : 2」「単語 2」「ヒント：単語（2）」など）
      const clueMatch = line.match(/(?:ヒント|clue)?[:：\s]*([^\s:：0-9０-9]+)\s*[:：(/（\s]*([0-9０-9]+)/i);
      if (clueMatch && !/選択|当て|選ぶ|guess/i.test(line)) {
        const wMatch = matchDictionaryWord(clueMatch[1], dictWords);
        const countStr = clueMatch[2].replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
        actions.push({
          type: "clue",
          team: currentTeam,
          word: wMatch.word,
          count: Math.max(0, Math.min(9, Number(countStr) || 0)),
          rawLine: line
        });
        continue;
      }

      // カード選択系
      const guessMatch = line.match(/(?:選択|指定|タッチ|タップ|選んだ|当てた|guess)[:：\s]*([^\s:：]+)/i);
      if (guessMatch) {
        const idx = findCardIndex(guessMatch[1]);
        actions.push({
          type: "guess",
          team: currentTeam,
          cardIndex: idx >= 0 ? idx : 0,
          rawWord: guessMatch[1],
          rawLine: line
        });
      }
    }

    return actions;
  }

  window.KifuOcrParser = {
    recognizeText,
    parseBoardFromText,
    mergeAndDedupeLogLines,
    parseActionsFromLogLines,
    matchDictionaryWord
  };
})();
