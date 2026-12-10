(() => {
  const codec = window.KifuCodec;
  const sampleKifu = window.SAMPLE_KIFU || {
    startingTeam: "red",
    cards: [],
    actions: []
  };

  let currentKifu = cloneKifu(sampleKifu);
  let currentStep = 0;

  const els = {
    copyShareBtn: document.getElementById("copyShareBtn"),
    resetSampleBtn: document.getElementById("resetSampleBtn"),
    loadInput: document.getElementById("shareUrlInput"),
    loadBtn: document.getElementById("loadShareBtn"),
    shareStatus: document.getElementById("shareStatus")
  };

  function cloneKifu(kifu) {
    return JSON.parse(JSON.stringify(kifu));
  }

  function setShareStatus(message, isError = false) {
    if (!els.shareStatus) return;
    els.shareStatus.textContent = message;
    els.shareStatus.classList.toggle("is-error", Boolean(isError));
  }

  function setStep(step) {
    if (!currentKifu || !Array.isArray(currentKifu.actions)) {
      currentStep = 0;
    } else {
      currentStep = Math.max(0, Math.min(step, currentKifu.actions.length));
    }
    if (typeof initLog === "function") {
      initLog();
    }
    if (typeof render === "function") {
      render();
    }
  }

  function applyKifu(kifu, step = 0) {
    currentKifu = cloneKifu(kifu);
    setStep(step);
  }

  async function buildShareUrl() {
    if (!codec || typeof codec.encodeKifuToHash !== "function") {
      throw new Error("エンコーダが利用できません");
    }
    const hash = await codec.encodeKifuToHash(currentKifu);
    const normalizedHash = hash.startsWith("#") ? hash : `#${hash}`;
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}${normalizedHash}`;
  }

  function extractKHash(input) {
    if (typeof input !== "string") return "";
    const trimmed = input.trim();
    if (!trimmed || trimmed === "#") return "";

    const hashIdx = trimmed.indexOf("#");
    const rawHash = hashIdx !== -1 ? trimmed.slice(hashIdx + 1) : trimmed;
    if (!rawHash) return "";

    const clean = rawHash.startsWith("k=") ? rawHash.slice(2) : rawHash;
    if (!clean) return "";
    return `#k=${clean}`;
  }

  async function handleCopyShareUrl() {
    try {
      const shareUrl = await buildShareUrl();
      const hashIdx = shareUrl.indexOf("#");
      if (hashIdx !== -1) {
        window.history.replaceState(null, "", shareUrl.slice(hashIdx));
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareStatus("共有URL（#k=）をコピーしました", false);
      } else {
        setShareStatus("URLを更新しました。アドレスバーからコピーしてください", false);
      }
    } catch (err) {
      setShareStatus(
        `共有URLの作成に失敗しました：${err && err.message ? err.message : "不明なエラー"}`,
        true
      );
    }
  }

  async function loadFromHashString(rawInput, { fromInitialLoad = false } = {}) {
    const kHash = extractKHash(rawInput);

    // プレーンURLなどハッシュが空の場合はエラーを出さず初期サンプルを維持
    if (!kHash) {
      if (fromInitialLoad) {
        setShareStatus("", false);
      }
      return false;
    }

    if (!codec || typeof codec.decodeKifuFromHash !== "function") {
      setShareStatus("デコーダが利用できません", true);
      return false;
    }

    try {
      const decoded = await codec.decodeKifuFromHash(kHash);
      applyKifu(decoded, 0);

      if (window.location.hash !== kHash) {
        window.history.replaceState(null, "", kHash);
      }
      setShareStatus("", false);
      return true;
    } catch (err) {
      const reason = err && err.message ? err.message : "不明なエラー";
      if (fromInitialLoad) {
        applyKifu(sampleKifu, 0);
        setShareStatus(
          `URLの棋譜データを復元できませんでした（サンプルを表示中）：${reason}`,
          true
        );
      } else {
        setShareStatus(`不正な共有URLまたはデータです：${reason}`, true);
      }
      return false;
    }
  }

  async function handleLoadInput() {
    const value = els.loadInput ? els.loadInput.value : "";
    if (!value || !value.trim()) {
      setShareStatus("共有URL または #k=... を貼り付けてください", true);
      return;
    }
    await loadFromHashString(value, { fromInitialLoad: false });
  }

  function handleResetSample() {
    applyKifu(sampleKifu, 0);
    if (window.location.hash) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`
      );
    }
    if (els.loadInput) {
      els.loadInput.value = "";
    }
    setShareStatus("", false);
  }

  function bindEvents() {
    if (els.copyShareBtn) {
      els.copyShareBtn.addEventListener("click", handleCopyShareUrl);
    }
    if (els.resetSampleBtn) {
      els.resetSampleBtn.addEventListener("click", handleResetSample);
    }
    if (els.loadBtn) {
      els.loadBtn.addEventListener("click", handleLoadInput);
    }
    if (els.loadInput) {
      els.loadInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleLoadInput();
        }
      });
    }
    window.addEventListener("hashchange", () => {
      loadFromHashString(window.location.hash, { fromInitialLoad: false });
    });
  }

  async function init() {
    bindEvents();
    applyKifu(sampleKifu, 0);
    await loadFromHashString(window.location.hash, { fromInitialLoad: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
