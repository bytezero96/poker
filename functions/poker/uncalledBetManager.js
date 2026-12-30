
/* =========================================================
   ROYAL FLUSH — UNCALLED BET MANAGER
   Gerenciamento de apostas não igualadas
   Texas Hold'em
   Executado exclusivamente no servidor
========================================================= */


/* =========================================================
   01. VALIDAR ESTADO FINANCEIRO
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

  if (
    !gameState.betting.players ||
    typeof gameState.betting.players !== "object" ||
    Array.isArray(gameState.betting.players)
  ) {
    throw new Error("Jogadores do Betting Engine inválidos.");
  }

  if (!Number.isSafeInteger(gameState.pot) || gameState.pot < 0) {
    throw new Error("Pote inválido.");
  }

  if (
    !Number.isSafeInteger(gameState.betting.pot) ||
    gameState.betting.pot < 0
  ) {
    throw new Error("Pote do Betting Engine inválido.");
  }

  const uids = new Set();
  let contributionTotal = 0;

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

    contributionTotal += player.totalContribution;

    if (!Number.isSafeInteger(contributionTotal)) {
      throw new Error("Total de contribuições excede o limite permitido.");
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

  // Impede jogadores extras no Betting Engine.
  const bettingUids = Object.keys(gameState.betting.players);

  if (
    bettingUids.length !== uids.size ||
    bettingUids.some(uid => !uids.has(uid))
  ) {
    throw new Error("Lista de jogadores divergente entre os motores.");
  }

  // A validação de contribuição individual ocorre antes
  // desta verificação para identificar valores negativos.
  if (contributionTotal !== gameState.pot) {
    throw new Error("Soma das contribuições divergente do pote.");
  }

  if (gameState.betting.pot !== gameState.pot) {
    throw new Error("Pote divergente entre os motores.");
  }

  return true;
}


/* =========================================================
   02. IDENTIFICAR NÍVEIS DE CONTRIBUIÇÃO
========================================================= */

function getContributionLevels(players) {
  if (!Array.isArray(players)) {
    throw new Error("Lista de jogadores inválida.");
  }

  for (const player of players) {
    if (
      !player ||
      !Number.isSafeInteger(player.totalContribution) ||
      player.totalContribution < 0
    ) {
      throw new Error("Contribuição total inválida.");
    }
  }

  return players
    .map(player => player.totalContribution)
    .sort((a, b) => b - a);
}


/* =========================================================
   03. CALCULAR APOSTA NÃO IGUALADA
========================================================= */

function calculateUncalledBet(players) {
  if (!Array.isArray(players)) {
    throw new Error("Lista de jogadores inválida.");
  }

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

  // Uma contribuição máxima empatada não representa
  // uma aposta individual não igualada.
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
   04. VALIDAR DEVOLUÇÃO
========================================================= */

function validateRefund(gameState, refund) {
  if (!gameState || typeof gameState !== "object") {
    throw new Error("Estado do jogo inválido.");
  }

  if (!refund || typeof refund !== "object") {
    throw new Error("Dados da devolução inválidos.");
  }

  if (
    !Number.isSafeInteger(refund.amount) ||
    refund.amount < 0
  ) {
    throw new Error("Valor da devolução inválido.");
  }

  if (refund.amount === 0) {
    return null;
  }

  if (typeof refund.uid !== "string" || !refund.uid) {
    throw new Error("UID da devolução inválido.");
  }

  if (!Array.isArray(gameState.players)) {
    throw new Error("Lista de jogadores inválida.");
  }

  if (
    !gameState.betting ||
    !gameState.betting.players ||
    typeof gameState.betting.players !== "object"
  ) {
    throw new Error("Betting Engine inválido.");
  }

  const player = gameState.players.find(
    item => item && item.uid === refund.uid
  );

  const bettingPlayer = gameState.betting.players[refund.uid];

  if (!player || !bettingPlayer) {
    throw new Error("Jogador da devolução não encontrado.");
  }

  if (
    !Number.isSafeInteger(player.totalContribution) ||
    player.totalContribution < 0
  ) {
    throw new Error("Contribuição total inválida.");
  }

  if (refund.amount > player.totalContribution) {
    throw new Error("Valor da devolução excede a contribuição.");
  }

  if (
    !Number.isSafeInteger(player.chips) ||
    player.chips < 0 ||
    !Number.isSafeInteger(bettingPlayer.chips) ||
    bettingPlayer.chips < 0
  ) {
    throw new Error("Saldo de fichas inválido.");
  }

  if (
    player.chips !== bettingPlayer.chips ||
    player.totalContribution !== bettingPlayer.totalContribution
  ) {
    throw new Error("Estado financeiro divergente entre os motores.");
  }

  if (
    !Number.isSafeInteger(player.chips + refund.amount) ||
    !Number.isSafeInteger(bettingPlayer.chips + refund.amount)
  ) {
    throw new Error("Saldo de fichas excede o limite permitido.");
  }

  if (
    !Number.isSafeInteger(gameState.pot) ||
    gameState.pot < 0 ||
    !Number.isSafeInteger(gameState.betting.pot) ||
    gameState.betting.pot < 0
  ) {
    throw new Error("Pote inválido.");
  }

  if (refund.amount > gameState.pot) {
    throw new Error("Devolução excede o valor disponível no pote.");
  }

  if (refund.amount > gameState.betting.pot) {
    throw new Error("Devolução excede o valor disponível no pote.");
  }

  return {
    player,
    bettingPlayer
  };
}


/* =========================================================
   05. DEVOLVER A APOSTA NÃO IGUALADA
========================================================= */

function refundUncalledBet(gameState, refund) {
  const validated = validateRefund(gameState, refund);

  if (!validated) {
    return {
      refunded: false,
      amount: 0,
      uid: null
    };
  }

  const {
    player,
    bettingPlayer
  } = validated;

  // Todas as validações acontecem antes das alterações.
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
   06. CLONAR ESTADO FINANCEIRO
========================================================= */

function cloneFinancialState(gameState) {
  return {
    ...gameState,

    players: gameState.players.map(
      player => ({ ...player })
    ),

    betting: {
      ...gameState.betting,

      players: Object.fromEntries(
        Object.entries(gameState.betting.players).map(
          ([uid, player]) => [
            uid,
            { ...player }
          ]
        )
      )
    }
  };
}


/* =========================================================
   07. PROCESSAR APOSTA NÃO IGUALADA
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

  // A operação acontece em uma cópia.
  // O estado original só recebe as alterações
  // depois que todas as validações forem aprovadas.
  const clonedState = cloneFinancialState(gameState);

  const result = refundUncalledBet(clonedState, refund);

  // Confirma a integridade financeira após a devolução.
  validateUncalledBetState(clonedState);

  // Commit do estado validado.
  Object.assign(gameState, clonedState);

  return {
    ...result,
    pot: gameState.pot
  };
}


/* =========================================================
   08. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateUncalledBetState,
  getContributionLevels,
  calculateUncalledBet,
  refundUncalledBet,
  processUncalledBet
};
