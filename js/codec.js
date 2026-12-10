(() => {
  const COLOR_TO_NUM = {
    neutral: 0,
    red: 1,
    blue: 2,
    assassin: 3
  };

  const NUM_TO_COLOR = {
    0: "neutral",
    1: "red",
    2: "blue",
    3: "assassin"
  };

  const TEAM_TO_NUM = { red: 0, blue: 1 };
  const NUM_TO_TEAM = { 0: "red", 1: "blue" };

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

  // バイナリフォーマット (version 2):
  // [0]: version (2)
  // [1]: flags (bit0: firstTeam 0=red, 1=blue)
  // [2..8]: 25 cards * 2 bits = 50 bits -> 7 bytes (packed little/big endian)
  // [9..10]: wordCount (25)
  // 続いて各単語: [byteLen (1 byte), ...utf8Bytes]
  // 続いてアクション数: [actionCount (1 byte)]
  // 各アクション:
  //   guess (0):   [0x00 | teamBit(0x02), cardIndex(0..24)] -> 2 bytes
  //   endTurn (1): [0x01 | teamBit(0x02)]                   -> 1 byte
  //   clue (2):    [0x02 | teamBit(0x02), count(0..255), wordByteLen, ...utf8Bytes]
  function packKifuToBytes(kifu) {
    const encoder = new TextEncoder();
    const parts = [];

    const header = new Uint8Array(4);
    header[0] = 2;
    header[1] = (TEAM_TO_NUM[kifu.firstTeam] ?? 0) & 1;

    // 25枚のカード色を2bitずつ7バイトに詰める
    const colorBytes = new Uint8Array(7);
    for (let i = 0; i < 25; i++) {
      const cVal = COLOR_TO_NUM[kifu.cards[i]?.color] ?? 0;
      const bitPos = i * 2;
      const byteIdx = Math.floor(bitPos / 8);
      const shift = 6 - (bitPos % 8);
      if (shift >= 0) {
        colorBytes[byteIdx] |= (cVal & 3) << shift;
      } else {
        // バイト境界をまたぐ場合（bitPos % 8 === 6）
        colorBytes[byteIdx] |= (cVal & 3) >> 1;
        colorBytes[byteIdx + 1] |= (cVal & 1) << 7;
      }
    }

    header[2] = kifu.cards.length & 0xff;
    header[3] = Math.min(255, kifu.actions.length);

    parts.push(header, colorBytes);

    for (let i = 0; i < 25; i++) {
      const wBytes = encoder.encode(String(kifu.cards[i]?.word ?? ""));
      const lenByte = new Uint8Array([Math.min(255, wBytes.length)]);
      parts.push(lenByte, wBytes.subarray(0, 255));
    }

    const actionLimit = Math.min(255, kifu.actions.length);
    for (let i = 0; i < actionLimit; i++) {
      const act = kifu.actions[i];
      const tBit = ((TEAM_TO_NUM[act.team] ?? 0) & 1) << 1;

      if (act.type === "guess") {
        parts.push(new Uint8Array([0x00 | tBit, Number(act.cardIndex) & 0xff]));
      } else if (act.type === "endTurn") {
        parts.push(new Uint8Array([0x01 | tBit]));
      } else if (act.type === "clue") {
        const clueBytes = encoder.encode(String(act.word ?? ""));
        const cLen = Math.min(255, clueBytes.length);
        parts.push(
          new Uint8Array([0x02 | tBit, Number(act.count) & 0xff, cLen]),
          clueBytes.subarray(0, cLen)
        );
      }
    }

    const totalLen = parts.reduce((sum, arr) => sum + arr.length, 0);
    const out = new Uint8Array(totalLen);
    let offset = 0;
    for (const arr of parts) {
      out.set(arr, offset);
      offset += arr.length;
    }
    return out;
  }

  function unpackBytesToKifu(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 11) {
      throw new Error("不正な棋譜データです");
    }

    const version = bytes[0];
    if (version !== 2) {
      throw new Error("未対応の棋譜バージョンです");
    }

    const firstTeam = NUM_TO_TEAM[bytes[1] & 1] || "red";
    const cardCount = bytes[2];
    const actionCount = bytes[3];

    if (cardCount !== 25) {
      throw new Error("カード数が25枚ではありません");
    }

    const colorBytes = bytes.subarray(4, 11);
    const colors = [];
    for (let i = 0; i < 25; i++) {
      const bitPos = i * 2;
      const byteIdx = Math.floor(bitPos / 8);
      const shift = 6 - (bitPos % 8);
      let cVal = 0;
      if (shift >= 0) {
        cVal = (colorBytes[byteIdx] >> shift) & 3;
      } else {
        cVal = ((colorBytes[byteIdx] & 1) << 1) | ((colorBytes[byteIdx + 1] >> 7) & 1);
      }
      colors.push(NUM_TO_COLOR[cVal] || "neutral");
    }

    const decoder = new TextDecoder();
    let pos = 11;
    const cards = [];

    for (let i = 0; i < 25; i++) {
      if (pos >= bytes.length) throw new Error("カードデータが途中で切れています");
      const wLen = bytes[pos++];
      if (pos + wLen > bytes.length) throw new Error("単語データが途中で切れています");
      const word = decoder.decode(bytes.subarray(pos, pos + wLen));
      pos += wLen;
      cards.push({ index: i, word, color: colors[i] });
    }

    const actions = [];
    for (let i = 0; i < actionCount; i++) {
      if (pos >= bytes.length) throw new Error("進行ログが途中で切れています");
      const ctrl = bytes[pos++];
      const kind = ctrl & 0x03;
      const team = NUM_TO_TEAM[(ctrl >> 1) & 1] || "red";

      if (kind === 0) {
        if (pos >= bytes.length) throw new Error("選択カード情報が不足しています");
        const cardIndex = bytes[pos++];
        actions.push({ type: "guess", team, cardIndex });
      } else if (kind === 1) {
        actions.push({ type: "endTurn", team });
      } else if (kind === 2) {
        if (pos + 2 > bytes.length) throw new Error("ヒント情報が不足しています");
        const count = bytes[pos++];
        const cLen = bytes[pos++];
        if (pos + cLen > bytes.length) throw new Error("ヒント単語が途中で切れています");
        const word = decoder.decode(bytes.subarray(pos, pos + cLen));
        pos += cLen;
        actions.push({ type: "clue", team, word, count });
      } else {
        throw new Error("未知の操作種別です");
      }
    }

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
    const rawBytes = packKifuToBytes(kifu);
    const compressed = await compressBytes(rawBytes);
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
    const kifu = unpackBytesToKifu(plainBytes);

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
