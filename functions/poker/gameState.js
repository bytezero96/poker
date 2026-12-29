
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
    !Array.isArray(handState.players) ||
    handState.players.length < 2 ||
    handState.players.length > 6
  ) {
    throw new Error("Estado da mão inválido.");
  }

  if (
    !handState.handId ||
    !Array.isArray(handState.communityCards)
  ) {
    throw new Error("Informações da mão incompletas.");
  }

  const uids = new Set();

  for (const player of handState.players) {
    if (
      !player ||
      typeof player.uid !== "string" ||
      !player.uid.trim()
    ) {
      throw new Error("Jogador inválido no estado da mão.");
    }

    if (uids.has(player.uid)) {
      throw new Error("Jogadores duplicados na mão.");
    }

    uids.add(player.uid);
  }

  return true;
}


/* =========================================================
   02. CRIAR ESTADO FINANCEIRO
========================================================= */

function createGameState(handState, smallBlind = 100, bigBlind = 200) {
  validateHandState(handState);

  const bettingState = createBettingState(
    handState.players,
    smallBlind,
    bigBlind
  );

  const gameState = {
    ...handState,

    betting: bettingState
  };

  validateGameState(gameState);

  return gameState;
}


/* =========================================================
   03. VALIDAR ESTADO COMPLETO
========================================================= */

function validateGameState(gameState) {
  if (
    !gameState ||
    !Array.isArray(gameState.players) ||
    !gameState.betting
  ) {
    throw new Error("Estado completo da partida inválido.");
  }

  validateHandState(gameState);

  validateState(gameState.betting);

  for (const player of gameState.players) {
    const financialPlayer =
      gameState.betting.players[player.uid];

    if (!financialPlayer) {
      throw new Error(
        `Estado financeiro ausente para ${player.uid}.`
      );
    }

    if (
      player.chips !== financialPlayer.chips ||
      player.bet !== financialPlayer.bet ||
      player.totalContribution !== financialPlayer.totalContribution
    ) {
      throw new Error(
        `Divergência financeira no jogador ${player.uid}.`
      );
    }
  }

  return true;
}


/* =========================================================
   04. SINCRONIZAR FINANÇAS
========================================================= */

function syncFinancialState(gameState) {
  if (
    !gameState ||
    !gameState.betting ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error("Não foi possível sincronizar as finanças.");
  }

  for (const player of gameState.players) {
    const financialPlayer =
      gameState.betting.players[player.uid];

    if (!financialPlayer) {
      throw new Error(
        `Jogador financeiro não encontrado: ${player.uid}.`
      );
    }

    player.chips = financialPlayer.chips;
    player.bet = financialPlayer.bet;
    player.totalContribution =
      financialPlayer.totalContribution;

    player.folded = financialPlayer.folded;
    player.allIn = financialPlayer.allIn;
    player.sittingOut = financialPlayer.sittingOut;
    player.acted = financialPlayer.acted;
    player.canRaise = financialPlayer.canRaise;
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
  validateGameState(gameState);

  if (typeof callback !== "function") {
    throw new Error("Operação financeira inválida.");
  }

  const result = callback(gameState.betting);

  syncFinancialState(gameState);

  validateGameState(gameState);

  return {
    gameState,
    result
  };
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
