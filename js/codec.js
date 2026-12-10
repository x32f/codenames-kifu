(() => {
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
    const jsonStr = JSON.stringify(kifu);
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

    if (!isValidKifu(parsed)) {
      throw new Error("棋譜データの形式が正しくありません");
    }
    return parsed;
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
