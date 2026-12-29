
/* =========================================================
   ROYAL FLUSH — POT MANAGER
   Controle e conferência dos potes
   Integração com Betting Engine
========================================================= */


/* =========================================================
   01. VALIDAÇÕES
========================================================= */

function validateAmount(amount, label = "Valor") {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0
  ) {
    throw new Error(`${label} inválido.`);
  }

  return amount;
}

function validatePlayers(players) {
  if (
    !Array.isArray(players) ||
    players.length < 2
  ) {
    throw new Error("Lista de jogadores inválida.");
  }

  const uids = new Set();

  for (const player of players) {
    if (
      !player ||
      typeof player.uid !== "string" ||
      !player.uid.trim()
    ) {
      throw new Error("Jogador inválido.");
    }

    if (uids.has(player.uid)) {
      throw new Error("Jogadores duplicados.");
    }

    uids.add(player.uid);

    validateAmount(player.chips, "Saldo");
    validateAmount(player.bet || 0, "Aposta");

    validateAmount(
      player.totalContribution || 0,
      "Contribuição acumulada"
    );
  }

  return true;
}

function validateBettingState(betting) {
  if (
    !betting ||
    typeof betting !== "object" ||
    !betting.players ||
    typeof betting.players !== "object" ||
    Array.isArray(betting.players)
  ) {
    throw new Error("Estado financeiro inválido.");
  }

  validateAmount(betting.pot, "Pote");
  validateAmount(betting.currentBet, "Aposta atual");

  for (const [uid, player] of Object.entries(betting.players)) {
    if (
      !player ||
      typeof uid !== "string" ||
      !uid.trim()
    ) {
      throw new Error("Jogador financeiro inválido.");
    }

    validateAmount(player.chips, "Saldo");
    validateAmount(player.bet, "Aposta");

    validateAmount(
      player.totalContribution,
      "Contribuição acumulada"
    );
  }

  return true;
}


/* =========================================================
   02. CALCULAR POTE DOS JOGADORES
========================================================= */

function calculatePot(players) {
  validatePlayers(players);

  const pot = players.reduce((total, player) => {
    return total +
      (player.bet || 0) +
      (player.totalContribution || 0);
  }, 0);

  return validateAmount(pot, "Pote calculado");
}


/* =========================================================
   03. CALCULAR POTE DO BETTING ENGINE
========================================================= */

function calculateBettingPot(betting) {
  validateBettingState(betting);

  const pot = Object.values(betting.players).reduce(
    (total, player) => {
      return total +
        player.bet +
        player.totalContribution;
    },
    0
  );

  return validateAmount(pot, "Pote financeiro calculado");
}


/* =========================================================
   04. RECOLHER APOSTAS DA RODADA
========================================================= */

// Função auxiliar para listas isoladas de jogadores.
// No fluxo integrado, use roundManager.js para consolidar
// as apostas no estado financeiro oficial.

function collectStreetBets(players) {
  validatePlayers(players);

  const updatedPlayers = players.map(player => ({
    ...player,

    totalContribution:
      (player.totalContribution || 0) +
      (player.bet || 0),

    bet: 0
  }));

  return {
    players: updatedPlayers,
    pot: calculatePot(updatedPlayers)
  };
}


/* =========================================================
   05. CONFERIR POTE DOS JOGADORES
========================================================= */

function verifyPlayerPot(gameState) {
  if (
    !gameState ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error("Estado da partida inválido.");
  }

  const calculatedPot = calculatePot(gameState.players);

  if (
    gameState.pot !== undefined &&
    gameState.pot !== calculatedPot
  ) {
    throw new Error(
      `Divergência no pote: calculado ${calculatedPot}, registrado ${gameState.pot}.`
    );
  }

  return calculatedPot;
}


/* =========================================================
   06. CONFERIR ESTADO FINANCEIRO COMPLETO
========================================================= */

function verifyPot(gameState) {
  if (
    !gameState ||
    !Array.isArray(gameState.players) ||
    !gameState.betting
  ) {
    throw new Error("Estado completo da partida inválido.");
  }

  const playerPot = verifyPlayerPot(gameState);

  const bettingPot = calculateBettingPot(
    gameState.betting
  );

  if (playerPot !== bettingPot) {
    throw new Error(
      `Divergência entre jogadores e Betting Engine: ${playerPot} / ${bettingPot}.`
    );
  }

  if (gameState.betting.pot !== bettingPot) {
    throw new Error(
      `Divergência no pote do Betting Engine: calculado ${bettingPot}, registrado ${gameState.betting.pot}.`
    );
  }

  return {
    valid: true,
    pot: bettingPot,
    playerPot,
    bettingPot
  };
}


/* =========================================================
   07. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateAmount,
  validatePlayers,
  validateBettingState,

  calculatePot,
  calculateBettingPot,

  collectStreetBets,

  verifyPlayerPot,
  verifyPot
};
