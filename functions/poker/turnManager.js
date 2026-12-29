
/* =========================================================
   ROYAL FLUSH — TURN MANAGER
   Controle da ordem de ação dos jogadores
   Integração com Game State e Betting Engine
========================================================= */


/* =========================================================
   01. VALIDAÇÃO DOS JOGADORES
========================================================= */

function validatePlayers(players) {
  if (
    !Array.isArray(players) ||
    players.length < 2 ||
    players.length > 6
  ) {
    throw new Error("Lista de jogadores inválida.");
  }

  const seats = new Set();
  const uids = new Set();

  for (const player of players) {
    if (
      !player ||
      typeof player.uid !== "string" ||
      !player.uid.trim() ||
      !Number.isInteger(player.seat) ||
      player.seat < 0 ||
      player.seat > 5
    ) {
      throw new Error("Jogador ou assento inválido.");
    }

    if (
      seats.has(player.seat) ||
      uids.has(player.uid)
    ) {
      throw new Error("Jogadores ou assentos duplicados.");
    }

    seats.add(player.seat);
    uids.add(player.uid);
  }

  return [...players].sort((a, b) => a.seat - b.seat);
}


/* =========================================================
   02. VERIFICAR QUEM PODE AGIR
========================================================= */

function canPlayerAct(player) {
  return (
    player.folded !== true &&
    player.allIn !== true &&
    player.sittingOut !== true &&
    Number.isSafeInteger(player.chips) &&
    player.chips > 0
  );
}

function getPlayersInHand(players) {
  return players.filter(player =>
    player.folded !== true &&
    player.sittingOut !== true
  );
}


/* =========================================================
   03. PRÓXIMO JOGADOR
========================================================= */

function getNextActor(
  players,
  currentSeat,
  predicate = canPlayerAct
) {
  const ordered = validatePlayers(players);

  if (
    !Number.isInteger(currentSeat) ||
    currentSeat < 0 ||
    currentSeat > 5
  ) {
    throw new Error("Assento atual inválido.");
  }

  for (let step = 1; step <= 6; step++) {
    const nextSeat = (currentSeat + step) % 6;

    const player = ordered.find(
      item => item.seat === nextSeat
    );

    if (player && predicate(player)) {
      return player;
    }
  }

  return null;
}


/* =========================================================
   04. PRIMEIRO JOGADOR DA RODADA
========================================================= */

function getFirstActor(gameState) {
  if (
    !gameState ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error("Estado da partida inválido.");
  }

  const players = validatePlayers(gameState.players);
  const inHand = getPlayersInHand(players);

  if (inHand.length < 2) {
    return null;
  }

  const referenceSeat =
    gameState.street === "preflop"
      ? (
          inHand.length === 2
            ? gameState.dealerSeat
            : gameState.bigBlindSeat
        )
      : gameState.dealerSeat;

  if (!Number.isInteger(referenceSeat)) {
    throw new Error("Posição de referência inválida.");
  }

  return getNextActor(players, referenceSeat);
}


/* =========================================================
   05. ORDEM DE AÇÃO
========================================================= */

function getActionOrder(gameState) {
  const firstActor = getFirstActor(gameState);

  if (!firstActor) {
    return [];
  }

  const players = validatePlayers(gameState.players);
  const order = [];

  let currentSeat = firstActor.seat;

  for (let i = 0; i < 6; i++) {
    const nextPlayer = i === 0
      ? firstActor
      : getNextActor(players, currentSeat);

    if (
      !nextPlayer ||
      order.includes(nextPlayer.uid)
    ) {
      break;
    }

    order.push(nextPlayer.uid);
    currentSeat = nextPlayer.seat;
  }

  return order;
}


/* =========================================================
   06. JOGADORES QUE AINDA PRECISAM AGIR
========================================================= */

function getPendingActors(gameState, currentUid = null) {
  if (
    !gameState ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error("Estado da partida inválido.");
  }

  const players = validatePlayers(gameState.players);
  const currentBet = gameState.currentBet || 0;

  return players.filter(player => {
    if (!canPlayerAct(player)) {
      return false;
    }

    if (player.uid === currentUid) {
      return false;
    }

    const bet = player.bet || 0;

    return (
      player.acted !== true ||
      bet < currentBet
    );
  });
}


/* =========================================================
   07. VERIFICAR CONCLUSÃO DAS APOSTAS
========================================================= */

function isTurnRoundComplete(gameState) {
  if (
    !gameState ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error("Estado da partida inválido.");
  }

  const activePlayers = getPlayersInHand(
    gameState.players
  );

  if (activePlayers.length <= 1) {
    return true;
  }

  const playersWhoCanAct =
    gameState.players.filter(canPlayerAct);

  if (playersWhoCanAct.length === 0) {
    return true;
  }

  if (playersWhoCanAct.length === 1) {
    const player = playersWhoCanAct[0];

    return (
      player.acted === true &&
      (player.bet || 0) === gameState.currentBet
    );
  }

  return playersWhoCanAct.every(player => {
    return (
      player.acted === true &&
      (player.bet || 0) === gameState.currentBet
    );
  });
}


/* =========================================================
   08. AVANÇAR TURNO
========================================================= */

function advanceTurn(gameState) {
  if (
    !gameState ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error("Estado da partida inválido.");
  }

  if (
    gameState.street === "showdown" ||
    gameState.street === "finished"
  ) {
    throw new Error(
      "Não existe turno de apostas nesta etapa."
    );
  }

  const currentPlayer = gameState.players.find(
    player => player.uid === gameState.currentTurnUid
  );

  if (!currentPlayer) {
    throw new Error("Jogador atual não encontrado.");
  }

  const bettingComplete =
    gameState.betting?.roundComplete === true ||
    isTurnRoundComplete(gameState);

  if (bettingComplete) {
    return {
      ...gameState,
      currentTurnUid: null,
      currentTurnSeat: null,
      bettingComplete: true
    };
  }

  const pending = getPendingActors(
    gameState,
    currentPlayer.uid
  );

  if (pending.length === 0) {
    return {
      ...gameState,
      currentTurnUid: null,
      currentTurnSeat: null,
      bettingComplete: true
    };
  }

  const nextPlayer = getNextActor(
    pending,
    currentPlayer.seat
  );

  if (!nextPlayer) {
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
    currentTurnSeat: nextPlayer.seat,
    bettingComplete: false
  };
}


/* =========================================================
   09. ATRIBUIR PRIMEIRO TURNO
========================================================= */

function assignFirstTurn(gameState) {
  const firstActor = getFirstActor(gameState);

  return {
    ...gameState,
    currentTurnUid: firstActor?.uid || null,
    currentTurnSeat: firstActor?.seat ?? null,
    bettingComplete: !firstActor
  };
}


/* =========================================================
   10. SINCRONIZAR TURNO COM BETTING ENGINE
========================================================= */

function syncTurnWithBetting(gameState) {
  if (
    !gameState ||
    !gameState.betting ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error(
      "Estado financeiro ou de jogadores inválido."
    );
  }

  const bettingPlayers = gameState.betting.players;

  for (const player of gameState.players) {
    const financialPlayer = bettingPlayers[player.uid];

    if (!financialPlayer) {
      throw new Error(
        `Jogador não encontrado no Betting Engine: ${player.uid}.`
      );
    }

    player.chips = financialPlayer.chips;
    player.bet = financialPlayer.bet;
    player.folded = financialPlayer.folded;
    player.allIn = financialPlayer.allIn;
    player.sittingOut = financialPlayer.sittingOut;
    player.acted = financialPlayer.acted;
    player.canRaise = financialPlayer.canRaise;
  }

  gameState.currentBet = gameState.betting.currentBet;

  gameState.bettingComplete =
    gameState.betting.roundComplete;

  return gameState;
}


/* =========================================================
   11. EXPORTAÇÕES
========================================================= */

module.exports = {
  validatePlayers,
  canPlayerAct,
  getPlayersInHand,
  getNextActor,
  getFirstActor,
  getActionOrder,
  getPendingActors,
  isTurnRoundComplete,
  advanceTurn,
  assignFirstTurn,
  syncTurnWithBetting
};
