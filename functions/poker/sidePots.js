
/* =========================================================
   ROYAL FLUSH — SIDE POTS
   Gerenciamento de potes paralelos
   Texas Hold'em
========================================================= */


/* =========================================================
   01. VALIDAR CONTRIBUIÇÕES
========================================================= */

function validateContributions(contributions) {
  if (
    !contributions ||
    typeof contributions !== "object" ||
    Array.isArray(contributions)
  ) {
    throw new Error("Contribuições inválidas.");
  }

  for (const [uid, amount] of Object.entries(contributions)) {
    if (
      !uid ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    ) {
      throw new Error("Valor de contribuição inválido.");
    }
  }
}


/* =========================================================
   02. CALCULAR POTÊS PARALELOS
========================================================= */

function calculateSidePots(contributions, foldedPlayers = []) {
  validateContributions(contributions);

  if (!Array.isArray(foldedPlayers)) {
    throw new Error("Lista de jogadores desistentes inválida.");
  }

  const folded = new Set(foldedPlayers);

  const levels = [
    ...new Set(
      Object.values(contributions).filter(amount => amount > 0)
    )
  ].sort((a, b) => a - b);

  const pots = [];

  let previousLevel = 0;

  for (const level of levels) {
    const contributors = Object.entries(contributions)
      .filter(([, amount]) => amount >= level);

    const contributionPerPlayer = level - previousLevel;

    const amount = contributionPerPlayer * contributors.length;

    const eligiblePlayers = contributors
      .map(([uid]) => uid)
      .filter(uid => !folded.has(uid));

    if (amount > 0) {
      const lastPot = pots[pots.length - 1];

      // Se ninguém puder disputar este nível,
      // o valor é incorporado ao último pote elegível.
      if (eligiblePlayers.length === 0) {
        if (!lastPot) {
          throw new Error(
            "Não existe jogador elegível para receber as contribuições."
          );
        }

        lastPot.amount += amount;
        lastPot.contributors.push(
          ...contributors.map(([uid]) => uid)
        );
      } else {
        pots.push({
          id: pots.length,
          amount,
          eligiblePlayers,
          contributors: contributors.map(([uid]) => uid),
          level
        });
      }
    }

    previousLevel = level;
  }

  return pots;
}


/* =========================================================
   03. DISTRIBUIR UM POTE
========================================================= */

function distributePot(pot, winners, seatOrder = []) {
  if (
    !pot ||
    !Number.isSafeInteger(pot.amount) ||
    pot.amount < 0
  ) {
    throw new Error("Pote inválido.");
  }

  if (!Array.isArray(winners) || winners.length === 0) {
    throw new Error("Nenhum vencedor informado.");
  }

  const uniqueWinners = [...new Set(winners)];

  for (const uid of uniqueWinners) {
    if (!pot.eligiblePlayers.includes(uid)) {
      throw new Error("Jogador não pode receber este pote.");
    }
  }

  // A ordem dos assentos será utilizada para
  // distribuir fichas indivisíveis posteriormente.
  const orderedWinners = uniqueWinners.sort((a, b) => {
    const indexA = seatOrder.indexOf(a);
    const indexB = seatOrder.indexOf(b);

    if (indexA === -1 && indexB === -1) {
      return a.localeCompare(b);
    }

    if (indexA === -1) return 1;
    if (indexB === -1) return -1;

    return indexA - indexB;
  });

  const share = Math.floor(
    pot.amount / orderedWinners.length
  );

  const remainder = pot.amount % orderedWinners.length;

  const payouts = {};

  orderedWinners.forEach((uid, index) => {
    payouts[uid] = share + (index < remainder ? 1 : 0);
  });

  return {
    potId: pot.id,
    amount: pot.amount,
    winners: orderedWinners,
    payouts
  };
}


/* =========================================================
   04. EXPORTAÇÕES
========================================================= */

module.exports = {
  calculateSidePots,
  distributePot
};
