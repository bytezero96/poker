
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
   01. VALIDAR ESTADO DA MÃO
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

  if (
    !["active", "showdown", "finished"].includes(
      handState.status
    )
  ) {
    throw new Error("Status da mão inválido.");
  }

  if (
    ![
      "preflop",
      "flop",
      "turn",
      "river",
      "showdown",
      "finished"
    ].includes(handState.street)
  ) {
    throw new Error("Etapa da mão inválida.");
  }

  const playerIds = new Set();
  const seats = new Set();

  for (const player of handState.players) {
    if (
      !player ||
      typeof player.uid !== "string" ||
      player.uid.trim().length === 0
    ) {
      throw new Error("Jogador com identificador inválido.");
    }

    if (playerIds.has(player.uid)) {
      throw new Error("Jogadores duplicados na mão.");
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
      throw new Error("Existem jogadores no mesmo assento.");
    }

    seats.add(player.seat);

    if (
      !Number.isSafeInteger(player.chips) ||
      player.chips < 0
    ) {
      throw new Error("Saldo de jogador inválido.");
    }

    if (
      !Number.isSafeInteger(player.bet) ||
      player.bet < 0
    ) {
      throw new Error("Aposta do jogador inválida.");
    }

    if (
      !Number.isSafeInteger(player.totalContribution) ||
      player.totalContribution < 0
    ) {
      throw new Error("Contribuição do jogador inválida.");
    }

    if (
      typeof player.folded !== "boolean" ||
      typeof player.allIn !== "boolean" ||
      typeof player.sittingOut !== "boolean" ||
      typeof player.acted !== "boolean"
    ) {
      throw new Error("Estado de jogador inválido.");
    }
  }

  return true;
}


/* =========================================================
   02. CRIAR ESTADO GERAL DO JOGO
========================================================= */

function createGameState(
  handState,
  smallBlind = 100,
  bigBlind = 200
) {
  validateHandState(handState);

  const betting = createBettingState(
    handState.players,
    smallBlind,
    bigBlind
  );

  const gameState = {
    ...handState,

    betting,

    pot: betting.pot,
    currentBet: betting.currentBet,

    currentTurnUid: null,
    currentTurnSeat: null,

    bettingComplete: false
  };

  validateGameState(gameState);

  return gameState;
}


/* =========================================================
   03. VALIDAR ESTADO GERAL
========================================================= */

function validateGameState(gameState) {
  if (
    !gameState ||
    typeof gameState !== "object" ||
    Array.isArray(gameState)
  ) {
    throw new Error("Estado geral do jogo inválido.");
  }

  validateHandState(gameState);

  if (
    !gameState.betting ||
    typeof gameState.betting !== "object" ||
    Array.isArray(gameState.betting)
  ) {
    throw new Error("Motor de apostas ausente.");
  }

  validateState(gameState.betting);

  /*
   * Validar configuração original dos blinds
   * quando eles já foram registrados.
   */

  if (gameState.betting.blindsPosted === true) {
    if (
      !Number.isSafeInteger(
        gameState.betting.smallBlindAmount
      ) ||
      gameState.betting.smallBlindAmount <= 0 ||
      !Number.isSafeInteger(
        gameState.betting.bigBlindAmount
      ) ||
      gameState.betting.bigBlindAmount <=
        gameState.betting.smallBlindAmount
    ) {
      throw new Error(
        "Configuração original dos blinds inválida."
      );
    }

    if (
      gameState.street === "preflop" &&
      gameState.betting.bringIn !==
        gameState.betting.bigBlindAmount
    ) {
      throw new Error(
        "Bring-in não corresponde ao Big Blind nominal."
      );
    }

    if (
      gameState.street !== "preflop" &&
      gameState.betting.bringIn !== 0
    ) {
      throw new Error(
        "Bring-in não foi zerado após o pré-flop."
      );
    }
  }

  /*
   * Validar o pote geral.
   */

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

  /*
   * Validar a aposta atual.
   */

  if (
    !Number.isSafeInteger(gameState.currentBet) ||
    gameState.currentBet < 0 ||
    gameState.currentBet !== gameState.betting.currentBet
  ) {
    throw new Error(
      "A aposta atual diverge do motor de apostas."
    );
  }

  /*
   * Validar conclusão da rodada.
   */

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
   * Validar turno.
   */

  if (
    gameState.currentTurnUid !== null &&
    typeof gameState.currentTurnUid !== "string"
  ) {
    throw new Error("Identificador do turno inválido.");
  }

  if (
    gameState.currentTurnSeat !== null &&
    (
      !Number.isInteger(gameState.currentTurnSeat) ||
      gameState.currentTurnSeat < 0 ||
      gameState.currentTurnSeat > 5
    )
  ) {
    throw new Error("Assento do turno inválido.");
  }

  if (
    gameState.currentTurnUid === null &&
    gameState.currentTurnSeat !== null
  ) {
    throw new Error(
      "Existe um assento de turno sem jogador ativo."
    );
  }

  if (
    gameState.currentTurnUid !== null &&
    gameState.betting.currentTurnUid !== null &&
    gameState.currentTurnUid !==
      gameState.betting.currentTurnUid
  ) {
    throw new Error(
      "O jogador do turno diverge do motor de apostas."
    );
  }

  /*
   * Garantir que os dois estados tenham
   * exatamente os mesmos jogadores.
   */

  const bettingPlayers = gameState.betting.players;

  if (
    Object.keys(bettingPlayers).length !==
    gameState.players.length
  ) {
    throw new Error(
      "A quantidade de jogadores diverge entre os estados."
    );
  }

  const handPlayerIds = new Set(
    gameState.players.map(player => player.uid)
  );

  for (const uid of Object.keys(bettingPlayers)) {
    if (!handPlayerIds.has(uid)) {
      throw new Error(
        `Jogador ${uid} existe apenas no motor de apostas.`
      );
    }
  }

  /*
   * Comparar dados financeiros e estados individuais.
   */

  for (const player of gameState.players) {
    const bettingPlayer = bettingPlayers[player.uid];

    if (!bettingPlayer) {
      throw new Error(
        `Jogador ${player.uid} ausente no motor de apostas.`
      );
    }

    const financialFields = [
      "chips",
      "bet",
      "totalContribution"
    ];

    for (const field of financialFields) {
      if (player[field] !== bettingPlayer[field]) {
        throw new Error(
          `Divergência financeira em ${field} para ${player.uid}.`
        );
      }
    }

    const stateFields = [
      "folded",
      "allIn",
      "sittingOut",
      "acted",
      "canRaise"
    ];

    for (const field of stateFields) {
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
   04. SINCRONIZAR ESTADO FINANCEIRO
========================================================= */

function syncFinancialState(gameState) {
  if (
    !gameState ||
    !gameState.betting ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error(
      "Não foi possível sincronizar o estado financeiro."
    );
  }

  for (const player of gameState.players) {
    const bettingPlayer =
      gameState.betting.players[player.uid];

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
   05. APLICAR ALTERAÇÕES FINANCEIRAS
========================================================= */

function applyFinancialChanges(gameState, callback) {
  if (typeof callback !== "function") {
    throw new Error(
      "A operação financeira precisa ser uma função."
    );
  }

  validateGameState(gameState);

  callback(gameState.betting);

  syncFinancialState(gameState);

  validateGameState(gameState);

  return gameState;
}


/* =========================================================
   06. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateHandState,
  createGameState,
  validateGameState,
  syncFinancialState,
  applyFinancialChanges
};
