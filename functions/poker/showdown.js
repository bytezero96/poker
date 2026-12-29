
/* =========================================================
   ROYAL FLUSH — SHOWDOWN
   Avaliação das mãos e identificação dos vencedores
   Texas Hold'em
========================================================= */

const {
  evaluateBestHand,
  compareScores
} = require("./handEvaluator");

function validateShowdownPlayers(players) {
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
      throw new Error("Jogador inválido no showdown.");
    }

    if (uids.has(player.uid)) {
      throw new Error("Jogadores duplicados no showdown.");
    }

    uids.add(player.uid);
  }
}

function evaluatePlayerHand(player, communityCards) {
  if (!Array.isArray(player.holeCards) ||
      player.holeCards.length !== 2) {
    throw new Error(
      `Cartas particulares inválidas para ${player.uid}.`
    );
  }

  const cards = [
    ...player.holeCards,
    ...communityCards
  ];

  const hand = evaluateBestHand(cards);

  return {
    uid: player.uid,
    name: player.name || "Jogador",
    seat: player.seat,
    handName: hand.name,
    category: hand.category,
    score: hand.score,
    bestCards: hand.cards
  };
}

function evaluateShowdown(players, communityCards) {
  validateShowdownPlayers(players);

  if (
    !Array.isArray(communityCards) ||
    communityCards.length !== 5
  ) {
    throw new Error(
      "O showdown exige cinco cartas comunitárias."
    );
  }

  const contenders = players.filter(
    player => player.folded !== true
  );

  if (contenders.length === 0) {
    throw new Error("Nenhum jogador pode disputar o pote.");
  }

  const evaluatedPlayers = contenders.map(player =>
    evaluatePlayerHand(player, communityCards)
  );

  evaluatedPlayers.sort((a, b) => {
    return compareScores(b.score, a.score);
  });

  const bestScore = evaluatedPlayers[0].score;

  const winners = evaluatedPlayers.filter(player => {
    return compareScores(player.score, bestScore) === 0;
  });

  return {
    winners: winners.map(player => player.uid),

    winningHand: {
      name: winners[0].handName,
      category: winners[0].category,
      cards: winners[0].bestCards
    },

    evaluatedPlayers
  };
}

module.exports = {
  validateShowdownPlayers,
  evaluatePlayerHand,
  evaluateShowdown
};
