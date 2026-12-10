(() => {
  const rawDict = Array.isArray(window.CODENAMES_WORD_DICT)
    ? window.CODENAMES_WORD_DICT
    : [];

  // 重複を除外しつつ順序を維持（最大32,768語まで対応）
  const WORD_DICT = [];
  const seenWords = new Set();
  for (const w of rawDict) {
    const str = String(w ?? "");
    if (!str || seenWords.has(str)) continue;
    seenWords.add(str);
    WORD_DICT.push(str);
    if (WORD_DICT.length >= 32768) break;
  }

  const WORD_TO_ID = new Map(WORD_DICT.map((w, idx) => [w, idx]));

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

  // 辞書外ワード用:
  // 0x00 = 終端
  // 0x01 = エスケープ（次バイトをそのまま出力: 0x01 0x00 -> 0x00, 0x01 0x01 -> 0x01）
  const ESCAPE_BYTE = 0x01;
  const TERM_BYTE = 0x00;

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

  function encodeCustomWordBytes(utf8Bytes) {
    const escaped = [];
    for (let i = 0; i < utf8Bytes.length; i++) {
      const b = utf8Bytes[i];
      if (b === TERM_BYTE || b === ESCAPE_BYTE) {
        escaped.push(ESCAPE_BYTE, b);
      } else {
        escaped.push(b);
      }
    }
    escaped.push(TERM_BYTE);
    return new Uint8Array(escaped);
  }

  function decodeCustomWord(bytes, posRef, decoder) {
    const raw = [];
    let terminated = false;

    while (posRef.pos < bytes.length) {
      const b = bytes[posRef.pos++];
      if (b === TERM_BYTE) {
        terminated = true;
        break;
      }
      if (b === ESCAPE_BYTE) {
        if (posRef.pos >= bytes.length) {
          throw new Error("エスケープシーケンスが途中で切れています");
        }
        raw.push(bytes[posRef.pos++]);
      } else {
        raw.push(b);
      }
    }

    if (!terminated) {
      throw new Error("辞書外単語の終端が見つかりません");
    }

    return decoder.decode(new Uint8Array(raw));
  }

  // 辞書ID符号化:
  // - id < 128: 1バイト [id] (0x00..0x7f)
  // - 128 <= id < 32896: 2バイト [0x80 | (rel >> 8), rel & 0xff] where rel = id - 128
  // - 辞書外: [0xff, ...escapedUtf8Bytes, 0x00]
  function encodeWord(word, encoder) {
    const str = String(word ?? "");
    const dictId = WORD_TO_ID.get(str);
    if (dictId !== undefined) {
      if (dictId < 128) {
        return [new Uint8Array([dictId])];
      }
      const rel = dictId - 128;
      if (rel < 32768) {
        return [new Uint8Array([0x80 | ((rel >> 8) & 0x7f), rel & 0xff])];
      }
    }
    const wBytes = encoder.encode(str);
    return [new Uint8Array([0xff]), encodeCustomWordBytes(wBytes)];
  }

  function decodeWord(bytes, posRef, decoder) {
    if (posRef.pos >= bytes.length) {
      throw new Error("単語データが途中で切れています");
    }
    const first = bytes[posRef.pos++];

    if (first < 0x80) {
      const word = WORD_DICT[first];
      if (word === undefined) {
        throw new Error("未知の1バイト単語辞書IDです");
      }
      return word;
    }

    if (first < 0xff) {
      if (posRef.pos >= bytes.length) {
        throw new Error("2バイト単語辞書IDが不足しています");
      }
      const second = bytes[posRef.pos++];
      const rel = ((first & 0x7f) << 8) | second;
      const dictId = 128 + rel;
      const word = WORD_DICT[dictId];
      if (word === undefined) {
        throw new Error("未知の2バイト単語辞書IDです");
      }
      return word;
    }

    return decodeCustomWord(bytes, posRef, decoder);
  }

  // ヘッダ(2バイト):
  // byte 0: firstTeam (0: red, 1: blue)
  // byte 1: actionCount (0..255)
  // 続けてカード色(7バイト = 25カード x 2bit)
  function packKifuToBytes(kifu) {
    const encoder = new TextEncoder();
    const parts = [];

    const actionLimit = Math.min(255, kifu.actions.length);
    const header = new Uint8Array(2);
    header[0] = (TEAM_TO_NUM[kifu.firstTeam] ?? 0) & 1;
    header[1] = actionLimit;

    const colorBytes = new Uint8Array(7);
    for (let i = 0; i < 25; i++) {
      const cVal = COLOR_TO_NUM[kifu.cards[i]?.color] ?? 0;
      const bitPos = i * 2;
      const byteIdx = Math.floor(bitPos / 8);
      const shift = 6 - (bitPos % 8);
      if (shift >= 0) {
        colorBytes[byteIdx] |= (cVal & 3) << shift;
      } else {
        colorBytes[byteIdx] |= (cVal & 3) >> 1;
        colorBytes[byteIdx + 1] |= (cVal & 1) << 7;
      }
    }

    parts.push(header, colorBytes);

    for (let i = 0; i < 25; i++) {
      parts.push(...encodeWord(kifu.cards[i]?.word, encoder));
    }

    for (let i = 0; i < actionLimit; i++) {
      const act = kifu.actions[i];
      const tBit = ((TEAM_TO_NUM[act.team] ?? 0) & 1) << 1;

      if (act.type === "guess") {
        parts.push(new Uint8Array([0x00 | tBit, Number(act.cardIndex) & 0xff]));
      } else if (act.type === "endTurn") {
        parts.push(new Uint8Array([0x01 | tBit]));
      } else if (act.type === "clue") {
        parts.push(
          new Uint8Array([0x02 | tBit, Number(act.count) & 0xff]),
          ...encodeWord(act.word, encoder)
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
    if (!(bytes instanceof Uint8Array) || bytes.length < 9) {
      throw new Error("不正な棋譜データです");
    }

    const firstTeam = NUM_TO_TEAM[bytes[0] & 1] || "red";
    const actionCount = bytes[1];

    const colorBytes = bytes.subarray(2, 9);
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
    const posRef = { pos: 9 };
    const cards = [];

    for (let i = 0; i < 25; i++) {
      const word = decodeWord(bytes, posRef, decoder);
      cards.push({ index: i, word, color: colors[i] });
    }

    const actions = [];
    for (let i = 0; i < actionCount; i++) {
      if (posRef.pos >= bytes.length) {
        throw new Error("進行ログが途中で切れています");
      }
      const ctrl = bytes[posRef.pos++];
      const kind = ctrl & 0x03;
      const team = NUM_TO_TEAM[(ctrl >> 1) & 1] || "red";

      if (kind === 0) {
        if (posRef.pos >= bytes.length) {
          throw new Error("選択カード情報が不足しています");
        }
        const cardIndex = bytes[posRef.pos++];
        actions.push({ type: "guess", team, cardIndex });
      } else if (kind === 1) {
        actions.push({ type: "endTurn", team });
      } else if (kind === 2) {
        if (posRef.pos >= bytes.length) {
          throw new Error("ヒント数字が不足しています");
        }
        const count = bytes[posRef.pos++];
        const word = decodeWord(bytes, posRef, decoder);
        actions.push({ type: "clue", team, word, count });
      } else {
        throw new Error("未知の操作種別です");
      }
    }

    return {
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
