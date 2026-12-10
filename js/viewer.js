(() => {
  const codec = window.KifuCodec;
  const baseSample =
    typeof SAMPLE_KIFU !== "undefined"
      ? SAMPLE_KIFU
      : window.SAMPLE_KIFU || {
          firstTeam: "red",
          cards: [],
          actions: []
        };

  function normalizeKifu(kifu) {
    const raw = JSON.parse(JSON.stringify(kifu || {}));
    const firstTeam = raw.firstTeam || raw.startingTeam || "red";
    const cards = Array.isArray(raw.cards)
      ? raw.cards.map((c, idx) => ({
          index: typeof c.index === "number" ? c.index : idx,
          word: String(c.word ?? ""),
          color: c.color || "neutral"
        }))
      : [];
    const actions = Array.isArray(raw.actions)
      ? raw.actions.map((a) => ({ ...a }))
      : [];

    return {
      ...raw,
      firstTeam,
      startingTeam: firstTeam,
      cards,
      actions
    };
  }

  let currentKifu = normalizeKifu(baseSample);
  let currentStep = 0;

  const els = {
    spymasterToggle: document.getElementById("spymasterToggle"),
    activeTeamBadge: document.getElementById("activeTeamBadge"),
    clueDisplay: document.getElementById("clueDisplay"),
    redRemaining: document.getElementById("redRemaining"),
    blueRemaining: document.getElementById("blueRemaining"),
    board: document.getElementById("board"),
    firstStepBtn: document.getElementById("firstStepBtn"),
    prevStepBtn: document.getElementById("prevStepBtn"),
    nextStepBtn: document.getElementById("nextStepBtn"),
    lastStepBtn: document.getElementById("lastStepBtn"),
    stepSlider: document.getElementById("stepSlider"),
    stepCounter: document.getElementById("stepCounter"),
    logList: document.getElementById("logList"),
    copyShareBtn: document.getElementById("copyShareBtn"),
    resetSampleBtn: document.getElementById("resetSampleBtn"),
    loadInput: document.getElementById("shareUrlInput"),
    loadBtn: document.getElementById("loadShareBtn"),
    shareStatus: document.getElementById("shareStatus")
  };

  function setShareStatus(message, isError = false) {
    if (!els.shareStatus) return;
    els.shareStatus.textContent = message;
    els.shareStatus.classList.toggle("is-error", Boolean(isError));
  }

  function renderStatusAndControls(boardState) {
    if (els.activeTeamBadge) {
      const isRed = boardState.activeTeam === "red";
      els.activeTeamBadge.textContent = isRed ? "赤チーム" : "青チーム";
      els.activeTeamBadge.dataset.team = boardState.activeTeam;
    }

    if (els.clueDisplay) {
      if (boardState.gameOverReason) {
        const winLabel = boardState.gameOverReason.winnerTeam === "red" ? "赤チーム" : "青チーム";
        els.clueDisplay.textContent = `ゲーム終了（${winLabel}の勝利）`;
      } else if (boardState.currentClue) {
        els.clueDisplay.textContent = `ヒント：「${boardState.currentClue.word}」${boardState.currentClue.count}`;
      } else {
        els.clueDisplay.textContent = "—";
      }
    }

    if (els.redRemaining) {
      els.redRemaining.textContent = String(boardState.redRemaining);
    }
    if (els.blueRemaining) {
      els.blueRemaining.textContent = String(boardState.blueRemaining);
    }

    if (els.stepSlider) {
      els.stepSlider.max = String(boardState.totalSteps);
      els.stepSlider.value = String(boardState.step);
    }
    if (els.stepCounter) {
      els.stepCounter.textContent = `${boardState.step} / ${boardState.totalSteps} 手`;
    }

    if (els.firstStepBtn) els.firstStepBtn.disabled = boardState.step <= 0;
    if (els.prevStepBtn) els.prevStepBtn.disabled = boardState.step <= 0;
    if (els.nextStepBtn) els.nextStepBtn.disabled = boardState.step >= boardState.totalSteps;
    if (els.lastStepBtn) els.lastStepBtn.disabled = boardState.step >= boardState.totalSteps;
  }

  function renderBoard(boardState) {
    if (!els.board) return;
    const isSpymaster = Boolean(els.spymasterToggle && els.spymasterToggle.checked);
    els.board.innerHTML = "";

    for (const card of boardState.cards) {
      const tile = document.createElement("div");
      const showColor = card.revealed || isSpymaster;
      tile.className = [
        "card",
        card.revealed ? "is-revealed" : "is-hidden",
        showColor ? `color-${card.color}` : "color-unknown",
        card.isLastPicked ? "is-last-picked" : ""
      ]
        .filter(Boolean)
        .join(" ");

      const wordEl = document.createElement("span");
      wordEl.className = "card-word";
      wordEl.textContent = card.word;
      tile.appendChild(wordEl);

      els.board.appendChild(tile);
    }
  }

  function renderLog() {
    if (!els.logList) return;
    els.logList.innerHTML = "";

    const actions = currentKifu.actions || [];
    actions.forEach((act, idx) => {
      const stepNum = idx + 1;
      const item = document.createElement("li");
      item.className = [
        "log-item",
        `team-${act.team || "red"}`,
        stepNum === currentStep ? "is-current" : "",
        stepNum <= currentStep ? "is-done" : "is-upcoming"
      ]
        .filter(Boolean)
        .join(" ");

      const text =
        typeof formatActionText === "function"
          ? formatActionText(act, currentKifu.cards)
          : `${act.type}`;

      item.innerHTML = `<span class="log-step">${stepNum}.</span> <span class="log-text">${text}</span>`;
      item.addEventListener("click", () => {
        setStep(stepNum);
      });

      els.logList.appendChild(item);
    });
  }

  function render() {
    const total = Array.isArray(currentKifu.actions) ? currentKifu.actions.length : 0;
    currentStep = Math.max(0, Math.min(currentStep, total));

    const boardState =
      typeof computeBoardAt === "function"
        ? computeBoardAt(currentKifu, currentStep)
        : {
            step: currentStep,
            totalSteps: total,
            cards: currentKifu.cards || [],
            currentClue: null,
            activeTeam: currentKifu.firstTeam || "red",
            redRemaining: 0,
            blueRemaining: 0,
            gameOverReason: null
          };

    renderStatusAndControls(boardState);
    renderBoard(boardState);
    renderLog();
  }

  function setStep(step) {
    const total = Array.isArray(currentKifu.actions) ? currentKifu.actions.length : 0;
    currentStep = Math.max(0, Math.min(Number(step) || 0, total));
    render();
  }

  function applyKifu(kifu, step = 0) {
    currentKifu = normalizeKifu(kifu);
    currentStep = Number(step) || 0;
    render();
  }

  async function buildShareUrl() {
    if (!codec || typeof codec.encodeKifuToHash !== "function") {
      throw new Error("エンコーダが利用できません");
    }
    const payload = {
      ...currentKifu,
      startingTeam: currentKifu.startingTeam || currentKifu.firstTeam || "red"
    };
    const hash = await codec.encodeKifuToHash(payload);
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
        applyKifu(baseSample, 0);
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
    applyKifu(baseSample, 0);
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
    if (els.spymasterToggle) {
      els.spymasterToggle.addEventListener("change", render);
    }
    if (els.firstStepBtn) {
      els.firstStepBtn.addEventListener("click", () => setStep(0));
    }
    if (els.prevStepBtn) {
      els.prevStepBtn.addEventListener("click", () => setStep(currentStep - 1));
    }
    if (els.nextStepBtn) {
      els.nextStepBtn.addEventListener("click", () => setStep(currentStep + 1));
    }
    if (els.lastStepBtn) {
      els.lastStepBtn.addEventListener("click", () =>
        setStep(currentKifu.actions ? currentKifu.actions.length : 0)
      );
    }
    if (els.stepSlider) {
      els.stepSlider.addEventListener("input", (e) => {
        setStep(Number(e.target.value));
      });
    }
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
    applyKifu(baseSample, 0);
    await loadFromHashString(window.location.hash, { fromInitialLoad: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
