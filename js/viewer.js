(() => {
  let sourceKifu = SAMPLE_KIFU; // 復元したままの棋譜
  let currentKifu = SAMPLE_KIFU; // 表示用の棋譜（勝負がついていれば「ゲーム終了」の手が付く）
  let currentStep = 0;
  let isSpymasterView = false;

  const els = {
    board: document.getElementById("board"),
    clueDisplay: document.getElementById("clueDisplay"),
    guessMarks: document.getElementById("guessMarks"),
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
    shareFeedback: document.getElementById("shareFeedback"),
    shareUrlInput: document.getElementById("shareUrlInput"),
    loadShareUrlBtn: document.getElementById("loadShareUrlBtn")
  };

  function setFeedback(msg, isError = false) {
    if (!els.shareFeedback) return;
    els.shareFeedback.textContent = msg;
    els.shareFeedback.classList.toggle("error", Boolean(isError));
  }

  const COLOR_NAME = { red: "赤", blue: "青", neutral: "白", assassin: "黒" };

  // 勝負がついた棋譜には、最終ターンの後ろに「ゲーム終了」の手を付ける。
  // 表示用のコピーを作るだけで、元の棋譜（共有URL・編集に使うもの）は変えない。
  function withGameEnd(kifu) {
    const actions = [...kifu.actions];
    if (!actions.length || !computeBoardAt(kifu, actions.length).gameOverReason) return kifu;
    const { team } = actions.at(-1);
    // 決着の後ろに「ターン終了」がある棋譜は、その手を「ゲーム終了」に置き換える
    if (actions.at(-1).type === "endTurn") actions.pop();
    actions.push({ type: "gameEnd", team });
    return { ...kifu, actions };
  }

  // 進行ログの1行：カード選択は色付きの丸＋単語、ターン終了は自分たちで終えたときだけ ✓
  function renderLogEntry(li, act, idx) {
    if (act.type === "guess") {
      const card = currentKifu.cards[act.cardIndex];
      const dot = document.createElement("span");
      dot.className = `log-dot color-${card?.color}`;
      dot.setAttribute("role", "img");
      dot.setAttribute("aria-label", COLOR_NAME[card?.color] ?? "");
      li.append(dot, document.createTextNode(card ? card.word : `#${act.cardIndex + 1}`));
    } else if (act.type === "gameEnd") {
      li.textContent = "ゲーム終了";
    } else {
      li.textContent = formatActionText(act, currentKifu.cards);
    }
  }

  function initLog() {
    els.actionLog.innerHTML = "";
    currentKifu.actions.forEach((act, idx) => {
      const li = document.createElement("li");
      li.dataset.step = String(idx + 1);
      if (act.team === "red" || act.team === "blue") {
        li.classList.add(`team-${act.team}`);
      }
      renderLogEntry(li, act, idx);
      li.style.cursor = "pointer";
      li.addEventListener("click", () => goToStep(idx + 1));
      els.actionLog.appendChild(li);
    });
  }

  // ヒントの下に、このターンで今のステップまでに選んだカードの丸を並べる。
  // 「チェック」「時間切れ」の手まで進んだら、その印（✓ ⏱）も付ける。
  function renderGuessMarks(state) {
    els.guessMarks.innerHTML = "";
    const acts = currentKifu.actions;
    if (!state.currentClue) {
      // ヒントを出さないまま時間切れでターンが飛ばされた場合は、「○チームのターン」の下に ⏱ を付ける
      if (state.step > 0 && acts[state.step - 1].type === "timeout") {
        els.guessMarks.appendChild(Object.assign(document.createElement("span"), { className: "guess-check", textContent: "⏱" }));
      }
      return;
    }
    let clueAt = state.step - 1;
    while (clueAt >= 0 && acts[clueAt].type !== "clue") clueAt--;
    if (clueAt < 0) return;
    for (let i = clueAt + 1; i < state.step; i++) {
      // 「チェック」「時間切れ」は、選んだカードの丸の後ろに印として付ける
      const mark = { check: "✓", timeout: "⏱" }[acts[i].type];
      if (mark) {
        els.guessMarks.appendChild(Object.assign(document.createElement("span"), { className: "guess-check", textContent: mark }));
      }
      if (acts[i].type !== "guess") continue;
      const color = currentKifu.cards[acts[i].cardIndex]?.color;
      const dot = document.createElement("span");
      dot.className = `log-dot color-${color}`;
      dot.setAttribute("role", "img");
      dot.setAttribute("aria-label", COLOR_NAME[color] ?? "");
      els.guessMarks.appendChild(dot);
    }
  }

  function render() {
    const state = computeBoardAt(currentKifu, currentStep);

    els.clueDisplay.innerHTML = "";
    // 勝利の表示は「ゲーム終了」の手だけ。最後のカード選択では、ヒントを表示する
    if (currentKifu.actions[state.step - 1]?.type === "gameEnd") {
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
      countSpan.textContent = formatClueCount(state.currentClue.count);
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

    renderGuessMarks(state);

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

  // 各ターンの最後の手数（最後のカードがめくられた直後。✓で終えたターンは✓の手）
  // ヒントを出す前に時間切れでスキップされたターンには、止まらない
  // 「ゲーム終了」の手にも止まる
  function turnStops() {
    const acts = currentKifu.actions;
    const picks = ["guess", "check", "timeout"];
    // ターンの最初の手（直前がターン終了か、棋譜の先頭）が時間切れなら、スキップされたターン
    const skipped = (i) => acts[i].type === "timeout" && (i === 0 || acts[i - 1].type === "endTurn");
    return acts.flatMap((a, i) => (a.type === "gameEnd" || (picks.includes(a.type) && !skipped(i) && !picks.includes(acts[i + 1]?.type)) ? [i + 1] : []));
  }

  function goToPrevTurn() {
    goToStep(turnStops().findLast((s) => s < currentStep) ?? 0);
  }

  function goToNextTurn() {
    goToStep(turnStops().find((s) => s > currentStep) ?? currentKifu.actions.length);
  }

  function applyKifu(kifuObj, step = 0) {
    sourceKifu = kifuObj;
    currentKifu = withGameEnd(kifuObj);
    currentStep = Math.max(0, Math.min(step, currentKifu.actions.length));
    initLog();
    render();
    window.KifuHistory?.mark();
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

  // ブラウザが前回のチェック状態を復元しても、表示と食い違わないようにする
  els.spymasterToggle.checked = isSpymasterView;

  els.stepSlider.addEventListener("input", (e) => {
    goToStep(Number(e.target.value));
  });

  els.spymasterToggle.addEventListener("change", (e) => {
    isSpymasterView = e.target.checked;
    render();
  });

  els.loadShareUrlBtn.addEventListener("click", handleLoadFromInput);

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
    if (["INPUT", "TEXTAREA", "SELECT"].includes(activeTag)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const moves = {
      ArrowLeft: () => goToStep(currentStep - 1),
      ArrowRight: () => goToStep(currentStep + 1),
      ArrowUp: goToPrevTurn,
      ArrowDown: goToNextTurn,
      Home: () => goToStep(0),
      End: () => goToStep(currentKifu.actions.length)
    };
    if (moves[e.key]) {
      e.preventDefault();
      moves[e.key]();
    }
  });

  window.KifuViewer = { getKifu: () => sourceKifu };

  initFromHash();
})();
