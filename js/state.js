const SAMPLE_KIFU = {
  version: 1,
  firstTeam: "red",
  cards: [
    { index: 0, word: "列", color: "neutral" },
    { index: 1, word: "コート", color: "red" },
    { index: 2, word: "スポット", color: "blue" },
    { index: 3, word: "バナナ", color: "blue" },
    { index: 4, word: "サークル", color: "neutral" },

    { index: 5, word: "アメリカ", color: "red" },
    { index: 6, word: "風", color: "neutral" },
    { index: 7, word: "アマゾン", color: "blue" },
    { index: 8, word: "忍者", color: "blue" },
    { index: 9, word: "キャンプ", color: "blue" },

    { index: 10, word: "イギリス", color: "red" },
    { index: 11, word: "火", color: "red" },
    { index: 12, word: "プラスチック", color: "neutral" },
    { index: 13, word: "宝", color: "red" },
    { index: 14, word: "スーパーヒーロー", color: "blue" },

    { index: 15, word: "教師", color: "blue" },
    { index: 16, word: "海賊", color: "blue" },
    { index: 17, word: "ラケット", color: "red" },
    { index: 18, word: "フランス", color: "red" },
    { index: 19, word: "象牙", color: "assassin" },

    { index: 20, word: "ガス", color: "neutral" },
    { index: 21, word: "ポイント", color: "red" },
    { index: 22, word: "ライン", color: "neutral" },
    { index: 23, word: "リンゴ", color: "neutral" },
    { index: 24, word: "ハード", color: "red" }
  ],
  actions: [
    // 赤チーム: 国3 → アメリカ、フランス、イギリス
    { type: "clue", team: "red", word: "国", count: 3 },
    { type: "guess", team: "red", cardIndex: 5 },
    { type: "guess", team: "red", cardIndex: 18 },
    { type: "guess", team: "red", cardIndex: 10 },
    { type: "check", team: "red" },
    { type: "endTurn", team: "red" },

    // 青チーム: 森3 → アマゾン、バナナ、風
    { type: "clue", team: "blue", word: "森", count: 3 },
    { type: "guess", team: "blue", cardIndex: 7 },
    { type: "guess", team: "blue", cardIndex: 3 },
    { type: "guess", team: "blue", cardIndex: 6 },
    { type: "endTurn", team: "blue" },

    // 赤チーム: テニス4 → ラケット、コート、ポイント、サークル
    { type: "clue", team: "red", word: "テニス", count: 4 },
    { type: "guess", team: "red", cardIndex: 17 },
    { type: "guess", team: "red", cardIndex: 1 },
    { type: "guess", team: "red", cardIndex: 21 },
    { type: "guess", team: "red", cardIndex: 4 },
    { type: "endTurn", team: "red" },

    // 青チーム: 職業3 → 忍者、海賊、キャンプ、スーパーヒーロー
    { type: "clue", team: "blue", word: "職業", count: 3 },
    { type: "guess", team: "blue", cardIndex: 8 },
    { type: "guess", team: "blue", cardIndex: 16 },
    { type: "guess", team: "blue", cardIndex: 9 },
    { type: "guess", team: "blue", cardIndex: 14 },
    { type: "endTurn", team: "blue" },

    // 赤チーム: ドラゴン2 → 宝、火、ハード
    { type: "clue", team: "red", word: "ドラゴン", count: 2 },
    { type: "guess", team: "red", cardIndex: 13 },
    { type: "guess", team: "red", cardIndex: 11 },
    { type: "guess", team: "red", cardIndex: 24 }
  ]
};

// ヒントの枚数の表示（∞は Infinity で持つ）
function formatClueCount(count) {
  return count === Infinity ? "∞" : String(count);
}

function formatActionText(action, cards = SAMPLE_KIFU.cards) {
  if (!action) return "初期状態";
  switch (action.type) {
    case "clue":
      return `ヒント：「${action.word}」${formatClueCount(action.count)}`;
    case "guess": {
      const card = cards[action.cardIndex];
      const word = card ? card.word : `#${action.cardIndex + 1}`;
      return `カード選択：${word}`;
    }
    case "check":
      return "✓ チェック";
    case "timeout":
      return "⏱ 時間切れ";
    case "endTurn":
      return "ターン終了";
    default:
      return "不明な操作";
  }
}

function computeBoardAt(kifu, step) {
  const clampedStep = Math.max(0, Math.min(step, kifu.actions.length));

  const revealedMap = new Map();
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
        const winnerTeam = act.team === "red" ? "blue" : "red";
        gameOverReason = { winnerTeam };
      }
    } else if (act.type === "endTurn") {
      activeTeam = act.team === "red" ? "blue" : "red";
      currentClue = null;
    }
  }

  let redRevealed = 0;
  let blueRevealed = 0;
  for (const [idx] of revealedMap.entries()) {
    const c = kifu.cards[idx];
    if (c?.color === "red") redRevealed++;
    if (c?.color === "blue") blueRevealed++;
  }

  const redRemaining = Math.max(0, redTotal - redRevealed);
  const blueRemaining = Math.max(0, blueTotal - blueRevealed);

  if (!gameOverReason && redRemaining === 0) {
    gameOverReason = { winnerTeam: "red" };
  } else if (!gameOverReason && blueRemaining === 0) {
    gameOverReason = { winnerTeam: "blue" };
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
