
/* =========================================================
   ROYAL FLUSH — STATE SERIALIZER
   Separação de dados públicos e privados
   Proteção das cartas dos jogadores
========================================================= */

function validateGameState(gameState) {
  if (
    !gameState ||
    typeof gameState !== "object" ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error("Estado da partida inválido.");
  }

  return true;
}

function validatePlayerUid(uid) {
  if (
    typeof uid !== "string" ||
    !uid.trim()
  ) {
    throw new Error("Identificador do jogador inválido.");
  }

  return uid.trim();
}

function serializePublicPlayer(player) {
  return {
    uid: player.uid,
    name: player.name || "Jogador",
    seat: player.seat,

    chips: player.chips,
    bet: player.bet || 0,
    totalContribution: player.totalContribution || 0,

    folded: player.folded === true,
    allIn: player.allIn === true,
    sittingOut: player.sittingOut === true
  };
}

function serializePlayerView(gameState, viewerUid) {
  validateGameState(gameState);

  const uid = validatePlayerUid(viewerUid);

  const viewer = gameState.players.find(
    player => player.uid === uid
  );

  if (!viewer) {
    throw new Error("Jogador não pertence a esta partida.");
  }

  return {
    handId: gameState.handId,
    status: gameState.status,
    street: gameState.street,

    dealer: gameState.dealer,
    dealerSeat: gameState.dealerSeat,

    smallBlind: gameState.smallBlind,
    smallBlindSeat: gameState.smallBlindSeat,

    bigBlind: gameState.bigBlind,
    bigBlindSeat: gameState.bigBlindSeat,

    currentTurnUid: gameState.currentTurnUid || null,

    pot: gameState.pot || 0,
    currentBet: gameState.currentBet || 0,

    communityCards: [
      ...(gameState.communityCards || [])
    ],

    players: gameState.players.map(
      serializePublicPlayer
    ),

    myCards: viewer.holeCards
      ? [...viewer.holeCards]
      : [],

    bettingComplete: gameState.bettingComplete === true
  };
}

function serializeSpectatorView(gameState) {
  validateGameState(gameState);

  return {
    handId: gameState.handId,
    status: gameState.status,
    street: gameState.street,

    dealer: gameState.dealer,
    dealerSeat: gameState.dealerSeat,

    smallBlind: gameState.smallBlind,
    bigBlind: gameState.bigBlind,

    pot: gameState.pot || 0,
    currentBet: gameState.currentBet || 0,

    communityCards: [
      ...(gameState.communityCards || [])
    ],

    players: gameState.players.map(
      serializePublicPlayer
    )
  };
}

module.exports = {
  validateGameState,
  validatePlayerUid,
  serializePublicPlayer,
  serializePlayerView,
  serializeSpectatorView
};
