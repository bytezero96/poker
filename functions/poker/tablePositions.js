
/* =========================================================
   ROYAL FLUSH — TABLE POSITIONS
   Dealer, Small Blind, Big Blind e ordem de ação
   Texas Hold'em — 2 a 6 jogadores
========================================================= */


/* =========================================================
   01. VALIDAR JOGADORES
========================================================= */

function validatePlayers(players) {
  if (!Array.isArray(players) || players.length < 2 || players.length > 6) {
    throw new Error("A mesa precisa ter entre 2 e 6 jogadores.");
  }

  const seats = new Set();
  const uids = new Set();

  for (const player of players) {
    if (
      !player ||
      typeof player.uid !== "string" ||
      !player.uid ||
      !Number.isInteger(player.seat) ||
      player.seat < 0 ||
      player.seat > 5
    ) {
      throw new Error("Posição de jogador inválida.");
    }

    if (seats.has(player.seat) || uids.has(player.uid)) {
      throw new Error("Existem jogadores ou assentos duplicados.");
    }

    seats.add(player.seat);
    uids.add(player.uid);
  }

  return [...players].sort((a, b) => a.seat - b.seat);
}


/* =========================================================
   02. ENCONTRAR PRÓXIMO JOGADOR
========================================================= */

function getNextPlayer(players, currentSeat, predicate = () => true) {
  const ordered = validatePlayers(players);

  for (let step = 1; step <= 6; step++) {
    const seat = (currentSeat + step) % 6;

    const player = ordered.find(item => item.seat === seat);

    if (player && predicate(player)) {
      return player;
    }
  }

  return null;
}


/* =========================================================
   03. IDENTIFICAR JOGADORES ATIVOS
========================================================= */

function getEligiblePlayers(players) {
  return validatePlayers(players).filter(player => {
    return player.folded !== true &&
      player.sittingOut !== true;
  });
}


/* =========================================================
   04. CALCULAR POSIÇÕES DA RODADA
========================================================= */

function calculatePositions(players, dealerSeat = null) {
  const ordered = validatePlayers(players);

  const eligible = getEligiblePlayers(ordered);

  if (eligible.length < 2) {
    throw new Error("Não existem jogadores suficientes para iniciar.");
  }

  let dealer;

  if (dealerSeat === null || dealerSeat === undefined) {
    dealer = eligible[0];
  } else {
    dealer = getNextPlayer(
      eligible,
      dealerSeat,
      () => true
    );

    if (!dealer) {
      throw new Error("Não foi possível determinar o dealer.");
    }
  }

  const smallBlind = eligible.length === 2
    ? dealer
    : getNextPlayer(eligible, dealer.seat);

  const bigBlind = getNextPlayer(
    eligible,
    smallBlind.seat
  );

  return {
    dealer: dealer.uid,
    dealerSeat: dealer.seat,

    smallBlind: smallBlind.uid,
    smallBlindSeat: smallBlind.seat,

    bigBlind: bigBlind.uid,
    bigBlindSeat: bigBlind.seat
  };
}


/* =========================================================
   05. ORDEM DE AÇÃO PRÉ-FLOP
========================================================= */

function getPreflopActionOrder(players, positions) {
  const ordered = validatePlayers(players);

  const eligible = getEligiblePlayers(ordered);

  if (eligible.length < 2) {
    throw new Error("Jogadores insuficientes.");
  }

  const firstPlayer = eligible.length === 2
    ? eligible.find(player => player.uid === positions.dealer)
    : getNextPlayer(eligible, positions.bigBlindSeat);

  if (!firstPlayer) {
    throw new Error("Não foi possível determinar a primeira ação.");
  }

  const result = [];
  let current = firstPlayer;

  for (let i = 0; i < eligible.length; i++) {
    result.push(current.uid);

    current = getNextPlayer(
      eligible,
      current.seat
    );
  }

  return result;
}


/* =========================================================
   06. ORDEM DE AÇÃO PÓS-FLOP
========================================================= */

function getPostflopActionOrder(players, positions) {
  const ordered = validatePlayers(players);

  const eligible = getEligiblePlayers(ordered);

  if (eligible.length < 2) {
    throw new Error("Jogadores insuficientes.");
  }

  const firstPlayer = getNextPlayer(
    eligible,
    positions.dealerSeat
  );

  if (!firstPlayer) {
    throw new Error("Não foi possível determinar a primeira ação.");
  }

  const result = [];
  let current = firstPlayer;

  for (let i = 0; i < eligible.length; i++) {
    result.push(current.uid);

    current = getNextPlayer(
      eligible,
      current.seat
    );
  }

  return result;
}


/* =========================================================
   07. EXPORTAÇÕES
========================================================= */

module.exports = {
  validatePlayers,
  getNextPlayer,
  getEligiblePlayers,
  calculatePositions,
  getPreflopActionOrder,
  getPostflopActionOrder
};
