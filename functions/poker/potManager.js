
/* =========================================================
   ROYAL FLUSH — POT MANAGER
   Controle financeiro dos potes durante uma mão
========================================================= */

function validateAmount(amount, label = "Valor") {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error(`${label} inválido.`);
  }

  return amount;
}

function validatePlayers(players) {
  if (!Array.isArray(players) || players.length < 2) {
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

function calculatePot(players) {
  validatePlayers(players);

  return players.reduce((total, player) => {
    return total +
      (player.bet || 0) +
      (player.totalContribution || 0);
  }, 0);
}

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

function addContribution(players, uid, amount) {
  validatePlayers(players);
  validateAmount(amount);

  if (amount === 0) {
    throw new Error("A contribuição precisa ser maior que zero.");
  }

  const playerExists = players.some(
    player => player.uid === uid
  );

  if (!playerExists) {
    throw new Error("Jogador não encontrado.");
  }

  const updatedPlayers = players.map(player => {
    if (player.uid !== uid) return player;

    if (player.chips < amount) {
      throw new Error("Jogador não possui fichas suficientes.");
    }

    return {
      ...player,
      chips: player.chips - amount,
      bet: (player.bet || 0) + amount
    };
  });

  return {
    players: updatedPlayers,
    pot: calculatePot(updatedPlayers)
  };
}

function verifyPot(gameState) {
  if (!gameState || !Array.isArray(gameState.players)) {
    throw new Error("Estado da partida inválido.");
  }

  const calculatedPot = calculatePot(gameState.players);

  if (
    gameState.pot !== undefined &&
    gameState.pot !== calculatedPot
  ) {
    throw new Error(
      `Divergência no pote: esperado ${calculatedPot}, encontrado ${gameState.pot}.`
    );
  }

  return {
    valid: true,
    pot: calculatedPot
  };
}

module.exports = {
  validateAmount,
  validatePlayers,
  calculatePot,
  collectStreetBets,
  addContribution,
  verifyPot
};
