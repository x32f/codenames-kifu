(() => {
  let currentKifu = SAMPLE_KIFU;
  let currentStep = 0;
  let isSpymasterView = true;

  const els = {
    board: document.getElementById("board"),
    clueDisplay: document.getElementById("clueDisplay"),
    redRemaining: document.getElementById("redRemaining"),
    blueRemaining: document.getElementById("blueRemaining"),
    firstBtn: document.getElementById("firstBtn"),
    prevBtn: document.getElementById("prevBtn"),
    prevTurnBtn: document.getElementById("prevTurnBtn"),
    nextTurnBtn: document.getElementById("nextTurnBtn"),
    nextBtn: document.getElementById("nextBtn"),
    lastBtn: document.getElementById("lastBtn"),
    stepSlider: document.getElementById("stepSlider"),
    stepCounter: document.getElementById("stepCounter"),
    spymasterToggle: document.getElementById("spymasterToggle"),
    actionLog: document.getElementById("actionLog"),
    copyShareUrlBtn: document.getElementById("copyShareUrlBtn"),
    resetSampleBtn: document.getElementById("resetSampleBtn"),
    shareFeedback: document.getElementById("shareFeedback"),
    shareUrlInput: document.getElementById("shareUrlInput"),
    loadShareUrlBtn: document.getElementById("loadShareUrlBtn")
  };

  function setFeedback(msg, isError = false) {
    if (!els.shareFeedback) return;
    els.shareFeedback.textContent = msg;
    els.shareFeedback.classList.toggle("error", Boolean(isError));
  }

  function initLog() {
    els.actionLog.innerHTML = "";
    currentKifu.actions.forEach((act, idx) => {
      const li = document.createElement("li");
      li.dataset.step = String(idx + 1);
      if (act.team === "red" || act.team === "blue") {
        li.classList.add(`team-${act.team}`);
      }
      li.textContent = formatActionText(act, currentKifu.cards);
      li.style.cursor = "pointer";
      li.addEventListener("click", () => goToStep(idx + 1));
      els.actionLog.appendChild(li);
    });
  }

  function render() {
    const state = computeBoardAt(currentKifu, currentStep);

    els.clueDisplay.innerHTML = "";
    if (state.gameOverReason) {
      const team = state.gameOverReason.winnerTeam;
      const char = team === "red" ? "赤" : "青";

      const teamSpan = document.createElement("span");
      teamSpan.className = `clue-count team-${team}`;
      teamSpan.textContent = char;

      els.clueDisplay.appendChild(teamSpan);
      els.clueDisplay.appendChild(document.createTextNode("チームの勝利"));
    } else if (state.currentClue) {
      els.clueDisplay.appendChild(
        document.createTextNode(`${state.currentClue.word} `)
      );

      const countSpan = document.createElement("span");
      countSpan.className = `clue-count team-${state.activeTeam}`;
      countSpan.textContent = String(state.currentClue.count);
      els.clueDisplay.appendChild(countSpan);
    } else {
      const team = state.activeTeam;
      const char = team === "red" ? "赤" : "青";

      const teamSpan = document.createElement("span");
      teamSpan.className = `clue-count team-${team}`;
      teamSpan.textContent = char;

      els.clueDisplay.appendChild(teamSpan);
      els.clueDisplay.appendChild(document.createTextNode("チームのターン"));
    }

    els.redRemaining.textContent = String(state.redRemaining);
    els.blueRemaining.textContent = String(state.blueRemaining);

    els.board.innerHTML = "";
    state.cards.forEach((card) => {
      const div = document.createElement("div");
      div.className = "card";

      if (card.revealed || isSpymasterView) {
        div.classList.add(`color-${card.color}`);
      }
      if (card.revealed) {
        div.classList.add("revealed");
      }
      if (card.isLastPicked) {
        div.classList.add("last-picked");
      }

      const wordEl = document.createElement("div");
      wordEl.className = "card-word";
      wordEl.textContent = card.word;

      div.appendChild(wordEl);
      els.board.appendChild(div);
    });

    els.stepSlider.max = String(state.totalSteps);
    els.stepSlider.value = String(state.step);
    els.stepCounter.textContent = `${state.step} / ${state.totalSteps} 手`;

    els.firstBtn.disabled = state.step <= 0;
    els.prevBtn.disabled = state.step <= 0;
    els.nextBtn.disabled = state.step >= state.totalSteps;
    els.lastBtn.disabled = state.step >= state.totalSteps;
    if (els.prevTurnBtn) els.prevTurnBtn.disabled = els.prevBtn.disabled;
    if (els.nextTurnBtn) els.nextTurnBtn.disabled = els.nextBtn.disabled;

    const items = els.actionLog.querySelectorAll("li");
    items.forEach((li) => {
      const s = Number(li.dataset.step);
      li.classList.toggle("active-step", s === state.step);
    });
  }

  function goToStep(nextStep) {
    currentStep = Math.max(0, Math.min(nextStep, currentKifu.actions.length));
    render();
  }

  // 各ターンで最後のカードがめくられた直後の手数
  function turnStops() {
    const acts = currentKifu.actions;
    return acts.flatMap((a, i) => (a.type === "guess" && acts[i + 1]?.type !== "guess" ? [i + 1] : []));
  }

  function goToPrevTurn() {
    goToStep(turnStops().findLast((s) => s < currentStep) ?? 0);
  }

  function goToNextTurn() {
    goToStep(turnStops().find((s) => s > currentStep) ?? currentKifu.actions.length);
  }

  function applyKifu(kifuObj, step = 0) {
    currentKifu = kifuObj;
    currentStep = Math.max(0, Math.min(step, currentKifu.actions.length));
    initLog();
    render();
  }

  async function buildShareUrl() {
    const hash = await window.KifuCodec.encodeKifuToHash(currentKifu);
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}${hash}`;
  }

  async function handleCopyShareUrl() {
    try {
      const shareUrl = await buildShareUrl();
      const hashIdx = shareUrl.indexOf("#");
      if (hashIdx >= 0) {
        window.history.replaceState(null, "", shareUrl.slice(hashIdx));
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setFeedback("共有URLをコピーしました");
      } else {
        els.shareUrlInput.value = shareUrl;
        els.shareUrlInput.select();
        setFeedback("URLを生成しました（入力欄からコピーしてください）");
      }
    } catch (err) {
      console.error("handleCopyShareUrl error:", err);
      setFeedback(`共有URLの生成に失敗しました（${err?.message || "不明なエラー"}）`, true);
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
      const saved = await window.KifuHistory?.add(hash, true);
      setFeedback(saved ? "共有棋譜を読み込んで保存しました" : "共有棋譜を読み込みましたが、保存できませんでした", !saved);
    } catch (err) {
      console.error("handleLoadFromInput error:", err);
      setFeedback(`不正な共有URLまたはデータです（${err?.message || "不明なエラー"}）`, true);
    }
  }

  function handleResetSample() {
    window.history.replaceState(null, "", window.location.pathname);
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
      console.error("initFromHash error:", err);
      setFeedback(`URLの棋譜データを復元できませんでした（${err?.message || "不明なエラー"}）`, true);
    }
    applyKifu(SAMPLE_KIFU, 0);
  }

  els.firstBtn.addEventListener("click", () => goToStep(0));
  els.prevBtn.addEventListener("click", () => goToStep(currentStep - 1));
  els.nextBtn.addEventListener("click", () => goToStep(currentStep + 1));
  els.lastBtn.addEventListener("click", () => goToStep(currentKifu.actions.length));

  els.prevTurnBtn?.addEventListener("click", goToPrevTurn);
  els.nextTurnBtn?.addEventListener("click", goToNextTurn);

  els.stepSlider.addEventListener("input", (e) => {
    goToStep(Number(e.target.value));
  });

  els.spymasterToggle.addEventListener("change", (e) => {
    isSpymasterView = e.target.checked;
    render();
  });

  els.copyShareUrlBtn.addEventListener("click", handleCopyShareUrl);
  els.loadShareUrlBtn.addEventListener("click", handleLoadFromInput);
  els.resetSampleBtn.addEventListener("click", handleResetSample);

  els.shareUrlInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      handleLoadFromInput();
    }
  });

  window.addEventListener("hashchange", () => {
    initFromHash();
  });

  document.addEventListener("keydown", (e) => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
    if (e.key === "ArrowLeft") {
      goToStep(currentStep - 1);
    } else if (e.key === "ArrowRight") {
      goToStep(currentStep + 1);
    }
  });

  initFromHash();
})();
