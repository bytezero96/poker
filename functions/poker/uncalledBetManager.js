
/* =========================================================
   ROYAL FLUSH — UNCALLED BET MANAGER
   Gerenciamento de apostas não igualadas
   Texas Hold'em
   Executado exclusivamente no servidor
========================================================= */


/* =========================================================
   01. VALIDAR ESTADO
========================================================= */

function validateUncalledBetState(gameState) {
  if (!gameState || typeof gameState !== "object") {
    throw new Error("Estado do jogo inválido.");
  }

  if (!Array.isArray(gameState.players)) {
    throw new Error("Lista de jogadores inválida.");
  }

  if (!gameState.betting || typeof gameState.betting !== "object") {
    throw new Error("Betting Engine inválido.");
  }

  if (!gameState.betting.players ||
      typeof gameState.betting.players !== "object") {
    throw new Error("Jogadores do Betting Engine inválidos.");
  }

  if (!Number.isSafeInteger(gameState.pot) || gameState.pot < 0) {
    throw new Error("Pote inválido.");
  }

  const uids = new Set();

  for (const player of gameState.players) {
    if (!player || typeof player.uid !== "string" || !player.uid) {
      throw new Error("Jogador inválido.");
    }

    if (uids.has(player.uid)) {
      throw new Error("Existem jogadores com UID duplicado.");
    }

    uids.add(player.uid);

    if (!Number.isSafeInteger(player.chips) || player.chips < 0) {
      throw new Error("Saldo de fichas inválido.");
    }

    if (
      !Number.isSafeInteger(player.totalContribution) ||
      player.totalContribution < 0
    ) {
      throw new Error("Contribuição total inválida.");
    }

    const bettingPlayer = gameState.betting.players[player.uid];

    if (!bettingPlayer) {
      throw new Error("Jogador ausente no Betting Engine.");
    }

    if (
      !Number.isSafeInteger(bettingPlayer.chips) ||
      bettingPlayer.chips < 0 ||
      !Number.isSafeInteger(bettingPlayer.totalContribution) ||
      bettingPlayer.totalContribution < 0
    ) {
      throw new Error("Estado financeiro do Betting Engine inválido.");
    }

    if (
      bettingPlayer.chips !== player.chips ||
      bettingPlayer.totalContribution !== player.totalContribution
    ) {
      throw new Error("Estado financeiro divergente entre os motores.");
    }
  }

  return true;
}


/* =========================================================
   02. IDENTIFICAR CONTRIBUIÇÕES
========================================================= */

function getContributionLevels(players) {
  if (!Array.isArray(players)) {
    throw new Error("Lista de jogadores inválida.");
  }

  return players
    .map(player => player.totalContribution)
    .sort((a, b) => b - a);
}


/* =========================================================
   03. CALCULAR APOSTA NÃO IGUALADA
========================================================= */

function calculateUncalledBet(players) {
  const contributions = getContributionLevels(players);

  if (contributions.length === 0) {
    return {
      amount: 0,
      uid: null
    };
  }

  const highestContribution = contributions[0];
  const secondHighestContribution = contributions[1] ?? 0;

  const amount = highestContribution - secondHighestContribution;

  if (amount <= 0) {
    return {
      amount: 0,
      uid: null
    };
  }

  const highestPlayers = players.filter(
    player => player.totalContribution === highestContribution
  );

  // Se mais de um jogador possui a maior contribuição,
  // essa contribuição não é considerada não igualada.
  if (highestPlayers.length !== 1) {
    return {
      amount: 0,
      uid: null
    };
  }

  return {
    amount,
    uid: highestPlayers[0].uid
  };
}


/* =========================================================
   04. DEVOLVER A APOSTA
========================================================= */

function refundUncalledBet(gameState, refund) {
  if (!refund || refund.amount === 0) {
    return {
      refunded: false,
      amount: 0,
      uid: null
    };
  }

  const player = gameState.players.find(
    item => item.uid === refund.uid
  );

  const bettingPlayer = gameState.betting.players[refund.uid];

  if (!player || !bettingPlayer) {
    throw new Error("Jogador da devolução não encontrado.");
  }

  if (refund.amount > player.totalContribution) {
    throw new Error("Valor da devolução excede a contribuição.");
  }

  if (
    !Number.isSafeInteger(player.chips + refund.amount) ||
    !Number.isSafeInteger(bettingPlayer.chips + refund.amount)
  ) {
    throw new Error("Saldo de fichas excede o limite permitido.");
  }

  if (refund.amount > gameState.pot) {
    throw new Error("Devolução excede o valor disponível no pote.");
  }

  player.chips += refund.amount;
  player.totalContribution -= refund.amount;

  bettingPlayer.chips += refund.amount;
  bettingPlayer.totalContribution -= refund.amount;

  gameState.pot -= refund.amount;
  gameState.betting.pot -= refund.amount;

  return {
    refunded: true,
    amount: refund.amount,
    uid: refund.uid
  };
}


/* =========================================================
   05. PROCESSAR APOSTA NÃO IGUALADA
========================================================= */

function processUncalledBet(gameState) {
  validateUncalledBetState(gameState);

  const refund = calculateUncalledBet(gameState.players);

  if (refund.amount === 0) {
    return {
      refunded: false,
      amount: 0,
      uid: null,
      pot: gameState.pot
    };
  }

  const clonedState = {
    ...gameState,
    players: gameState.players.map(player => ({ ...player })),
    betting: {
      ...gameState.betting,
      players: Object.fromEntries(
        Object.entries(gameState.betting.players).map(
          ([uid, player]) => [uid, { ...player }]
        )
      )
    }
  };

  const result = refundUncalledBet(clonedState, refund);

  validateUncalledBetState(clonedState);

  Object.assign(gameState, clonedState);

  return {
    ...result,
    pot: gameState.pot
  };
}


/* =========================================================
   06. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateUncalledBetState,
  getContributionLevels,
  calculateUncalledBet,
  refundUncalledBet,
  processUncalledBet
};
