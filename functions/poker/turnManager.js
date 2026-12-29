
/* =========================================================
   ROYAL FLUSH — TURN MANAGER
   Controle da ordem de ação dos jogadores
   Texas Hold'em
========================================================= */

function validatePlayers(players) {
  if (!Array.isArray(players) || players.length < 2) {
    throw new Error("Lista de jogadores inválida.");
  }

  const seats = new Set();
  const uids = new Set();

  for (const player of players) {
    if (
      !player ||
      typeof player.uid !== "string" ||
      !Number.isInteger(player.seat) ||
      player.seat < 0 ||
      player.seat > 5
    ) {
      throw new Error("Jogador ou assento inválido.");
    }

    if (seats.has(player.seat) || uids.has(player.uid)) {
      throw new Error("Jogadores ou assentos duplicados.");
    }

    seats.add(player.seat);
    uids.add(player.uid);
  }

  return [...players].sort((a, b) => a.seat - b.seat);
}

function canPlayerAct(player) {
  return (
    player.folded !== true &&
    player.allIn !== true &&
    player.sittingOut !== true
  );
}

function getNextActor(players, currentSeat) {
  const ordered = validatePlayers(players);

  if (!Number.isInteger(currentSeat) ||
      currentSeat < 0 ||
      currentSeat > 5) {
    throw new Error("Assento atual inválido.");
  }

  for (let step = 1; step <= 6; step++) {
    const nextSeat = (currentSeat + step) % 6;

    const player = ordered.find(
      item => item.seat === nextSeat
    );

    if (player && canPlayerAct(player)) {
      return player;
    }
  }

  return null;
}

function getFirstActor(gameState) {
  if (!gameState || !Array.isArray(gameState.players)) {
    throw new Error("Estado da partida inválido.");
  }

  const players = validatePlayers(gameState.players);

  const activePlayers = players.filter(
    player => player.folded !== true &&
      player.sittingOut !== true
  );

  if (activePlayers.length < 2) {
    return null;
  }

  let referenceSeat;

  if (gameState.street === "preflop") {
    referenceSeat = activePlayers.length === 2
      ? gameState.dealerSeat
      : gameState.bigBlindSeat;
  } else {
    referenceSeat = gameState.dealerSeat;
  }

  if (!Number.isInteger(referenceSeat)) {
    throw new Error("Posição de referência inválida.");
  }

  return getNextActor(players, referenceSeat);
}

function getActionOrder(gameState) {
  if (!gameState || !Array.isArray(gameState.players)) {
    throw new Error("Estado da partida inválido.");
  }

  const firstActor = getFirstActor(gameState);

  if (!firstActor) {
    return [];
  }

  const order = [];
  let current = firstActor;

  while (current && !order.includes(current.uid)) {
    order.push(current.uid);

    current = getNextActor(
      gameState.players,
      current.seat
    );
  }

  return order;
}

function advanceTurn(gameState) {
  if (!gameState || !Array.isArray(gameState.players)) {
    throw new Error("Estado da partida inválido.");
  }

  if (
    gameState.street === "showdown" ||
    gameState.street === "finished"
  ) {
    throw new Error("Não existe turno de apostas nesta etapa.");
  }

  const currentPlayer = gameState.players.find(
    player => player.uid === gameState.currentTurnUid
  );

  if (!currentPlayer) {
    throw new Error("Jogador atual não encontrado.");
  }

  const nextPlayer = getNextActor(
    gameState.players,
    currentPlayer.seat
  );

  if (!nextPlayer || nextPlayer.uid === currentPlayer.uid) {
    return {
      ...gameState,
      currentTurnUid: null,
      currentTurnSeat: null,
      bettingComplete: true
    };
  }

  return {
    ...gameState,
    currentTurnUid: nextPlayer.uid,
    currentTurnSeat: nextPlayer.seat
  };
}

function assignFirstTurn(gameState) {
  const firstActor = getFirstActor(gameState);

  return {
    ...gameState,
    currentTurnUid: firstActor?.uid || null,
    currentTurnSeat: firstActor?.seat ?? null,
    bettingComplete: !firstActor
  };
}

module.exports = {
  validatePlayers,
  canPlayerAct,
  getNextActor,
  getFirstActor,
  getActionOrder,
  advanceTurn,
  assignFirstTurn
};
