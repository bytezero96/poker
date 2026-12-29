
/* =========================================================
   ROYAL FLUSH — SIDE POTS
   Gerenciamento de potes principal e paralelos
   Texas Hold'em
   Executado exclusivamente no servidor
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

  const entries = Object.entries(contributions);

  if (entries.length < 2 || entries.length > 6) {
    throw new Error(
      "A mesa precisa ter entre 2 e 6 jogadores."
    );
  }

  for (const [uid, amount] of entries) {
    if (
      typeof uid !== "string" ||
      !uid.trim() ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    ) {
      throw new Error(
        "Valor de contribuição inválido."
      );
    }
  }

  return true;
}


/* =========================================================
   02. VALIDAR JOGADORES DESISTENTES
========================================================= */

function validateFoldedPlayers(
  foldedPlayers,
  contributions
) {
  if (!Array.isArray(foldedPlayers)) {
    throw new Error(
      "Lista de jogadores desistentes inválida."
    );
  }

  const knownPlayers = new Set(
    Object.keys(contributions)
  );

  const folded = new Set();

  for (const uid of foldedPlayers) {
    if (
      typeof uid !== "string" ||
      !knownPlayers.has(uid)
    ) {
      throw new Error(
        "Jogador desistente não encontrado."
      );
    }

    if (folded.has(uid)) {
      throw new Error(
        "Jogador desistente duplicado."
      );
    }

    folded.add(uid);
  }

  return folded;
}


/* =========================================================
   03. SOMAR CONTRIBUIÇÕES
========================================================= */

function sumContributions(contributions) {
  let total = 0;

  for (const amount of Object.values(contributions)) {
    total += amount;

    if (!Number.isSafeInteger(total)) {
      throw new Error(
        "Total de contribuições excede o limite seguro."
      );
    }
  }

  return total;
}


/* =========================================================
   04. CALCULAR POTÊS PARALELOS
========================================================= */

function calculateSidePots(
  contributions,
  foldedPlayers = []
) {
  validateContributions(contributions);

  const folded = validateFoldedPlayers(
    foldedPlayers,
    contributions
  );

  const activePlayers = Object.keys(contributions)
    .filter(uid => !folded.has(uid));

  if (activePlayers.length === 0) {
    throw new Error(
      "Não existe jogador elegível para receber os potes."
    );
  }

  const levels = [
    ...new Set(
      Object.values(contributions)
        .filter(amount => amount > 0)
    )
  ].sort((a, b) => a - b);

  const pots = [];
  const refunds = {};

  let previousLevel = 0;

  for (const level of levels) {
    const contributors = Object.entries(contributions)
      .filter(([, amount]) => amount >= level)
      .map(([uid]) => uid);

    const contributionPerPlayer =
      level - previousLevel;

    const amount =
      contributionPerPlayer * contributors.length;

    if (
      !Number.isSafeInteger(amount) ||
      amount < 0
    ) {
      throw new Error(
        "Valor de pote inválido."
      );
    }

    if (amount > 0) {
      /*
       * Uma única pessoa contribuiu para este
       * nível: a contribuição não foi coberta
       * por nenhum adversário.
       *
       * Portanto, o valor retorna ao jogador.
       */

      if (contributors.length === 1) {
        const uid = contributors[0];

        refunds[uid] =
          (refunds[uid] || 0) +
          contributionPerPlayer;

        if (!Number.isSafeInteger(refunds[uid])) {
          throw new Error(
            "Valor de devolução excede o limite seguro."
          );
        }
      } else {
        const eligiblePlayers = contributors.filter(
          uid => !folded.has(uid)
        );

        if (eligiblePlayers.length > 0) {
          pots.push({
            id: pots.length,
            amount,
            eligiblePlayers,
            contributors,
            level
          });
        } else {
          /*
           * Todos os jogadores que contribuíram
           * para este nível desistiram.
           *
           * O valor continua pertencendo ao pote
           * anterior, disputado pelos jogadores
           * que ainda permanecem na mão.
           */

          const lastPot = pots[pots.length - 1];

          if (!lastPot) {
            throw new Error(
              "Não existe pote elegível para receber esta contribuição."
            );
          }

          lastPot.amount += amount;

          if (!Number.isSafeInteger(lastPot.amount)) {
            throw new Error(
              "Valor do pote excede o limite seguro."
            );
          }

          lastPot.contributors.push(
            ...contributors
          );
        }
      }
    }

    previousLevel = level;
  }

  const totalContributed =
    sumContributions(contributions);

  const totalPots = pots.reduce(
    (total, pot) => total + pot.amount,
    0
  );

  const totalRefunds = sumContributions(refunds);

  if (
    !Number.isSafeInteger(totalPots) ||
    totalPots + totalRefunds !== totalContributed
  ) {
    throw new Error(
      "Os potes e as devoluções não correspondem às contribuições."
    );
  }

  /*
   * Mantemos o retorno como array para preservar
   * a compatibilidade com o showdown existente.
   *
   * Os metadados ficam disponíveis como propriedades
   * não enumeráveis do array.
   */

  Object.defineProperties(pots, {
    refunds: {
      value: refunds,
      enumerable: false,
      writable: false
    },

    totalContributed: {
      value: totalContributed,
      enumerable: false,
      writable: false
    },

    totalRefunds: {
      value: totalRefunds,
      enumerable: false,
      writable: false
    }
  });

  return pots;
}


/* =========================================================
   05. VALIDAR UM POTE
========================================================= */

function validatePot(pot) {
  if (
    !pot ||
    typeof pot !== "object" ||
    !Number.isSafeInteger(pot.amount) ||
    pot.amount <= 0 ||
    !Array.isArray(pot.eligiblePlayers) ||
    pot.eligiblePlayers.length === 0
  ) {
    throw new Error("Pote inválido.");
  }

  if (
    new Set(pot.eligiblePlayers).size !==
    pot.eligiblePlayers.length
  ) {
    throw new Error(
      "Existem jogadores elegíveis duplicados."
    );
  }

  return true;
}


/* =========================================================
   06. DISTRIBUIR UM POTE
========================================================= */

function distributePot(
  pot,
  winners,
  seatOrder = []
) {
  validatePot(pot);

  if (
    !Array.isArray(winners) ||
    winners.length === 0
  ) {
    throw new Error(
      "Nenhum vencedor informado."
    );
  }

  if (!Array.isArray(seatOrder)) {
    throw new Error(
      "Ordem dos assentos inválida."
    );
  }

  if (
    new Set(seatOrder).size !== seatOrder.length
  ) {
    throw new Error(
      "Existem jogadores duplicados na ordem dos assentos."
    );
  }

  const uniqueWinners = [...new Set(winners)];

  for (const uid of uniqueWinners) {
    if (
      typeof uid !== "string" ||
      !pot.eligiblePlayers.includes(uid)
    ) {
      throw new Error(
        "Jogador não pode receber este pote."
      );
    }
  }

  /*
   * Ordenar vencedores pela posição na mesa.
   * A ordem determina quem recebe as fichas
   * indivisíveis em caso de empate.
   */

  const orderedWinners = uniqueWinners.sort(
    (a, b) => {
      const indexA = seatOrder.indexOf(a);
      const indexB = seatOrder.indexOf(b);

      if (indexA === -1 && indexB === -1) {
        return a.localeCompare(b);
      }

      if (indexA === -1) return 1;
      if (indexB === -1) return -1;

      return indexA - indexB;
    }
  );

  const share = Math.floor(
    pot.amount / orderedWinners.length
  );

  const remainder =
    pot.amount % orderedWinners.length;

  const payouts = {};

  orderedWinners.forEach((uid, index) => {
    payouts[uid] =
      share + (index < remainder ? 1 : 0);
  });

  const totalPaid = Object.values(payouts).reduce(
    (total, amount) => total + amount,
    0
  );

  if (totalPaid !== pot.amount) {
    throw new Error(
      "A distribuição não corresponde ao valor do pote."
    );
  }

  return {
    potId: pot.id,
    amount: pot.amount,
    winners: orderedWinners,
    payouts
  };
}


/* =========================================================
   07. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateContributions,
  validateFoldedPlayers,
  validatePot,
  sumContributions,

  calculateSidePots,
  distributePot
};
