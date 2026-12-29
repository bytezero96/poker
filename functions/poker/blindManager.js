
/* =========================================================
   ROYAL FLUSH — BLIND MANAGER
   Small Blind e Big Blind
   Texas Hold'em
========================================================= */

function validateBlindValues(smallBlind, bigBlind) {
  if (
    !Number.isSafeInteger(smallBlind) ||
    !Number.isSafeInteger(bigBlind) ||
    smallBlind <= 0 ||
    bigBlind <= smallBlind
  ) {
    throw new Error("Valores dos blinds inválidos.");
  }
}

function postPlayerBlind(player, blindAmount) {
  if (!player || typeof player.uid !== "string") {
    throw new Error("Jogador inválido para pagamento do blind.");
  }

  if (
    !Number.isSafeInteger(player.chips) ||
    player.chips < 0
  ) {
    throw new Error("Saldo inválido.");
  }

  if (
    !Number.isSafeInteger(player.bet || 0) ||
    (player.bet || 0) < 0
  ) {
    throw new Error("Aposta atual inválida.");
  }

  if (player.folded === true || player.sittingOut === true) {
    throw new Error("Jogador não pode pagar o blind.");
  }

  const payment = Math.min(player.chips, blindAmount);

  const remainingChips = player.chips - payment;

  return {
    ...player,

    chips: remainingChips,
    bet: (player.bet || 0) + payment,

    allIn: remainingChips === 0,

    acted: false
  };
}

function postBlinds(players, positions, smallBlind, bigBlind) {
  validateBlindValues(smallBlind, bigBlind);

  if (!Array.isArray(players) || players.length < 2) {
    throw new Error("Jogadores insuficientes para iniciar a mão.");
  }

  if (!positions || !positions.smallBlind || !positions.bigBlind) {
    throw new Error("Posições dos blinds inválidas.");
  }

  const smallBlindPlayer = players.find(
    player => player.uid === positions.smallBlind
  );

  const bigBlindPlayer = players.find(
    player => player.uid === positions.bigBlind
  );

  if (!smallBlindPlayer || !bigBlindPlayer) {
    throw new Error("Não foi possível localizar os jogadores dos blinds.");
  }

  if (smallBlindPlayer.uid === bigBlindPlayer.uid) {
    throw new Error("Small Blind e Big Blind não podem ser o mesmo jogador.");
  }

  let pot = 0;

  const updatedPlayers = players.map(player => {
    let updatedPlayer = { ...player };

    if (player.uid === positions.smallBlind) {
      updatedPlayer = postPlayerBlind(
        updatedPlayer,
        smallBlind
      );

      pot += updatedPlayer.bet - (player.bet || 0);
    }

    if (player.uid === positions.bigBlind) {
      updatedPlayer = postPlayerBlind(
        updatedPlayer,
        bigBlind
      );

      pot += updatedPlayer.bet - (player.bet || 0);
    }

    return updatedPlayer;
  });

  const currentBet = Math.max(
    ...updatedPlayers.map(player => player.bet || 0)
  );

  return {
    players: updatedPlayers,
    pot,
    currentBet
  };
}

module.exports = {
  validateBlindValues,
  postPlayerBlind,
  postBlinds
};
