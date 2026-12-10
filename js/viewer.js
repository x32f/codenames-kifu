(() => {
  const kifu = SAMPLE_KIFU;
  let currentStep = 0;
  let isSpymasterView = true;

  const els = {
    board: document.getElementById("board"),
    clueDisplay: document.getElementById("clueDisplay"),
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
      if (act.team === "red" || act.team === "blue") {
        li.classList.add(`team-${act.team}`);
      }
      li.textContent = formatActionText(act, kifu.cards);
      li.style.cursor = "pointer";
      li.addEventListener("click", () => goToStep(idx + 1));
      els.actionLog.appendChild(li);
    });
  }

  function render() {
    const state = computeBoardAt(kifu, currentStep);

    // ヒント・勝敗・手番表示（1行・対象チームの1文字または数字をチーム色に）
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

      const countSpan = document.createElement("span");
      countSpan.className = `clue-count team-${state.activeTeam}`;
      countSpan.textContent = countVal;
      els.clueDisplay.appendChild(countSpan);
    }

    els.redRemaining.textContent = String(state.redRemaining);
    els.blueRemaining.textContent = String(state.blueRemaining);

    // 25枚の盤面描画（単語のみ表示）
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
