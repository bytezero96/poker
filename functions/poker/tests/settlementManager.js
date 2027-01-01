
/* =========================================================
   ROYAL FLUSH — SETTLEMENT MANAGER
   Gerenciamento da liquidação financeira da mão
   Texas Hold'em
   Integrado ao Showdown Manager
   Executado exclusivamente no servidor
========================================================= */

const {
  validateGameState,
  applyFinancialChanges
} = require("./gameState");

const {
  calculateUncalledBet
} = require("./uncalledBetManager");


/* =========================================================
   01. VALIDAR RESULTADO DO SHOWDOWN
========================================================= */

function validateSettlementResult(result) {
  if (
    !result ||
    typeof result !== "object" ||
    Array.isArray(result)
  ) {
    throw new Error("Resultado do showdown inválido.");
  }

  if (
    result.type !== "showdown" &&
    result.type !== "uncontested"
  ) {
    throw new Error("Tipo de resultado inválido.");
  }

  if (result.payoutPending !== true) {
    throw new Error(
      "O pagamento não está pendente."
    );
  }

  if (
    !Number.isSafeInteger(result.totalPot) ||
    result.totalPot < 0
  ) {
    throw new Error("Valor total do pote inválido.");
  }

  if (
    !result.uncalledBet ||
    typeof result.uncalledBet !== "object"
  ) {
    throw new Error(
      "Dados da aposta não igualada inválidos."
    );
  }

  if (
    typeof result.uncalledBet.refunded !== "boolean" ||
    !Number.isSafeInteger(result.uncalledBet.amount) ||
    result.uncalledBet.amount < 0
  ) {
    throw new Error(
      "Dados da devolução inválidos."
    );
  }

  if (
    result.uncalledBet.amount === 0 &&
    (
      result.uncalledBet.refunded !== false ||
      result.uncalledBet.uid !== null
    )
  ) {
    throw new Error(
      "Estado da devolução inconsistente."
    );
  }

  if (
    result.uncalledBet.amount > 0 &&
    (
      result.uncalledBet.refunded !== true ||
      typeof result.uncalledBet.uid !== "string" ||
      !result.uncalledBet.uid.trim()
    )
  ) {
    throw new Error(
      "Identificação da devolução inválida."
    );
  }

  if (
    !Array.isArray(result.winners) ||
    result.winners.length === 0
  ) {
    throw new Error(
      "Lista de vencedores inválida."
    );
  }

  if (
    !result.payouts ||
    typeof result.payouts !== "object" ||
    Array.isArray(result.payouts)
  ) {
    throw new Error(
      "Distribuição de pagamentos inválida."
    );
  }

  if (!Array.isArray(result.pots)) {
    throw new Error("Lista de potes inválida.");
  }

  const winnerIds = new Set();

  for (const uid of result.winners) {
    if (
      typeof uid !== "string" ||
      !uid.trim() ||
      winnerIds.has(uid)
    ) {
      throw new Error(
        "Existe um vencedor inválido ou duplicado."
      );
    }

    winnerIds.add(uid);
  }

  return true;
}


/* =========================================================
   02. VALIDAR DISTRIBUIÇÃO FINANCEIRA
========================================================= */

function validatePayoutDistribution(
  gameState,
  result
) {
  const playerIds = new Set(
    gameState.players.map(player => player.uid)
  );

  const payoutIds = Object.keys(result.payouts);

  if (payoutIds.length !== playerIds.size) {
    throw new Error(
      "Quantidade de pagamentos inconsistente."
    );
  }

  let distributedTotal = 0;

  for (const uid of payoutIds) {
    if (!playerIds.has(uid)) {
      throw new Error(
        `Pagamento destinado a jogador inexistente: ${uid}.`
      );
    }

    const amount = result.payouts[uid];

    if (
      !Number.isSafeInteger(amount) ||
      amount < 0
    ) {
      throw new Error(
        `Valor de pagamento inválido para ${uid}.`
      );
    }

    distributedTotal += amount;

    if (!Number.isSafeInteger(distributedTotal)) {
      throw new Error(
        "Total distribuído excede o limite seguro."
      );
    }
  }

  if (distributedTotal !== result.totalPot) {
    throw new Error(
      "Total dos pagamentos diverge do pote."
    );
  }

  for (const uid of result.winners) {
    if (
      !Object.prototype.hasOwnProperty.call(
        result.payouts,
        uid
      )
    ) {
      throw new Error(
        `Pagamento ausente para o vencedor ${uid}.`
      );
    }

    if (result.payouts[uid] <= 0) {
      throw new Error(
        `Pagamento inválido para o vencedor ${uid}.`
      );
    }
  }

  return true;
}


/* =========================================================
   03. VALIDAR DEVOLUÇÃO DA APOSTA NÃO IGUALADA
========================================================= */

function validateUncalledBetResult(
  gameState,
  result
) {
  const expectedRefund = calculateUncalledBet(
    gameState.players
  );

  const actualRefund = result.uncalledBet;

  if (
    expectedRefund.amount !== actualRefund.amount ||
    expectedRefund.uid !== actualRefund.uid
  ) {
    throw new Error(
      "A devolução não corresponde às contribuições da mão."
    );
  }

  if (
    gameState.pot !==
    result.totalPot + actualRefund.amount
  ) {
    throw new Error(
      "Pote original incompatível com a liquidação."
    );
  }

  if (
    actualRefund.amount > 0 &&
    !gameState.players.some(
      player => player.uid === actualRefund.uid
    )
  ) {
    throw new Error(
      "Jogador da devolução não pertence à mão."
    );
  }

  return true;
}


/* =========================================================
   04. VALIDAR SALDOS ANTES DO PAGAMENTO
========================================================= */

function validatePlayerBalances(
  gameState,
  result
) {
  for (const player of gameState.players) {
    const payout = result.payouts[player.uid];

    if (!Number.isSafeInteger(payout)) {
      throw new Error(
        `Pagamento inválido para ${player.uid}.`
      );
    }

    const refund =
      result.uncalledBet.uid === player.uid
        ? result.uncalledBet.amount
        : 0;

    const newBalance =
      player.chips + refund + payout;

    if (
      !Number.isSafeInteger(newBalance) ||
      newBalance < 0
    ) {
      throw new Error(
        `Saldo final inválido para ${player.uid}.`
      );
    }
  }

  return true;
}


/* =========================================================
   05. APLICAR DEVOLUÇÃO E PAGAMENTOS
========================================================= */

function applySettlement(gameState, result) {
  return applyFinancialChanges(
    gameState,
    betting => {
      const bettingPlayers = betting.players;

      // Primeiro devolve a aposta não igualada.
      if (result.uncalledBet.amount > 0) {
        const uid = result.uncalledBet.uid;
        const player = bettingPlayers[uid];

        if (!player) {
          throw new Error(
            "Jogador da devolução não encontrado."
          );
        }

        player.chips += result.uncalledBet.amount;

        player.totalContribution -=
          result.uncalledBet.amount;
      }

      // Depois distribui os pagamentos.
      for (const [uid, amount] of Object.entries(
        result.payouts
      )) {
        const player = bettingPlayers[uid];

        if (!player) {
          throw new Error(
            `Jogador do pagamento não encontrado: ${uid}.`
          );
        }

        player.chips += amount;
      }

      // Encerra as contribuições financeiras da mão.
      for (const player of Object.values(
        bettingPlayers
      )) {
        player.bet = 0;
        player.totalContribution = 0;
      }

      // O pote fica zerado após a distribuição.
      betting.pot = 0;
      betting.currentBet = 0;
    }
  );
}


/* =========================================================
   06. VALIDAR INTEGRIDADE APÓS A LIQUIDAÇÃO
========================================================= */

function validateSettlementIntegrity(
  gameState,
  previousTotalChips
) {
  validateGameState(gameState);

  if (gameState.pot !== 0) {
    throw new Error(
      "O pote não foi zerado após a liquidação."
    );
  }

  let currentTotalChips = 0;

  for (const player of gameState.players) {
    if (
      player.bet !== 0 ||
      player.totalContribution !== 0
    ) {
      throw new Error(
        `Contribuição residual encontrada para ${player.uid}.`
      );
    }

    currentTotalChips += player.chips;

    if (!Number.isSafeInteger(currentTotalChips)) {
      throw new Error(
        "Total de fichas excede o limite seguro."
      );
    }
  }

  if (currentTotalChips !== previousTotalChips) {
    throw new Error(
      "A liquidação alterou indevidamente o total de fichas."
    );
  }

  return true;
}


/* =========================================================
   07. CALCULAR TOTAL DE FICHAS
========================================================= */

function calculateTotalChips(gameState) {
  if (
    !gameState ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error(
      "Estado inválido para calcular fichas."
    );
  }

  let total = 0;

  for (const player of gameState.players) {
    if (
      !player ||
      !Number.isSafeInteger(player.chips) ||
      player.chips < 0
    ) {
      throw new Error("Saldo de jogador inválido.");
    }

    total += player.chips;

    if (!Number.isSafeInteger(total)) {
      throw new Error(
        "Total de fichas excede o limite seguro."
      );
    }
  }

  return total;
}


/* =========================================================
   08. LIQUIDAR SHOWDOWN
========================================================= */

function settleShowdown(gameState, result) {
  // Valida o estado financeiro original.
  validateGameState(gameState);

  // Impede que a mesma mão seja liquidada duas vezes.
  if (
    gameState.settlement &&
    gameState.settlement.settled === true
  ) {
    throw new Error(
      "Esta mão já foi liquidada."
    );
  }

  // Valida o resultado calculado pelo Showdown Manager.
  validateSettlementResult(result);

  validatePayoutDistribution(
    gameState,
    result
  );

  validateUncalledBetResult(
    gameState,
    result
  );

  validatePlayerBalances(
    gameState,
    result
  );

  // Registra o total de fichas antes da operação.
  const previousTotalChips =
    calculateTotalChips(gameState);

  // Aplica todas as alterações financeiras com rollback.
  applySettlement(
    gameState,
    result
  );

  // Confirma a integridade do resultado.
  validateSettlementIntegrity(
    gameState,
    previousTotalChips + gameState.pot
  );

  // Registra que a mão foi liquidada.
  gameState.settlement = {
    settled: true,
    type: result.type,
    totalPot: result.totalPot,
    uncalledBet: {
      ...result.uncalledBet
    },
    winners: [...result.winners],
    payouts: {
      ...result.payouts
    }
  };

  return {
    settled: true,
    type: result.type,
    totalPot: result.totalPot,
    uncalledBet: {
      ...result.uncalledBet
    },
    winners: [...result.winners],
    payouts: {
      ...result.payouts
    },
    remainingPot: gameState.pot
  };
}


/* =========================================================
   09. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateSettlementResult,
  validatePayoutDistribution,
  validateUncalledBetResult,
  validatePlayerBalances,
  applySettlement,
  validateSettlementIntegrity,
  calculateTotalChips,
  settleShowdown
};
