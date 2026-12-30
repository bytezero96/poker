
/* =========================================================
   ROYAL FLUSH — GAME STATE
   Integração entre Hand State e Betting Engine
   Executado exclusivamente no servidor
========================================================= */

const {
  createBettingState,
  validateState
} = require("./betting");


/* =========================================================
   01. CONSTANTES
========================================================= */

const VALID_STATUSES = [
  "active",
  "showdown",
  "finished"
];

const VALID_STREETS = [
  "preflop",
  "flop",
  "turn",
  "river",
  "showdown",
  "finished"
];

const PLAYER_FINANCIAL_FIELDS = [
  "chips",
  "bet",
  "totalContribution"
];

const PLAYER_STATE_FIELDS = [
  "folded",
  "allIn",
  "sittingOut",
  "acted",
  "canRaise"
];


/* =========================================================
   02. VALIDAR ESTADO DA MÃO
========================================================= */

function validateHandState(handState) {
  if (
    !handState ||
    typeof handState !== "object" ||
    Array.isArray(handState)
  ) {
    throw new Error("Estado da mão inválido.");
  }

  if (
    typeof handState.handId !== "string" ||
    handState.handId.trim().length === 0
  ) {
    throw new Error("Identificador da mão inválido.");
  }

  if (
    !Array.isArray(handState.players) ||
    handState.players.length < 2 ||
    handState.players.length > 6
  ) {
    throw new Error(
      "A mão precisa ter entre 2 e 6 jogadores."
    );
  }

  if (!Array.isArray(handState.communityCards)) {
    throw new Error("Cartas comunitárias inválidas.");
  }

  if (!Array.isArray(handState.burnedCards)) {
    throw new Error("Cartas queimadas inválidas.");
  }

  if (!VALID_STATUSES.includes(handState.status)) {
    throw new Error("Status da mão inválido.");
  }

  if (!VALID_STREETS.includes(handState.street)) {
    throw new Error("Etapa da mão inválida.");
  }

  if (
    handState.status === "showdown" &&
    handState.street !== "showdown"
  ) {
    throw new Error(
      "Uma mão em showdown precisa estar na etapa showdown."
    );
  }

  if (
    handState.status === "finished" &&
    handState.street !== "finished"
  ) {
    throw new Error(
      "Uma mão finalizada precisa estar na etapa finished."
    );
  }

  if (
    handState.status === "active" &&
    ["showdown", "finished"].includes(handState.street)
  ) {
    throw new Error(
      "Uma mão ativa não pode estar em uma etapa final."
    );
  }

  const playerIds = new Set();
  const seats = new Set();

  for (const player of handState.players) {
    if (
      !player ||
      typeof player !== "object" ||
      Array.isArray(player)
    ) {
      throw new Error("Dados de jogador inválidos.");
    }

    if (
      typeof player.uid !== "string" ||
      player.uid.trim().length === 0
    ) {
      throw new Error(
        "Jogador com identificador inválido."
      );
    }

    if (playerIds.has(player.uid)) {
      throw new Error(
        "Jogadores duplicados na mão."
      );
    }

    playerIds.add(player.uid);

    if (
      !Number.isInteger(player.seat) ||
      player.seat < 0 ||
      player.seat > 5
    ) {
      throw new Error("Assento de jogador inválido.");
    }

    if (seats.has(player.seat)) {
      throw new Error(
        "Existem jogadores no mesmo assento."
      );
    }

    seats.add(player.seat);

    for (const field of PLAYER_FINANCIAL_FIELDS) {
      if (
        !Number.isSafeInteger(player[field]) ||
        player[field] < 0
      ) {
        throw new Error(
          `Valor financeiro inválido: ${field}.`
        );
      }
    }

    for (const field of [
      "folded",
      "allIn",
      "sittingOut",
      "acted"
    ]) {
      if (typeof player[field] !== "boolean") {
        throw new Error(
          `Estado inválido do jogador: ${field}.`
        );
      }
    }

    if (
      player.canRaise !== undefined &&
      typeof player.canRaise !== "boolean"
    ) {
      throw new Error(
        "Estado de permissão de aumento inválido."
      );
    }
  }

  return true;
}


/* =========================================================
   03. NORMALIZAR JOGADORES
========================================================= */

function normalizePlayers(players) {
  if (!Array.isArray(players)) {
    throw new Error("Lista de jogadores inválida.");
  }

  return players.map(player => ({
    ...player,

    chips: player.chips,
    bet: player.bet,
    totalContribution: player.totalContribution,

    folded: player.folded,
    allIn: player.allIn,
    sittingOut: player.sittingOut,
    acted: player.acted,

    canRaise:
      typeof player.canRaise === "boolean"
        ? player.canRaise
        : true
  }));
}


/* =========================================================
   04. CRIAR ESTADO GERAL DO JOGO
========================================================= */

function createGameState(
  handState,
  smallBlind = 100,
  bigBlind = 200
) {
  validateHandState(handState);

  const normalizedPlayers = normalizePlayers(
    handState.players
  );

  const normalizedHandState = {
    ...handState,
    players: normalizedPlayers
  };

  const betting = createBettingState(
    normalizedPlayers,
    smallBlind,
    bigBlind
  );

  const gameState = {
    ...normalizedHandState,

    betting,

    pot: betting.pot,
    currentBet: betting.currentBet,

    currentTurnUid: null,
    currentTurnSeat: null,

    bettingComplete: betting.roundComplete
  };

  // O Betting Engine é a referência financeira.
  syncFinancialState(gameState);

  validateGameState(gameState);

  return gameState;
}


/* =========================================================
   05. VALIDAR CONFIGURAÇÃO DOS BLINDS
========================================================= */

function validateBlindConfiguration(gameState) {
  const betting = gameState.betting;

  if (betting.blindsPosted !== true) {
    return true;
  }

  const smallBlind = betting.smallBlindAmount;
  const bigBlind = betting.bigBlindAmount;

  if (
    !Number.isSafeInteger(smallBlind) ||
    smallBlind <= 0
  ) {
    throw new Error(
      "Valor do small blind inválido."
    );
  }

  if (
    !Number.isSafeInteger(bigBlind) ||
    bigBlind <= smallBlind
  ) {
    throw new Error(
      "Valor do big blind inválido."
    );
  }

  if (
    gameState.street === "preflop" &&
    betting.bringIn !== bigBlind
  ) {
    throw new Error(
      "O bring-in precisa corresponder ao big blind."
    );
  }

  if (
    gameState.street !== "preflop" &&
    betting.bringIn !== 0
  ) {
    throw new Error(
      "O bring-in precisa ser zerado após o pré-flop."
    );
  }

  return true;
}


/* =========================================================
   06. VALIDAR CORRESPONDÊNCIA DOS JOGADORES
========================================================= */

function validatePlayerSynchronization(gameState) {
  const gamePlayers = gameState.players;
  const bettingPlayers = gameState.betting.players;

  if (
    !bettingPlayers ||
    typeof bettingPlayers !== "object" ||
    Array.isArray(bettingPlayers)
  ) {
    throw new Error(
      "Lista de jogadores do Betting Engine inválida."
    );
  }

  const bettingPlayerIds = Object.keys(bettingPlayers);

  if (bettingPlayerIds.length !== gamePlayers.length) {
    throw new Error(
      "A quantidade de jogadores diverge entre os motores."
    );
  }

  const gamePlayerIds = new Set(
    gamePlayers.map(player => player.uid)
  );

  for (const uid of bettingPlayerIds) {
    if (!gamePlayerIds.has(uid)) {
      throw new Error(
        `Jogador ${uid} não pertence à mão atual.`
      );
    }
  }

  for (const player of gamePlayers) {
    const bettingPlayer = bettingPlayers[player.uid];

    if (!bettingPlayer) {
      throw new Error(
        `Jogador ${player.uid} ausente no motor de apostas.`
      );
    }

    if (player.seat !== bettingPlayer.seat) {
      throw new Error(
        `Assento divergente para o jogador ${player.uid}.`
      );
    }

    for (const field of PLAYER_FINANCIAL_FIELDS) {
      if (player[field] !== bettingPlayer[field]) {
        throw new Error(
          `Divergência financeira em ${field} para ${player.uid}.`
        );
      }
    }

    for (const field of PLAYER_STATE_FIELDS) {
      if (player[field] !== bettingPlayer[field]) {
        throw new Error(
          `Divergência em ${field} para ${player.uid}.`
        );
      }
    }
  }

  return true;
}


/* =========================================================
   07. VALIDAR ESTADO GERAL
========================================================= */

function validateGameState(gameState) {
  if (
    !gameState ||
    typeof gameState !== "object" ||
    Array.isArray(gameState)
  ) {
    throw new Error(
      "Estado geral do jogo inválido."
    );
  }

  validateHandState(gameState);

  if (
    !gameState.betting ||
    typeof gameState.betting !== "object" ||
    Array.isArray(gameState.betting)
  ) {
    throw new Error(
      "Motor de apostas ausente."
    );
  }

  validateState(gameState.betting);

  validateBlindConfiguration(gameState);

  if (
    !Number.isSafeInteger(gameState.pot) ||
    gameState.pot < 0
  ) {
    throw new Error("Pote geral inválido.");
  }

  if (gameState.pot !== gameState.betting.pot) {
    throw new Error(
      "O pote geral diverge do motor de apostas."
    );
  }

  if (
    !Number.isSafeInteger(gameState.currentBet) ||
    gameState.currentBet < 0 ||
    gameState.currentBet !== gameState.betting.currentBet
  ) {
    throw new Error(
      "A aposta atual diverge do motor de apostas."
    );
  }

  if (typeof gameState.bettingComplete !== "boolean") {
    throw new Error(
      "Estado de conclusão das apostas inválido."
    );
  }

  if (
    gameState.betting.roundComplete !==
    gameState.bettingComplete
  ) {
    throw new Error(
      "Estado de conclusão inconsistente entre os motores."
    );
  }

  /*
   * O turno precisa existir nos dois motores
   * ou estar ausente nos dois.
   */

  if (
    gameState.currentTurnUid !==
    gameState.betting.currentTurnUid
  ) {
    throw new Error(
      "O jogador do turno diverge entre Game State e Betting Engine."
    );
  }

  if (
    gameState.currentTurnUid !== null &&
    (
      typeof gameState.currentTurnUid !== "string" ||
      !gameState.currentTurnUid.trim()
    )
  ) {
    throw new Error(
      "Identificador do turno inválido."
    );
  }

  /*
   * O assento do turno também precisa ser válido.
   */

  if (
    gameState.currentTurnSeat !== null &&
    (
      !Number.isInteger(gameState.currentTurnSeat) ||
      gameState.currentTurnSeat < 0 ||
      gameState.currentTurnSeat > 5
    )
  ) {
    throw new Error(
      "Assento do turno inválido."
    );
  }

  /*
   * Não pode existir assento sem jogador no turno.
   */

  if (
    gameState.currentTurnUid === null &&
    gameState.currentTurnSeat !== null
  ) {
    throw new Error(
      "Existe um assento de turno sem jogador ativo."
    );
  }

  /*
   * Quando existe um jogador no turno,
   * o assento correspondente é obrigatório.
   */

  if (
    gameState.currentTurnUid !== null &&
    gameState.currentTurnSeat === null
  ) {
    throw new Error(
      "Jogador do turno sem assento definido."
    );
  }

  if (gameState.currentTurnUid !== null) {
    const currentPlayer = gameState.players.find(
      player => player.uid === gameState.currentTurnUid
    );

    if (!currentPlayer) {
      throw new Error(
        "O jogador do turno não pertence à mão."
      );
    }

    if (
      currentPlayer.seat !== gameState.currentTurnSeat
    ) {
      throw new Error(
        "O assento atual não corresponde ao jogador do turno."
      );
    }
  }

  validatePlayerSynchronization(gameState);

  return true;
}


/* =========================================================
   08. SINCRONIZAR ESTADO FINANCEIRO
========================================================= */

function syncFinancialState(gameState) {
  if (
    !gameState ||
    typeof gameState !== "object" ||
    !gameState.betting ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error(
      "Não foi possível sincronizar o estado financeiro."
    );
  }

  const bettingPlayers = gameState.betting.players;

  if (
    !bettingPlayers ||
    typeof bettingPlayers !== "object"
  ) {
    throw new Error(
      "Jogadores do Betting Engine inválidos."
    );
  }

  for (const player of gameState.players) {
    const bettingPlayer = bettingPlayers[player.uid];

    if (!bettingPlayer) {
      throw new Error(
        `Jogador ${player.uid} não encontrado no motor de apostas.`
      );
    }

    player.chips = bettingPlayer.chips;
    player.bet = bettingPlayer.bet;
    player.totalContribution =
      bettingPlayer.totalContribution;

    player.folded = bettingPlayer.folded;
    player.allIn = bettingPlayer.allIn;
    player.sittingOut = bettingPlayer.sittingOut;
    player.acted = bettingPlayer.acted;
    player.canRaise = bettingPlayer.canRaise;
  }

  gameState.pot = gameState.betting.pot;
  gameState.currentBet = gameState.betting.currentBet;

  gameState.bettingComplete =
    gameState.betting.roundComplete;

  return gameState;
}


/* =========================================================
   09. APLICAR ALTERAÇÕES FINANCEIRAS
========================================================= */

function applyFinancialChanges(gameState, callback) {
  if (typeof callback !== "function") {
    throw new Error(
      "A operação financeira precisa ser uma função."
    );
  }

  validateGameState(gameState);

  // Snapshot para permitir restauração em caso de erro.
  const previousState = structuredClone(gameState);

  try {
    callback(gameState.betting);

    syncFinancialState(gameState);

    validateGameState(gameState);

    return gameState;

  } catch (error) {
    // Restaura o estado original.
    for (const key of Object.keys(gameState)) {
      delete gameState[key];
    }

    Object.assign(gameState, previousState);

    throw error;
  }
}


/* =========================================================
   10. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateHandState,
  createGameState,
  validateGameState,
  syncFinancialState,
  applyFinancialChanges
};
