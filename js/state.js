const SAMPLE_KIFU = {
  version: 1,
  firstTeam: "red",
  cards: [
    { index: 0, word: "リンゴ", color: "red" },
    { index: 1, word: "銀河", color: "blue" },
    { index: 2, word: "鍵", color: "neutral" },
    { index: 3, word: "バナナ", color: "red" },
    { index: 4, word: "影", color: "assassin" },

    { index: 5, word: "海賊", color: "blue" },
    { index: 6, word: "時計", color: "neutral" },
    { index: 7, word: "イチゴ", color: "red" },
    { index: 8, word: "彗星", color: "blue" },
    { index: 9, word: "橋", color: "neutral" },

    { index: 10, word: "森林", color: "blue" },
    { index: 11, word: "氷山", color: "neutral" },
    { index: 12, word: "王冠", color: "red" },
    { index: 13, word: "羅針盤", color: "blue" },
    { index: 14, word: "砂漠", color: "neutral" },

    { index: 15, word: "灯台", color: "red" },
    { index: 16, word: "雷", color: "blue" },
    { index: 17, word: "枕", color: "neutral" },
    { index: 18, word: "火山", color: "red" },
    { index: 19, word: "望遠鏡", color: "blue" },

    { index: 20, word: "鏡", color: "neutral" },
    { index: 21, word: "船長", color: "red" },
    { index: 22, word: "雪原", color: "blue" },
    { index: 23, word: "地図", color: "red" },
    { index: 24, word: "歯車", color: "neutral" }
  ],
  actions: [
    { type: "clue", team: "red", word: "果物", count: 2 },
    { type: "guess", team: "red", cardIndex: 0 },
    { type: "guess", team: "red", cardIndex: 3 },
    { type: "endTurn", team: "red" },

    { type: "clue", team: "blue", word: "宇宙", count: 2 },
    { type: "guess", team: "blue", cardIndex: 1 },
    { type: "guess", team: "blue", cardIndex: 8 },
    { type: "endTurn", team: "blue" },

    { type: "clue", team: "red", word: "王族", count: 1 },
    { type: "guess", team: "red", cardIndex: 12 },
    { type: "endTurn", team: "red" },

    { type: "clue", team: "blue", word: "自然", count: 1 },
    { type: "guess", team: "blue", cardIndex: 10 }
  ]
};

function teamLabel(team) {
  return team === "red" ? "赤チーム" : "青チーム";
}

function formatActionText(action) {
  if (!action) return "初期状態";
  switch (action.type) {
    case "clue":
      return `${teamLabel(action.team)} ヒント：「${action.word}」(${action.count})`;
    case "guess":
      return `${teamLabel(action.team)} カード選択（#${action.cardIndex + 1}）`;
    case "endTurn":
      return `${teamLabel(action.team)} ターン終了`;
    default:
      return "不明な操作";
  }
}

function computeBoardAt(kifu, step) {
  const clampedStep = Math.max(0, Math.min(step, kifu.actions.length));

  const revealedMap = new Map(); // cardIndex -> revealedStep
  let currentClue = null;
  let activeTeam = kifu.firstTeam;
  let lastPickedIndex = null;
  let gameOverReason = null;

  const redTotal = kifu.cards.filter((c) => c.color === "red").length;
  const blueTotal = kifu.cards.filter((c) => c.color === "blue").length;

  for (let i = 0; i < clampedStep; i++) {
    const act = kifu.actions[i];
    const stepNum = i + 1;
    lastPickedIndex = null;

    if (act.type === "clue") {
      currentClue = { team: act.team, word: act.word, count: act.count };
      activeTeam = act.team;
    } else if (act.type === "guess") {
      const card = kifu.cards[act.cardIndex];
      if (card && !revealedMap.has(act.cardIndex)) {
        revealedMap.set(act.cardIndex, stepNum);
      }
      lastPickedIndex = act.cardIndex;

      if (card?.color === "assassin") {
        const winner = act.team === "red" ? "青チーム" : "赤チーム";
        gameOverReason = `暗殺者カード選択（${winner}の勝利）`;
      }
    } else if (act.type === "endTurn") {
      activeTeam = act.team === "red" ? "blue" : "red";
      currentClue = null;
    }
  }

  let redRevealed = 0;
  let blueRevealed = 0;
  for (const [idx, _s] of revealedMap.entries()) {
    const c = kifu.cards[idx];
    if (c?.color === "red") redRevealed++;
    if (c?.color === "blue") blueRevealed++;
  }

  const redRemaining = Math.max(0, redTotal - redRevealed);
  const blueRemaining = Math.max(0, blueTotal - blueRevealed);

  if (!gameOverReason && redRemaining === 0) {
    gameOverReason = "赤チームが全カードをめくり勝利";
  } else if (!gameOverReason && blueRemaining === 0) {
    gameOverReason = "青チームが全カードをめくり勝利";
  }

  const cards = kifu.cards.map((card) => ({
    ...card,
    revealed: revealedMap.has(card.index),
    revealedStep: revealedMap.get(card.index) ?? null,
    isLastPicked: card.index === lastPickedIndex
  }));

  return {
    step: clampedStep,
    totalSteps: kifu.actions.length,
    cards,
    currentClue,
    activeTeam,
    redRemaining,
    blueRemaining,
    gameOverReason
  };
}
