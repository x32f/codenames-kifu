(() => {
  const {
    SAMPLE_KIFU,
    TEAM_LABEL,
    computeBoardAt,
    formatActionText,
    getTeamScores
  } = window.CodenamesState;

  const els = {
    spymasterToggle: document.getElementById("spymasterToggle"),
    clueDisplay: document.getElementById("clueDisplay"),
    redRemaining: document.getElementById("redRemaining"),
    blueRemaining: document.getElementById("blueRemaining"),
    board: document.getElementById("board"),
    firstBtn: document.getElementById("firstBtn"),
    prevBtn: document.getElementById("prevBtn"),
    nextBtn: document.getElementById("nextBtn"),
    lastBtn: document.getElementById("lastBtn"),
    stepSlider: document.getElementById("stepSlider"),
    stepCounter: document.getElementById("stepCounter"),
    actionLog: document.getElementById("actionLog"),
    copyShareUrlBtn: document.getElementById("copyShareUrlBtn"),
    resetSampleBtn: document.getElementById("resetSampleBtn"),
    shareFeedback: document.getElementById("shareFeedback"),
    shareUrlInput: document.getElementById("shareUrlInput"),
    loadShareUrlBtn: document.getElementById("loadShareUrlBtn")
  };

  let currentKifu = SAMPLE_KIFU;
  let currentStep = 0;

  function setFeedback(message, isError = false) {
    if (!els.shareFeedback) return;
    els.shareFeedback.textContent = message;
    els.shareFeedback.classList.toggle("error", Boolean(isError));
  }

  function formatErrorReason(err) {
    if (!err) return "不明なエラー";
    if (typeof err === "string") return err;
    return err.message || err.toString() || err.name || "不明なエラー";
  }

  function renderBoard(state) {
    const isSpymaster = els.spymasterToggle.checked;
    els.board.innerHTML = "";

    currentKifu.cards.forEach((card, idx) => {
      const isRevealed = Boolean(state.revealedMap[idx]);
      const isLastPicked = state.lastPickedIndex === idx;

      const cell = document.createElement("div");
      cell.className = "card";

      if (isSpymaster || isRevealed) {
        cell.classList.add(`color-${card.color}`);
      }
      if (isRevealed) {
        cell.classList.add("revealed");
      }
      if (isLastPicked) {
        cell.classList.add("last-picked");
      }

      const wordEl = document.createElement("span");
      wordEl.className = "card-word";
      wordEl.textContent = card.word;

      cell.appendChild(wordEl);
      els.board.appendChild(cell);
    });
  }

  function renderStatus(state) {
    const scores = getTeamScores(currentKifu, state.revealedMap);
    els.redRemaining.textContent = scores.redRemaining;
    els.blueRemaining.textContent = scores.blueRemaining;

    if (state.activeClue) {
      const teamName = TEAM_LABEL[state.activeClue.team] || state.activeClue.team;
      const countText = state.activeClue.count === 0 ? "∞" : String(state.activeClue.count);
      els.clueDisplay.innerHTML = `${teamName}ヒント：「${escapeHtml(state.activeClue.word)}」 <span class="clue-count team-${state.activeClue.team}">${countText}</span>`;
    } else {
      const firstName = TEAM_LABEL[currentKifu.firstTeam] || currentKifu.firstTeam;
      els.clueDisplay.textContent = `開始前（先行：${firstName}）`;
    }
  }

  function renderControls() {
    const maxStep = currentKifu.actions.length;
    els.stepSlider.max = String(maxStep);
    els.stepSlider.value = String(currentStep);
    els.stepCounter.textContent = `${currentStep} / ${maxStep} 手`;

    els.firstBtn.disabled = currentStep <= 0;
    els.prevBtn.disabled = currentStep <= 0;
    els.nextBtn.disabled = currentStep >= maxStep;
    els.lastBtn.disabled = currentStep >= maxStep;
  }

  function renderLog() {
    els.actionLog.innerHTML = "";
    currentKifu.actions.forEach((act, idx) => {
      const stepNum = idx + 1;
      const li = document.createElement("li");
      li.className = `team-${act.team}`;
      if (stepNum === currentStep) {
        li.classList.add("active-step");
      }
      li.textContent = formatActionText(act, currentKifu.cards);
      li.style.cursor = "pointer";
      li.addEventListener("click", () => {
        setStep(stepNum);
      });
      els.actionLog.appendChild(li);
    });
  }

  function render() {
    const state = computeBoardAt(currentKifu, currentStep);
    renderStatus(state);
    renderBoard(state);
    renderControls();
    renderLog();
  }

  function setStep(nextStep) {
    const maxStep = currentKifu.actions.length;
    currentStep = Math.max(0, Math.min(maxStep, nextStep));
    render();
  }

  function applyKifu(kifu, step = 0) {
    currentKifu = kifu;
    currentStep = 0;
    render();
    setStep(step);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function buildShareUrl() {
    const hash = await window.KifuCodec.encodeKifuToHash(currentKifu);
    const baseUrl = `${window.location.origin}${window.location.pathname}${window.location.search}`;
    return `${baseUrl}${hash}`;
  }

  async function handleCopyShareUrl() {
    try {
      const shareUrl = await buildShareUrl();
      const hashOnly = shareUrl.slice(shareUrl.indexOf("#"));
      window.history.replaceState(null, "", hashOnly);

      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(shareUrl);
        setFeedback("共有URLをコピーしました");
      } else {
        els.shareUrlInput.value = shareUrl;
        els.shareUrlInput.select();
        setFeedback("入力欄に共有URLを表示しました（手動でコピーしてください）");
      }
    } catch (_err) {
      const shareUrl = await buildShareUrl();
      els.shareUrlInput.value = shareUrl;
      setFeedback("クリップボードにコピーできませんでした。入力欄のURLをコピーしてください", true);
    }
  }

  async function handleLoadFromInput() {
    const hash = window.KifuCodec.extractHashFromInput(els.shareUrlInput.value);
    if (!hash || hash === "#d=") {
      setFeedback("共有URLまたはハッシュを入力してください", true);
      return;
    }

    try {
      const decoded = await window.KifuCodec.decodeKifuFromHash(hash);
      if (!decoded) {
        setFeedback("棋譜データを読み込めませんでした", true);
        return;
      }
      window.history.replaceState(null, "", hash);
      applyKifu(decoded, 0);
      setFeedback("共有棋譜を読み込みました");
    } catch (err) {
      setFeedback(`不正な共有URLまたはデータです（${formatErrorReason(err)}）`, true);
    }
  }

  function handleResetSample() {
    if (window.location.hash) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    }
    els.shareUrlInput.value = "";
    applyKifu(SAMPLE_KIFU, 0);
    setFeedback("サンプル棋譜に戻しました");
  }

  async function initFromHash() {
    try {
      const decoded = await window.KifuCodec.decodeKifuFromHash(window.location.hash);
      if (decoded) {
        applyKifu(decoded, 0);
        setFeedback("URLから棋譜を復元しました");
        return;
      }
    } catch (err) {
      setFeedback(`URLの棋譜データを復元できませんでした：${formatErrorReason(err)}（サンプルを表示中）`, true);
    }
    applyKifu(SAMPLE_KIFU, 0);
  }

  function bindEvents() {
    els.spymasterToggle.addEventListener("change", render);
    els.firstBtn.addEventListener("click", () => setStep(0));
    els.prevBtn.addEventListener("click", () => setStep(currentStep - 1));
    els.nextBtn.addEventListener("click", () => setStep(currentStep + 1));
    els.lastBtn.addEventListener("click", () => setStep(currentKifu.actions.length));

    els.stepSlider.addEventListener("input", (e) => {
      setStep(Number(e.target.value));
    });

    els.copyShareUrlBtn.addEventListener("click", handleCopyShareUrl);
    els.loadShareUrlBtn.addEventListener("click", handleLoadFromInput);
    els.resetSampleBtn.addEventListener("click", handleResetSample);

    els.shareUrlInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleLoadFromInput();
      }
    });

    document.addEventListener("keydown", (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setStep(currentStep - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setStep(currentStep + 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        setStep(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setStep(currentKifu.actions.length);
      }
    });
  }

  bindEvents();
  initFromHash();
})();
