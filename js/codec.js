(() => {
  const COLOR_TO_CODE = {
    neutral: "n",
    red: "r",
    blue: "b",
    assassin: "a"
  };

  const CODE_TO_COLOR = {
    n: "neutral",
    r: "red",
    b: "blue",
    a: "assassin"
  };

  const TEAM_TO_CODE = { red: 0, blue: 1 };
  const CODE_TO_TEAM = { 0: "red", 1: "blue" };

  function bytesToBase64Url(bytes) {
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToBytes(base64url) {
    const padded = base64url.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + "=".repeat(padLen);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  async function compressBytes(bytes) {
    if (typeof CompressionStream === "function") {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
      const buf = await new Response(stream).arrayBuffer();
      return new Uint8Array(buf);
    }
    return bytes;
  }

  async function decompressBytes(bytes) {
    if (typeof DecompressionStream === "function") {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      const buf = await new Response(stream).arrayBuffer();
      return new Uint8Array(buf);
    }
    return bytes;
  }

  function packKifu(kifu) {
    const words = kifu.cards.map((c) => c.word);
    const colors = kifu.cards.map((c) => COLOR_TO_CODE[c.color] || "n").join("");
    const actions = kifu.actions.map((act) => {
      const t = TEAM_TO_CODE[act.team] ?? 0;
      if (act.type === "clue") return ["c", t, act.word, act.count];
      if (act.type === "guess") return ["g", t, act.cardIndex];
      return ["e", t];
    });

    return [
      1, // version
      TEAM_TO_CODE[kifu.firstTeam] ?? 0,
      words,
      colors,
      actions
    ];
  }

  function unpackKifu(packed) {
    if (!Array.isArray(packed) || packed.length < 5) {
      throw new Error("不正な棋譜データです");
    }
    const [_ver, firstTeamCode, words, colors, rawActions] = packed;
    if (!Array.isArray(words) || words.length !== 25) {
      throw new Error("カード数が25枚ではありません");
    }
    if (typeof colors !== "string" || colors.length !== 25) {
      throw new Error("カード色の情報が不正です");
    }
    if (!Array.isArray(rawActions)) {
      throw new Error("進行ログが不正です");
    }

    const firstTeam = CODE_TO_TEAM[firstTeamCode];
    if (!firstTeam) {
      throw new Error("先行チームの情報が不正です");
    }

    const cards = words.map((word, index) => ({
      index,
      word: String(word),
      color: CODE_TO_COLOR[colors[index]] || "neutral"
    }));

    const actions = rawActions.map((item) => {
      if (!Array.isArray(item)) throw new Error("操作データが不正です");
      const [kind, teamCode, a, b] = item;
      const team = CODE_TO_TEAM[teamCode] || "red";
      if (kind === "c") {
        return { type: "clue", team, word: String(a ?? ""), count: Number(b ?? 0) };
      }
      if (kind === "g") {
        return { type: "guess", team, cardIndex: Number(a ?? 0) };
      }
      return { type: "endTurn", team };
    });

    return {
      version: 1,
      firstTeam,
      cards,
      actions
    };
  }

  function isValidKifu(obj) {
    return (
      obj &&
      typeof obj === "object" &&
      (obj.firstTeam === "red" || obj.firstTeam === "blue") &&
      Array.isArray(obj.cards) &&
      obj.cards.length === 25 &&
      Array.isArray(obj.actions)
    );
  }

  async function encodeKifuToHash(kifu) {
    const compact = packKifu(kifu);
    const jsonStr = JSON.stringify(compact);
    const utf8Bytes = new TextEncoder().encode(jsonStr);
    const compressed = await compressBytes(utf8Bytes);
    const encoded = bytesToBase64Url(compressed);
    return `#d=${encoded}`;
  }

  async function decodeKifuFromHash(hashStr = window.location.hash) {
    if (!hashStr || !hashStr.startsWith("#")) return null;
    const raw = hashStr.slice(1);
    const params = new URLSearchParams(raw);
    const encoded = params.get("d");
    if (!encoded) return null;

    const compressedBytes = base64UrlToBytes(encoded);
    const plainBytes = await decompressBytes(compressedBytes);
    const jsonStr = new TextDecoder().decode(plainBytes);
    const parsed = JSON.parse(jsonStr);

    const kifu = unpackKifu(parsed);
    if (!isValidKifu(kifu)) {
      throw new Error("棋譜データの形式が正しくありません");
    }
    return kifu;
  }

  function extractHashFromInput(input) {
    const trimmed = (input || "").trim();
    if (!trimmed) return "";
    const hashIdx = trimmed.indexOf("#");
    if (hashIdx >= 0) return trimmed.slice(hashIdx);
    if (trimmed.startsWith("d=")) return `#${trimmed}`;
    return `#d=${trimmed}`;
  }

  window.KifuCodec = {
    encodeKifuToHash,
    decodeKifuFromHash,
    extractHashFromInput
  };
})();
