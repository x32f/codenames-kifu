(() => {
  const rawDict = Array.isArray(window.CODENAMES_WORD_DICT)
    ? window.CODENAMES_WORD_DICT
    : [];

  // 重複を除去しつつインデックス順を保持した辞書（最大32,896語まで対応）
  const dictWords = [];
  const wordToId = new Map();
  for (const w of rawDict) {
    if (typeof w === "string" && w.length > 0 && !wordToId.has(w)) {
      wordToId.set(w, dictWords.length);
      dictWords.push(w);
    }
  }

  const MAX_DICT_WORDS = 128 + 128 * 256; // 32,896語
  const ACTIVE_DICT_WORDS = dictWords.slice(0, MAX_DICT_WORDS);
  const ACTIVE_WORD_TO_ID = new Map();
  ACTIVE_DICT_WORDS.forEach((w, idx) => ACTIVE_WORD_TO_ID.set(w, idx));

  const TERM_BYTE = 0x00;
  const ESCAPE_BYTE = 0x01;

  const COLOR_TO_NUM = {
    red: 0,
    blue: 1,
    neutral: 2,
    assassin: 3
  };
  const NUM_TO_COLOR = ["red", "blue", "neutral", "assassin"];

  const TEAM_TO_NUM = {
    red: 0,
    blue: 1
  };
  const NUM_TO_TEAM = ["red", "blue"];

  function encodeWord(word, encoder) {
    const id = ACTIVE_WORD_TO_ID.get(word);
    if (id !== undefined) {
      if (id < 128) {
        return [new Uint8Array([id])];
      }
      const adjusted = id - 128;
      const hi = (adjusted >> 8) & 0xff;
      const lo = adjusted & 0xff;
      return [new Uint8Array([0x80 | hi, lo])];
    }

    // 辞書外ワード: 0x00 終端 + UTF-8（0x00 と 0x01 は 0x01 でエスケープ）
    const rawUtf8 = encoder.encode(String(word ?? ""));
    const escaped = [];
    for (let i = 0; i < rawUtf8.length; i++) {
      const b = rawUtf8[i];
      if (b === TERM_BYTE || b === ESCAPE_BYTE) {
        escaped.push(ESCAPE_BYTE, b);
      } else {
        escaped.push(b);
      }
    }
    escaped.push(TERM_BYTE);
    return [new Uint8Array(escaped)];
  }

  function decodeWord(bytes, posRef, decoder) {
    if (posRef.pos >= bytes.length) {
      throw new Error("単語データの終端に達しました");
    }
    const first = bytes[posRef.pos++];

    if (first === TERM_BYTE) {
      const raw = [];
      while (posRef.pos < bytes.length) {
        const b = bytes[posRef.pos++];
        if (b === TERM_BYTE) {
          return decoder.decode(new Uint8Array(raw));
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
      throw new Error("辞書外ワードの終端バイトが見つかりません");
    }

    if ((first & 0x80) === 0) {
      const word = ACTIVE_DICT_WORDS[first];
      if (word === undefined) {
        throw new Error(`未知の1バイト単語IDです: ${first}`);
      }
      return word;
    }

    if (posRef.pos >= bytes.length) {
      throw new Error("2バイト単語IDが途中で切れています");
    }
    const hi = first & 0x7f;
    const lo = bytes[posRef.pos++];
    const id = 128 + ((hi << 8) | lo);
    const word = ACTIVE_DICT_WORDS[id];
    if (word === undefined) {
      throw new Error(`未知の2バイト単語IDです: ${id}`);
    }
    return word;
  }

  function packColors(cards) {
    // 25枚のカード色（各2bit = 50bit -> 7バイト使用、残り6bitは0埋め）
    const buf = new Uint8Array(7);
    for (let i = 0; i < 25; i++) {
      const color = cards[i]?.color ?? "neutral";
      const val = COLOR_TO_NUM[color] ?? 2;
      const bitOffset = i * 2;
      const byteIndex = bitOffset >> 3;
      const bitShift = 6 - (bitOffset & 7);
      if (bitShift >= 0) {
        buf[byteIndex] |= (val & 0x03) << bitShift;
      } else {
        // バイト境界をまたぐケース（bitShift === -1 -> 上位1bit / 下位1bit）
        buf[byteIndex] |= (val >> 1) & 0x01;
        buf[byteIndex + 1] |= (val & 0x01) << 7;
      }
    }
    return buf;
  }

  function unpackColors(bytes, posRef) {
    if (posRef.pos + 7 > bytes.length) {
      throw new Error("カード色データが不足しています");
    }
    const slice = bytes.subarray(posRef.pos, posRef.pos + 7);
    posRef.pos += 7;

    const colors = new Array(25);
    for (let i = 0; i < 25; i++) {
      const bitOffset = i * 2;
      const byteIndex = bitOffset >> 3;
      const bitShift = 6 - (bitOffset & 7);
      let val;
      if (bitShift >= 0) {
        val = (slice[byteIndex] >> bitShift) & 0x03;
      } else {
        const hiBit = slice[byteIndex] & 0x01;
        const loBit = (slice[byteIndex + 1] >> 7) & 0x01;
        val = (hiBit << 1) | loBit;
      }
      colors[i] = NUM_TO_COLOR[val] ?? "neutral";
    }
    return colors;
  }

  function packKifuToBytes(kifu) {
    if (!kifu || !Array.isArray(kifu.cards) || kifu.cards.length !== 25) {
      throw new Error("カード情報が不正です（25枚必要です）");
    }
    const actions = Array.isArray(kifu.actions) ? kifu.actions : [];
    const actionLimit = Math.min(actions.length, 255);
    const encoder = new TextEncoder();
    const parts = [];

    // ヘッダ: [startingTeam (1B), actionCount (1B)]
    const startNum = TEAM_TO_NUM[kifu.startingTeam] ?? 0;
    parts.push(new Uint8Array([startNum & 0x01, actionLimit & 0xff]));

    // 25枚のカード色（7B）
    parts.push(packColors(kifu.cards));

    // 25枚の単語
    for (let i = 0; i < 25; i++) {
      parts.push(...encodeWord(kifu.cards[i].word, encoder));
    }

    // 進行ログ
    // ctrl: bit0-1 = kind (0: guess, 1: endTurn, 2: clue), bit2 = team (0: red, 1: blue)
    for (let i = 0; i < actionLimit; i++) {
      const act = actions[i];
      const tBit = ((TEAM_TO_NUM[act.team] ?? 0) & 1) << 2;

      if (act.type === "guess") {
        parts.push(new Uint8Array([0x00 | tBit, Number(act.cardIndex) & 0xff]));
      } else if (act.type === "endTurn") {
        parts.push(new Uint8Array([0x01 | tBit]));
      } else if (act.type === "clue") {
        parts.push(
          new Uint8Array([0x02 | tBit, Number(act.count) & 0xff]),
          ...encodeWord(act.word, encoder)
        );
      } else {
        throw new Error(`未対応の操作種別です: ${act.type}`);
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
      throw new Error("棋譜データが短すぎます");
    }

    const decoder = new TextDecoder();
    const startingTeam = NUM_TO_TEAM[bytes[0] & 0x01] || "red";
    const actionCount = bytes[1];

    const posRef = { pos: 2 };
    const colors = unpackColors(bytes, posRef);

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
      const team = NUM_TO_TEAM[(ctrl >> 2) & 1] || "red";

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
      startingTeam,
      cards,
      actions
    };
  }

  function bytesToBase64Url(bytes) {
    let bin = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const sub = bytes.subarray(i, i + chunkSize);
      bin += String.fromCharCode(...sub);
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToBytes(str) {
    if (typeof str !== "string" || str.length === 0) {
      throw new Error("共有データが空です");
    }
    const norm = str.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (norm.length % 4)) % 4;
    const padded = norm + "=".repeat(padLen);
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  async function compressDeflateRaw(bytes) {
    if (typeof CompressionStream === "undefined") {
      throw new Error("このブラウザはCompressionStreamに対応していません");
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function decompressDeflateRaw(bytes) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error("このブラウザはDecompressionStreamに対応していません");
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function encodeKifuToHash(kifu) {
    const rawBytes = packKifuToBytes(kifu);
    const compressed = await compressDeflateRaw(rawBytes);
    const encoded = bytesToBase64Url(compressed);
    return `#k=${encoded}`;
  }

  async function decodeKifuFromHash(hashOrString) {
    if (typeof hashOrString !== "string" || hashOrString.trim() === "") {
      throw new Error("棋譜URLまたはハッシュが空です");
    }
    let target = hashOrString.trim();
    const hashIdx = target.indexOf("#");
    if (hashIdx !== -1) {
      target = target.slice(hashIdx + 1);
    }
    if (target.startsWith("k=")) {
      target = target.slice(2);
    }
    const compressed = base64UrlToBytes(target);
    const rawBytes = await decompressDeflateRaw(compressed);
    return unpackBytesToKifu(rawBytes);
  }

  window.KifuCodec = {
    encodeKifuToHash,
    decodeKifuFromHash,
    packKifuToBytes,
    unpackBytesToKifu,
    dictSize: ACTIVE_DICT_WORDS.length
  };
})();
