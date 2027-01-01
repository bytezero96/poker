
/* =========================================================
   ROYAL FLUSH — SETTLEMENT MANAGER
   Gerenciamento da liquidação financeira da mão
   Texas Hold'em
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
   01. VALIDAR RESULTADO DA LIQUIDAÇÃO
========================================================= */

function validateSettlementResult(result) {
  if (
    !result ||
    typeof result !== "object" ||
    Array.isArray(result)
  ) {
    throw new Error("Resultado da liquidação inválido.");
  }

  if (!["showdown", "uncontested"].includes(result.type)) {
    throw new Error("Tipo de liquidação inválido.");
  }

  if (result.payoutPending !== true) {
    throw new Error(
      "O pagamento da liquidação não está pendente."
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
    typeof result.uncalledBet !== "object" ||
    Array.isArray(result.uncalledBet)
  ) {
    throw new Error("Dados da devolução inválidos.");
  }

  const uncalledBet = result.uncalledBet;

  if (typeof uncalledBet.refunded !== "boolean") {
    throw new Error("Estado da devolução inválido.");
  }

  if (
    !Number.isSafeInteger(uncalledBet.amount) ||
    uncalledBet.amount < 0
  ) {
    throw new Error("Valor da devolução inválido.");
  }

  if (
    uncalledBet.refunded !== (uncalledBet.amount > 0)
  ) {
    throw new Error(
      "Estado da devolução não corresponde ao valor."
    );
  }

  if (uncalledBet.amount > 0) {
    if (
      typeof uncalledBet.uid !== "string" ||
      !uncalledBet.uid.trim()
    ) {
      throw new Error(
        "Jogador da devolução não identificado."
      );
    }
  } else if (uncalledBet.uid !== null) {
    throw new Error(
      "Devolução sem valor não pode identificar jogador."
    );
  }

  if (
    !Array.isArray(result.winners) ||
    result.winners.length === 0
  ) {
    throw new Error("Lista de vencedores inválida.");
  }

  const winnerIds = new Set();

  for (const uid of result.winners) {
    if (
      typeof uid !== "string" ||
      !uid.trim()
    ) {
      throw new Error("Identificador de vencedor inválido.");
    }

    if (winnerIds.has(uid)) {
      throw new Error("Existem vencedores duplicados.");
    }

    winnerIds.add(uid);
  }

  if (
    !result.payouts ||
    typeof result.payouts !== "object" ||
    Array.isArray(result.payouts)
  ) {
    throw new Error("Distribuição dos pagamentos inválida.");
  }

  if (!Array.isArray(result.pots)) {
    throw new Error("Lista de potes inválida.");
  }

  return true;
}


/* =========================================================
   02. VALIDAR DISTRIBUIÇÃO DOS PAGAMENTOS
========================================================= */

function validatePayoutDistribution(gameState, result) {
  if (
    !gameState ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error("Estado do jogo inválido.");
  }

  validateSettlementResult(result);

  const playerIds = new Set(
    gameState.players.map(player => player.uid)
  );

  const payoutIds = Object.keys(result.payouts);

  /*
   * A distribuição precisa conter exatamente
   * uma entrada para cada jogador da mesa.
   */

  if (payoutIds.length !== gameState.players.length) {
    throw new Error(
      "Quantidade de pagamentos não corresponde à quantidade de jogadores."
    );
  }

  /*
   * Nenhum jogador pode ficar sem uma entrada
   * explícita na distribuição, mesmo que receba zero.
   */

  for (const player of gameState.players) {
    if (
      !Object.prototype.hasOwnProperty.call(
        result.payouts,
        player.uid
      )
    ) {
      throw new Error(
        `Pagamento não definido para o jogador ${player.uid}.`
      );
    }
  }

  let distributedTotal = 0;

  for (const [uid, amount] of Object.entries(result.payouts)) {
    if (!playerIds.has(uid)) {
      throw new Error(
        `Pagamento destinado a jogador inexistente: ${uid}.`
      );
    }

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
      "A distribuição não corresponde ao valor total do pote."
    );
  }

  for (const uid of result.winners) {
    if (!playerIds.has(uid)) {
      throw new Error(
        `Vencedor inexistente: ${uid}.`
      );
    }

    if (
      !Number.isSafeInteger(result.payouts[uid]) ||
      result.payouts[uid] <= 0
    ) {
      throw new Error(
        `Vencedor ${uid} não recebeu pagamento positivo.`
      );
    }
  }

  return true;
}


/* =========================================================
   03. VALIDAR DEVOLUÇÃO DE APOSTA NÃO IGUALADA
========================================================= */

function validateUncalledBetResult(gameState, result) {
  if (
    !gameState ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error("Estado do jogo inválido.");
  }

  validateSettlementResult(result);

  const calculated = calculateUncalledBet(
    gameState.players
  );

  if (
    !calculated ||
    !Number.isSafeInteger(calculated.amount) ||
    calculated.amount < 0
  ) {
    throw new Error(
      "Não foi possível calcular a aposta não igualada."
    );
  }

  if (result.uncalledBet.amount !== calculated.amount) {
    throw new Error(
      "Valor da devolução não corresponde à aposta não igualada."
    );
  }

  if (result.uncalledBet.uid !== calculated.uid) {
    throw new Error(
      "Jogador da devolução não corresponde à aposta não igualada."
    );
  }

  if (
    result.uncalledBet.refunded !==
    (calculated.amount > 0)
  ) {
    throw new Error(
      "Estado da devolução não corresponde ao cálculo."
    );
  }

  const expectedPot =
    result.totalPot + calculated.amount;

  if (
    !Number.isSafeInteger(expectedPot) ||
    gameState.pot !== expectedPot
  ) {
    throw new Error(
      "Pote incompatível com o valor da devolução."
    );
  }

  return true;
}


/* =========================================================
   04. CALCULAR TOTAL DE FICHAS
========================================================= */

function calculateTotalChips(gameState) {
  if (
    !gameState ||
    typeof gameState !== "object" ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error("Estado inválido para cálculo de fichas.");
  }

  let total = 0;

  for (const player of gameState.players) {
    if (
      !Number.isSafeInteger(player.chips) ||
      player.chips < 0
    ) {
      throw new Error(
        `Saldo inválido para o jogador ${player.uid}.`
      );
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
   05. VALIDAR SALDOS DOS JOGADORES
========================================================= */

function validatePlayerBalances(gameState, result) {
  if (
    !gameState ||
    !Array.isArray(gameState.players)
  ) {
    throw new Error("Estado do jogo inválido.");
  }

  validatePayoutDistribution(gameState, result);
  validateUncalledBetResult(gameState, result);

  const refund = result.uncalledBet;

  for (const player of gameState.players) {
    let finalBalance = player.chips;

    if (refund.refunded && player.uid === refund.uid) {
      finalBalance += refund.amount;
    }

    finalBalance += result.payouts[player.uid] ?? 0;

    if (
      !Number.isSafeInteger(finalBalance) ||
      finalBalance < 0
    ) {
      throw new Error(
        `Saldo final inválido para o jogador ${player.uid}.`
      );
    }
  }

  return true;
}


/* =========================================================
   06. APLICAR LIQUIDAÇÃO FINANCEIRA
========================================================= */

function applySettlement(gameState, result) {
  validateGameState(gameState);

  validateSettlementResult(result);
  validatePayoutDistribution(gameState, result);
  validateUncalledBetResult(gameState, result);
  validatePlayerBalances(gameState, result);

  return applyFinancialChanges(
    gameState,
    betting => {
      const bettingPlayers = betting.players;

      /*
       * Devolver aposta não igualada.
       */

      if (result.uncalledBet.refunded) {
        const player =
          bettingPlayers[result.uncalledBet.uid];

        if (!player) {
          throw new Error(
            "Jogador da devolução não encontrado."
          );
        }

        player.chips += result.uncalledBet.amount;
      }

      /*
       * Distribuir pagamentos aos vencedores.
       */

      for (const [uid, amount] of Object.entries(result.payouts)) {
        const player = bettingPlayers[uid];

        if (!player) {
          throw new Error(
            `Jogador ${uid} não encontrado na liquidação.`
          );
        }

        player.chips += amount;

        if (!Number.isSafeInteger(player.chips)) {
          throw new Error(
            `Saldo excedeu o limite seguro para ${uid}.`
          );
        }
      }

      /*
       * Encerrar as contribuições financeiras da mão.
       */

      for (const player of Object.values(bettingPlayers)) {
        player.bet = 0;
        player.totalContribution = 0;
      }

      betting.pot = 0;
      betting.currentBet = 0;
      betting.roundComplete = true;
      betting.currentTurnUid = null;

      /*
       * Sincronização do Game State é realizada
       * automaticamente por applyFinancialChanges.
       */

      gameState.currentTurnUid = null;
      gameState.currentTurnSeat = null;
    }
  );
}


/* =========================================================
   07. VALIDAR INTEGRIDADE DA LIQUIDAÇÃO
========================================================= */

function validateSettlementIntegrity(
  gameState,
  expectedTotalChips
) {
  validateGameState(gameState);

  if (
    !Number.isSafeInteger(expectedTotalChips) ||
    expectedTotalChips < 0
  ) {
    throw new Error(
      "Total esperado de fichas inválido."
    );
  }

  if (gameState.pot !== 0) {
    throw new Error(
      "O pote não foi zerado após a liquidação."
    );
  }

  if (gameState.betting.pot !== 0) {
    throw new Error(
      "O pote do Betting Engine não foi zerado."
    );
  }

  if (gameState.currentBet !== 0) {
    throw new Error(
      "A aposta atual não foi zerada."
    );
  }

  for (const player of gameState.players) {
    if (
      player.bet !== 0 ||
      player.totalContribution !== 0
    ) {
      throw new Error(
        `Contribuição residual encontrada para ${player.uid}.`
      );
    }
  }

  const finalTotal = calculateTotalChips(gameState);

  if (finalTotal !== expectedTotalChips) {
    throw new Error(
      "A liquidação violou a conservação de fichas."
    );
  }

  return true;
}


/* =========================================================
   08. LIQUIDAR SHOWDOWN
========================================================= */

function settleShowdown(gameState, result) {
  validateGameState(gameState);

  if (
    gameState.settlement &&
    gameState.settlement.settled === true
  ) {
    throw new Error(
      "Esta mão já foi liquidada."
    );
  }

  validateSettlementResult(result);
  validatePayoutDistribution(gameState, result);
  validateUncalledBetResult(gameState, result);
  validatePlayerBalances(gameState, result);

  /*
   * Registrar total de fichas antes da liquidação.
   * O pote faz parte do total financeiro.
   */

  const expectedTotalChips =
    calculateTotalChips(gameState) + gameState.pot;

  if (!Number.isSafeInteger(expectedTotalChips)) {
    throw new Error(
      "Total financeiro anterior à liquidação inválido."
    );
  }

  /*
   * Aplicar devolução e pagamentos.
   */

  applySettlement(gameState, result);

  /*
   * Verificar conservação e integridade.
   */

  validateSettlementIntegrity(
    gameState,
    expectedTotalChips
  );

  /*
   * Registrar liquidação concluída.
   */

  gameState.settlement = {
    settled: true,
    type: result.type,
    totalPot: result.totalPot,

    uncalledBet: {
      refunded: result.uncalledBet.refunded,
      amount: result.uncalledBet.amount,
      uid: result.uncalledBet.uid
    },

    winners: [...result.winners],
    payouts: { ...result.payouts }
  };

  return {
    settled: true,
    type: result.type,
    totalPot: result.totalPot,

    uncalledBet: {
      refunded: result.uncalledBet.refunded,
      amount: result.uncalledBet.amount,
      uid: result.uncalledBet.uid
    },

    winners: [...result.winners],
    payouts: { ...result.payouts },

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
