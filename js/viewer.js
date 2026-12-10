(() => {
  const kifu = SAMPLE_KIFU;
  let currentStep = 0;
  let isSpymasterView = true;

  const els = {
    board: document.getElementById("board"),
    currentClue: document.getElementById("currentClue"),
    turnStatus: document.getElementById("turnStatus"),
    redRemaining: document.getElementById("redRemaining"),
    blueRemaining: document.getElementById("blueRemaining"),
    firstBtn: document.getElementById("firstBtn"),
    prevBtn: document.getElementById("prevBtn"),
    nextBtn: document.getElementById("nextBtn"),
    lastBtn: document.getElementById("lastBtn"),
    stepSlider: document.getElementById("stepSlider"),
    stepCounter: document.getElementById("stepCounter"),
    spymasterToggle: document.getElementById("spymasterToggle"),
    actionLog: document.getElementById("actionLog")
  };

  function initLog() {
    els.actionLog.innerHTML = "";
    kifu.actions.forEach((act, idx) => {
      const li = document.createElement("li");
      li.dataset.step = String(idx + 1);
      li.textContent = formatActionText(act, kifu.cards);
      li.style.cursor = "pointer";
      li.addEventListener("click", () => goToStep(idx + 1));
      els.actionLog.appendChild(li);
    });
  }

  function render() {
    const state = computeBoardAt(kifu, currentStep);

    // ヒント表示
    if (state.currentClue) {
      els.currentClue.textContent =
        `${teamLabel(state.currentClue.team)}：「${state.currentClue.word}」(${state.currentClue.count})`;
    } else {
      els.currentClue.textContent = "なし";
    }

    // 手番・勝敗
    els.turnStatus.textContent = state.gameOverReason
      ? `終了：${state.gameOverReason}`
      : `${teamLabel(state.activeTeam)}のターン`;

    // 残り枚数
    els.redRemaining.textContent = String(state.redRemaining);
    els.blueRemaining.textContent = String(state.blueRemaining);

    // 25枚の盤面描画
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

      const metaEl = document.createElement("div");
      metaEl.className = "card-meta";
      if (card.revealed) {
        metaEl.textContent = `${card.revealedStep}手目で公開`;
      } else if (isSpymasterView) {
        const colorName = {
          red: "赤",
          blue: "青",
          neutral: "中立",
          assassin: "暗殺者"
        }[card.color];
        metaEl.textContent = colorName;
      }

      div.appendChild(wordEl);
      div.appendChild(metaEl);
      els.board.appendChild(div);
    });

    // コントロール同期
    els.stepSlider.max = String(state.totalSteps);
    els.stepSlider.value = String(state.step);
    els.stepCounter.textContent = `${state.step} / ${state.totalSteps} 手`;

    els.firstBtn.disabled = state.step <= 0;
    els.prevBtn.disabled = state.step <= 0;
    els.nextBtn.disabled = state.step >= state.totalSteps;
    els.lastBtn.disabled = state.step >= state.totalSteps;

    // ログの現在手ハイライト
    const items = els.actionLog.querySelectorAll("li");
    items.forEach((li) => {
      const s = Number(li.dataset.step);
      li.classList.toggle("active-step", s === state.step);
    });
  }

  function goToStep(nextStep) {
    currentStep = Math.max(0, Math.min(nextStep, kifu.actions.length));
    render();
  }

  els.firstBtn.addEventListener("click", () => goToStep(0));
  els.prevBtn.addEventListener("click", () => goToStep(currentStep - 1));
  els.nextBtn.addEventListener("click", () => goToStep(currentStep + 1));
  els.lastBtn.addEventListener("click", () => goToStep(kifu.actions.length));

  els.stepSlider.addEventListener("input", (e) => {
    goToStep(Number(e.target.value));
  });

  els.spymasterToggle.addEventListener("change", (e) => {
    isSpymasterView = e.target.checked;
    render();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      goToStep(currentStep - 1);
    } else if (e.key === "ArrowRight") {
      goToStep(currentStep + 1);
    }
  });

  initLog();
  render();
})();
