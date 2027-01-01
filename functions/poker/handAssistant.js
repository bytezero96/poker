/* =========================================================
   ROYAL FLUSH — HAND ASSISTANT
   Análise estratégica e recomendações de poker
   Texas Hold'em
   Somente leitura: não executa ações nem altera o estado
========================================================= */

const {
  evaluateBestHand
} = require("./handEvaluator");


/* =========================================================
   01. CONSTANTES
========================================================= */

const VALID_STREETS = [
  "preflop",
  "flop",
  "turn",
  "river"
];

const RANK_VALUES = {
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  "10": 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14
};


/* =========================================================
   02. VALIDAÇÃO DO ESTADO
========================================================= */

function validateAssistantState(gameState) {
  if (
    !gameState ||
    typeof gameState !== "object" ||
    Array.isArray(gameState)
  ) {
    throw new Error(
      "Estado do assistente inválido."
    );
  }

  if (gameState.status !== "active") {
    throw new Error(
      "O assistente só pode analisar uma mão ativa."
    );
  }

  if (!VALID_STREETS.includes(gameState.street)) {
    throw new Error(
      "Etapa da mão inválida para análise."
    );
  }

  if (!Array.isArray(gameState.players)) {
    throw new Error(
      "Lista de jogadores inválida."
    );
  }

  if (!Array.isArray(gameState.communityCards)) {
    throw new Error(
      "Cartas comunitárias inválidas."
    );
  }

  if (
    !Number.isSafeInteger(gameState.pot) ||
    gameState.pot < 0
  ) {
    throw new Error(
      "Pote inválido para análise."
    );
  }

  if (
    !Number.isSafeInteger(gameState.currentBet) ||
    gameState.currentBet < 0
  ) {
    throw new Error(
      "Aposta atual inválida."
    );
  }

  if (
    !gameState.betting ||
    typeof gameState.betting !== "object"
  ) {
    throw new Error(
      "Estado das apostas inválido."
    );
  }

  return true;
}


/* =========================================================
   03. LOCALIZAR JOGADOR
========================================================= */

function getAssistantPlayer(gameState, uid) {
  if (
    typeof uid !== "string" ||
    uid.trim().length === 0
  ) {
    throw new Error(
      "Identificador do jogador inválido."
    );
  }

  const player = gameState.players.find(
    item => item.uid === uid
  );

  if (!player) {
    throw new Error(
      "Jogador não encontrado na mão."
    );
  }

  if (
    player.folded ||
    player.sittingOut
  ) {
    throw new Error(
      "Jogador não está elegível para análise."
    );
  }

  if (
    !Array.isArray(player.holeCards) ||
    player.holeCards.length !== 2
  ) {
    throw new Error(
      "Cartas privadas do jogador inválidas."
    );
  }

  const bettingPlayer = Array.isArray(
    gameState.betting.players
  )
    ? gameState.betting.players.find(
        item => item.uid === uid
      )
    : gameState.betting.players?.[uid];

  if (!bettingPlayer) {
    throw new Error(
      "Jogador não encontrado no estado das apostas."
    );
  }

  return {
    player,
    bettingPlayer
  };
}


/* =========================================================
   04. VALIDAR CARTAS
========================================================= */

function validateAssistantCards(cards) {
  if (!Array.isArray(cards)) {
    throw new Error(
      "Lista de cartas inválida."
    );
  }

  const validRanks = Object.keys(RANK_VALUES);

  const validSuits = [
    "clubs",
    "diamonds",
    "hearts",
    "spades"
  ];

  const usedCards = new Set();

  for (const card of cards) {
    if (
      !card ||
      !validRanks.includes(card.rank) ||
      !validSuits.includes(card.suit)
    ) {
      throw new Error(
        "Carta inválida encontrada na análise."
      );
    }

    const key = `${card.rank}-${card.suit}`;

    if (usedCards.has(key)) {
      throw new Error(
        "Cartas duplicadas encontradas na análise."
      );
    }

    usedCards.add(key);
  }

  return true;
}


/* =========================================================
   05. ANÁLISE PRÉ-FLOP
========================================================= */

function analyzePreflop(holeCards) {
  validateAssistantCards(holeCards);

  const first = holeCards[0];
  const second = holeCards[1];

  const firstValue = RANK_VALUES[first.rank];
  const secondValue = RANK_VALUES[second.rank];

  const highCard = Math.max(
    firstValue,
    secondValue
  );

  const lowCard = Math.min(
    firstValue,
    secondValue
  );

  const pair = firstValue === secondValue;

  const suited = first.suit === second.suit;

  const gap = highCard - lowCard;

  const connected = gap === 1;

  const premiumPair =
    pair && highCard >= 10;

  const highPair =
    pair && highCard >= 7;

  const twoHighCards =
    highCard >= 12 && lowCard >= 10;

  const strongSuited =
    suited &&
    highCard >= 12 &&
    lowCard >= 9;

  let strength = "weak";
  let score = 20;
  let description = "Mão inicial fraca.";

  if (premiumPair) {
    strength = "premium";
    score = 95;
    description = "Par inicial premium.";
  } else if (
    pair ||
    twoHighCards ||
    strongSuited
  ) {
    strength = "strong";
    score = 75;
    description = "Mão inicial forte.";
  } else if (
    highCard >= 11 ||
    (suited && connected) ||
    (suited && gap <= 2)
  ) {
    strength = "medium";
    score = 50;
    description = "Mão inicial intermediária.";
  }

  return {
    stage: "preflop",
    strength,
    score,
    description,
    pair,
    suited,
    connected,
    highCard,
    lowCard
  };
}


/* =========================================================
   06. ANÁLISE PÓS-FLOP
========================================================= */

function analyzePostflop(
  holeCards,
  communityCards
) {
  const cards = [
    ...holeCards,
    ...communityCards
  ];

  validateAssistantCards(cards);

  if (
    communityCards.length < 3 ||
    communityCards.length > 5
  ) {
    throw new Error(
      "Quantidade de cartas comunitárias inválida."
    );
  }

  const evaluation = evaluateBestHand(cards);

  const category = evaluation.category;

  let strength = "weak";
  let score = 20;

  if (typeof category === "number") {
    if (category >= 7) {
      strength = "premium";
      score = 98;
    } else if (category >= 4) {
      strength = "strong";
      score = 85;
    } else if (category === 3) {
      strength = "strong";
      score = 75;
    } else if (category === 2) {
      strength = "medium";
      score = 60;
    } else if (category === 1) {
      strength = "medium";
      score = 45;
    }
  } else {
    const normalized = String(category || evaluation.name || "")
      .toLowerCase();

    if (
      normalized.includes("royal") ||
      normalized.includes("straight-flush") ||
      normalized.includes("quad") ||
      normalized.includes("four")
    ) {
      strength = "premium";
      score = 98;
    } else if (
      normalized.includes("full-house") ||
      normalized.includes("flush") ||
      normalized.includes("straight") ||
      normalized.includes("trips") ||
      normalized.includes("three")
    ) {
      strength = "strong";
      score = 85;
    } else if (
      normalized.includes("two-pair") ||
      normalized.includes("two pair")
    ) {
      strength = "medium";
      score = 60;
    } else if (
      normalized.includes("pair")
    ) {
      strength = "medium";
      score = 45;
    }
  }

  return {
    stage: "postflop",
    strength,
    score,
    description: evaluation.name,
    evaluation
  };
}


/* =========================================================
   07. CALCULAR SITUAÇÃO DA APOSTA
========================================================= */

function analyzeBettingSituation(
  gameState,
  player,
  bettingPlayer
) {
  const currentBet = gameState.currentBet;
  const playerBet = bettingPlayer.bet;

  if (
    !Number.isSafeInteger(playerBet) ||
    playerBet < 0
  ) {
    throw new Error(
      "Aposta do jogador inválida."
    );
  }

  const callAmount = Math.max(
    0,
    currentBet - playerBet
  );

  const potAfterCall =
    gameState.pot + callAmount;

  const potOdds = callAmount > 0
    ? callAmount / potAfterCall
    : 0;

  return {
    currentBet,
    playerBet,
    callAmount,
    potAfterCall,
    potOdds,
    facingBet: callAmount > 0,
    canRaise:
      bettingPlayer.canRaise !== false &&
      bettingPlayer.allIn !== true &&
      bettingPlayer.chips > callAmount
  };
}


/* =========================================================
   08. RECOMENDAÇÃO DE AÇÃO
========================================================= */

function recommendAction(
  handAnalysis,
  bettingSituation
) {
  const {
    strength,
    score
  } = handAnalysis;

  const {
    facingBet,
    canRaise,
    callAmount,
    potOdds
  } = bettingSituation;

  let action;
  let reason;

  if (facingBet) {
    const estimatedStrength = score / 100;

    if (
      strength === "premium" &&
      canRaise
    ) {
      action = "raise";
      reason = "Mão muito forte diante de uma aposta.";
    } else if (
      estimatedStrength >= potOdds
    ) {
      action = "call";
      reason = "A força estimada da mão justifica considerar o call.";
    } else {
      action = "fold";
      reason = "A força estimada da mão é inferior ao preço do call.";
    }
  } else if (
    strength === "premium" ||
    strength === "strong"
  ) {
    action = canRaise
      ? "raise"
      : "check";

    reason = canRaise
      ? "Mão forte sem aposta enfrentada."
      : "Não há possibilidade de aumentar a aposta.";
  } else {
    action = "check";
    reason = "Não há aposta a pagar e a mão não indica força suficiente para aumentar.";
  }

  if (
    action === "raise" &&
    !canRaise
  ) {
    action = facingBet
      ? "call"
      : "check";

    reason = "Aumentar não está disponível para este jogador.";
  }

  if (
    action === "call" &&
    callAmount === 0
  ) {
    action = "check";
  }

  return {
    action,
    reason
  };
}


/* =========================================================
   09. ANALISAR MÃO COMPLETA
========================================================= */

function analyzeHand(gameState, uid) {
  validateAssistantState(gameState);

  const {
    player,
    bettingPlayer
  } = getAssistantPlayer(
    gameState,
    uid
  );

  const handAnalysis =
    gameState.street === "preflop"
      ? analyzePreflop(player.holeCards)
      : analyzePostflop(
          player.holeCards,
          gameState.communityCards
        );

  const bettingSituation =
    analyzeBettingSituation(
      gameState,
      player,
      bettingPlayer
    );

  const recommendation =
    recommendAction(
      handAnalysis,
      bettingSituation
    );

  return {
    uid,
    street: gameState.street,

    hand: handAnalysis,

    betting: {
      pot: gameState.pot,
      currentBet: bettingSituation.currentBet,
      playerBet: bettingSituation.playerBet,
      callAmount: bettingSituation.callAmount,
      potOdds: Number(
        bettingSituation.potOdds.toFixed(4)
      ),
      facingBet: bettingSituation.facingBet,
      canRaise: bettingSituation.canRaise
    },

    recommendation: {
      action: recommendation.action,
      reason: recommendation.reason
    }
  };
}


/* =========================================================
   10. EXPORTAÇÕES
========================================================= */

module.exports = {
  VALID_STREETS,
  RANK_VALUES,
  validateAssistantState,
  getAssistantPlayer,
  validateAssistantCards,
  analyzePreflop,
  analyzePostflop,
  analyzeBettingSituation,
  recommendAction,
  analyzeHand
};
