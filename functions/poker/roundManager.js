
/* =========================================================
   ROYAL FLUSH — ROUND MANAGER
   Controle das etapas de uma mão de Texas Hold'em
   Pré-flop | Flop | Turn | River | Showdown
========================================================= */

const { drawCards } = require("./deck");

const {
  validateGameState: validateIntegratedGameState,
  syncFinancialState
} = require("./gameState");

const {
  getPlayersWhoCanAct: getBettingPlayersWhoCanAct
} = require("./betting");

const {
  assignFirstTurn
} = require("./turnManager");


/* =========================================================
   01. CONFIGURAÇÕES DAS RODADAS
========================================================= */

const STREETS = [
  "preflop",
  "flop",
  "turn",
  "river",
  "showdown",
  "finished"
];

const STREET_CARDS = {
  preflop: 0,
  flop: 3,
  turn: 1,
  river: 1
};


/* =========================================================
   02. VALIDAÇÃO DO ESTADO
========================================================= */

function validateGameState(gameState) {
  if (!gameState || typeof gameState !== "object") {
    throw new Error("Estado da partida inválido.");
  }

  if (!STREETS.includes(gameState.street)) {
    throw new Error("Etapa da partida inválida.");
  }

  if (
    !Array.isArray(gameState.players) ||
    gameState.players.length < 2 ||
    gameState.players.length > 6
  ) {
    throw new Error("Lista de jogadores inválida.");
  }

  if (!Array.isArray(gameState.deck)) {
    throw new Error("Baralho inválido.");
  }

  if (!Array.isArray(gameState.communityCards)) {
    throw new Error("Cartas comunitárias inválidas.");
  }

  if (
    !Array.isArray(gameState.burnedCards)
  ) {
    throw new Error("Cartas queimadas inválidas.");
  }

  if (!gameState.betting) {
    throw new Error("Estado financeiro da partida ausente.");
  }

  validateIntegratedGameState(gameState);

  return true;
}


/* =========================================================
   03. IDENTIFICAR A PRÓXIMA RODADA
========================================================= */

function getNextStreet(currentStreet) {
  const currentIndex = STREETS.indexOf(currentStreet);

  if (currentIndex === -1) {
    throw new Error("Etapa atual inválida.");
  }

  if (currentStreet === "finished") {
    return "finished";
  }

  return STREETS[currentIndex + 1];
}

function getCardsToDeal(street) {
  if (
    !Object.prototype.hasOwnProperty.call(
      STREET_CARDS,
      street
    )
  ) {
    return 0;
  }

  return STREET_CARDS[street];
}


/* =========================================================
   04. IDENTIFICAR JOGADORES
========================================================= */

function getPlayersStillInHand(players) {
  return players.filter(player => {
    return player.folded !== true &&
      player.sittingOut !== true;
  });
}

function getPlayersWhoCanAct(players) {
  return players.filter(player => {
    return player.folded !== true &&
      player.allIn !== true &&
      player.sittingOut !== true &&
      player.chips > 0;
  });
}


/* =========================================================
   05. CONSOLIDAR CONTRIBUIÇÕES
========================================================= */

// Mantida como função auxiliar para listas de jogadores.
function settleStreetContributions(players) {
  if (!Array.isArray(players)) {
    throw new Error("Lista de jogadores inválida.");
  }

  return players.map(player => {
    const currentBet = Number(player.bet || 0);

    const previousContribution = Number(
      player.totalContribution || 0
    );

    if (
      !Number.isSafeInteger(currentBet) ||
      currentBet < 0 ||
      !Number.isSafeInteger(previousContribution) ||
      previousContribution < 0
    ) {
      throw new Error("Contribuição de jogador inválida.");
    }

    return {
      ...player,
      totalContribution:
        previousContribution + currentBet,
      bet: 0,
      acted: false
    };
  });
}


// Consolida as apostas no estado financeiro oficial.
function settleBettingContributions(betting) {
  if (
    !betting ||
    !betting.players ||
    typeof betting.players !== "object"
  ) {
    throw new Error("Estado financeiro inválido.");
  }

  const updatedPlayers = {};

  for (const [uid, player] of Object.entries(betting.players)) {
    const currentBet = Number(player.bet || 0);

    const previousContribution = Number(
      player.totalContribution || 0
    );

    if (
      !Number.isSafeInteger(currentBet) ||
      currentBet < 0 ||
      !Number.isSafeInteger(previousContribution) ||
      previousContribution < 0
    ) {
      throw new Error(
        `Contribuição inválida para o jogador ${uid}.`
      );
    }

    updatedPlayers[uid] = {
      ...player,

      totalContribution:
        previousContribution + currentBet,

      bet: 0,

      acted: false,

      canRaise:
        player.folded !== true &&
        player.allIn !== true &&
        player.sittingOut !== true
    };
  }

  return {
    ...betting,

    players: updatedPlayers,

    currentBet: 0,

    currentTurnUid: null,

    roundComplete: false
  };
}


/* =========================================================
   06. DISTRIBUIR CARTAS COMUNITÁRIAS
========================================================= */

function dealStreetCards(deck, street, burnedCards = []) {
  if (!Array.isArray(deck)) {
    throw new Error("Baralho inválido.");
  }

  if (!Array.isArray(burnedCards)) {
    throw new Error("Lista de cartas queimadas inválida.");
  }

  const cardsToDeal = getCardsToDeal(street);

  if (cardsToDeal === 0) {
    return {
      cards: [],
      remainingDeck: [...deck],
      burnedCards: [...burnedCards]
    };
  }

  const totalToDraw = cardsToDeal + 1;

  if (deck.length < totalToDraw) {
    throw new Error(
      "Não existem cartas suficientes no baralho."
    );
  }

  const result = drawCards(deck, totalToDraw);

  return {
    cards: result.cards.slice(1),

    remainingDeck: result.remainingDeck,

    burnedCards: [
      ...burnedCards,
      result.cards[0]
    ]
  };
}


/* =========================================================
   07. PREPARAR O ESTADO DA NOVA RODADA
========================================================= */

function prepareNextBettingRound(gameState) {
  const nextBetting = settleBettingContributions(
    gameState.betting
  );

  const nextState = {
    ...gameState,

    players: gameState.players.map(player => ({
      ...player
    })),

    betting: nextBetting,

    currentTurnUid: null,
    currentTurnSeat: null,

    currentBet: 0,

    bettingComplete: false
  };

  // Sincroniza os jogadores com o estado financeiro.
  syncFinancialState(nextState);

  // Se restar no máximo um jogador apto a agir,
  // não existe mais rodada de apostas.
  const playersWhoCanAct =
    getBettingPlayersWhoCanAct(nextState.betting);

  if (playersWhoCanAct.length <= 1) {
    nextState.bettingComplete = true;
    nextState.betting.roundComplete = true;

    return nextState;
  }

  // Define o primeiro jogador da nova rodada.
  const turnState = assignFirstTurn(nextState);

  nextState.currentTurnUid =
    turnState.currentTurnUid;

  nextState.currentTurnSeat =
    turnState.currentTurnSeat;

  nextState.bettingComplete =
    turnState.bettingComplete;

  nextState.betting.currentTurnUid =
    nextState.currentTurnUid;

  nextState.betting.roundComplete =
    nextState.bettingComplete;

  return nextState;
}


/* =========================================================
   08. AVANÇAR A RODADA
========================================================= */

function advanceStreet(gameState) {
  validateGameState(gameState);

  if (
    gameState.street === "showdown" ||
    gameState.street === "finished"
  ) {
    throw new Error("A mão já chegou ao fim.");
  }

  if (gameState.bettingComplete !== true) {
    throw new Error(
      "A rodada de apostas ainda não terminou."
    );
  }

  const playersInHand = getPlayersStillInHand(
    gameState.players
  );

  if (playersInHand.length === 0) {
    throw new Error(
      "Nenhum jogador permanece na mão."
    );
  }

  /*
   * Se todos os adversários desistiram,
   * a mão termina sem distribuir novas cartas.
   */
  if (playersInHand.length === 1) {
    const nextState = prepareNextBettingRound(gameState);

    nextState.street = "finished";

    nextState.bettingComplete = true;

    nextState.betting.roundComplete = true;

    nextState.result = {
      type: "uncontested",
      winner: playersInHand[0].uid
    };

    return nextState;
  }

  const nextStreet = getNextStreet(gameState.street);

  const nextState = prepareNextBettingRound(gameState);

  /*
   * Depois do River, a próxima etapa é o Showdown.
   */
  if (nextStreet === "showdown") {
    nextState.street = "showdown";

    nextState.bettingComplete = true;

    nextState.betting.roundComplete = true;

    nextState.currentTurnUid = null;
    nextState.currentTurnSeat = null;

    nextState.betting.currentTurnUid = null;

    validateGameState(nextState);

    return nextState;
  }

  /*
   * Distribui Flop, Turn ou River.
   */
  const dealResult = dealStreetCards(
    nextState.deck,
    nextStreet,
    nextState.burnedCards
  );

  nextState.deck = dealResult.remainingDeck;

  nextState.communityCards = [
    ...nextState.communityCards,
    ...dealResult.cards
  ];

  nextState.burnedCards =
    dealResult.burnedCards;

  nextState.street = nextStreet;

  // O pote permanece acumulado.
  // Apenas as apostas da rodada anterior
  // foram transferidas para totalContribution.

  validateGameState(nextState);

  return nextState;
}


/* =========================================================
   09. FINALIZAR A MÃO
========================================================= */

function finishHand(gameState, result) {
  validateGameState(gameState);

  if (gameState.street !== "showdown") {
    throw new Error(
      "A mão ainda não chegou ao showdown."
    );
  }

  if (!result || typeof result !== "object") {
    throw new Error("Resultado da mão inválido.");
  }

  const finishedState = {
    ...gameState,

    street: "finished",

    bettingComplete: true,

    currentTurnUid: null,
    currentTurnSeat: null,

    betting: {
      ...gameState.betting,
      currentTurnUid: null,
      roundComplete: true
    },

    result
  };

  validateGameState(finishedState);

  return finishedState;
}


/* =========================================================
   10. EXPORTAÇÕES
========================================================= */

module.exports = {
  STREETS,
  STREET_CARDS,

  validateGameState,

  getNextStreet,
  getCardsToDeal,

  getPlayersStillInHand,
  getPlayersWhoCanAct,

  settleStreetContributions,
  settleBettingContributions,

  dealStreetCards,

  prepareNextBettingRound,

  advanceStreet,
  finishHand
};
