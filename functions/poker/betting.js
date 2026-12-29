
/* =========================================================
   ROYAL FLUSH — BETTING ENGINE
   Motor de apostas Texas Hold'em
   Executado exclusivamente no servidor
========================================================= */

const ACTIONS = [
  "fold",
  "check",
  "call",
  "raise",
  "all-in"
];


/* =========================================================
   01. VALIDAÇÕES
========================================================= */

function validateAmount(value, label = "Valor") {
  if (
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    throw new Error(`${label} inválido.`);
  }

  return value;
}

function validatePlayer(player) {
  if (
    !player ||
    typeof player.uid !== "string" ||
    !player.uid.trim() ||
    !Number.isSafeInteger(player.chips) ||
    player.chips < 0 ||
    !Number.isSafeInteger(player.bet) ||
    player.bet < 0 ||
    !Number.isSafeInteger(player.totalContribution) ||
    player.totalContribution < 0
  ) {
    throw new Error("Estado financeiro do jogador inválido.");
  }
}

function validateState(state) {
  if (
    !state ||
    typeof state !== "object" ||
    !state.players ||
    typeof state.players !== "object"
  ) {
    throw new Error("Estado de apostas inválido.");
  }

  validateAmount(state.currentBet, "Aposta atual");
  validateAmount(state.minRaise, "Aumento mínimo");
  validateAmount(state.pot, "Pote");

  for (const player of Object.values(state.players)) {
    validatePlayer(player);
  }

  return true;
}


/* =========================================================
   02. CRIAR ESTADO DE APOSTAS
========================================================= */

function createBettingState(
  players,
  smallBlind = 100,
  bigBlind = 200
) {
  validateAmount(smallBlind, "Small Blind");
  validateAmount(bigBlind, "Big Blind");

  if (smallBlind <= 0 || bigBlind <= smallBlind) {
    throw new Error("Configuração de blinds inválida.");
  }

  if (!Array.isArray(players) || players.length < 2 || players.length > 6) {
    throw new Error("A mesa precisa ter entre 2 e 6 jogadores.");
  }

  const state = {
    currentBet: 0,
    minRaise: bigBlind,
    pot: 0,
    roundComplete: false,
    players: {}
  };

  for (const player of players) {
    if (
      !player ||
      typeof player.uid !== "string" ||
      !player.uid.trim()
    ) {
      throw new Error("Jogador inválido.");
    }

    if (state.players[player.uid]) {
      throw new Error("Jogadores duplicados.");
    }

    const chips = validateAmount(player.chips, "Fichas");
    const bet = validateAmount(player.bet || 0, "Aposta");
    const totalContribution = validateAmount(
      player.totalContribution || 0,
      "Contribuição acumulada"
    );

    state.players[player.uid] = {
      ...player,

      uid: player.uid,
      chips,
      bet,
      totalContribution,

      folded: player.folded === true,
      allIn: chips === 0 || player.allIn === true,
      sittingOut: player.sittingOut === true,

      acted: player.acted === true,

      // Direito de aumentar a aposta.
      canRaise: player.canRaise !== false
    };

    state.pot += bet + totalContribution;

    state.currentBet = Math.max(
      state.currentBet,
      bet
    );
  }

  return state;
}


/* =========================================================
   03. CONTRIBUIR COM UMA APOSTA
========================================================= */

function contribute(state, player, amount) {
  validateAmount(amount, "Aposta");

  if (amount > player.chips) {
    throw new Error("Fichas insuficientes.");
  }

  player.chips -= amount;
  player.bet += amount;

  state.pot += amount;

  if (player.chips === 0) {
    player.allIn = true;
  }

  return amount;
}


/* =========================================================
   04. PAGAR BLINDS
========================================================= */

function postBlind(state, uid, amount) {
  validateState(state);

  validateAmount(amount, "Blind");

  if (amount <= 0) {
    throw new Error("O blind precisa ser maior que zero.");
  }

  if (state.roundComplete) {
    throw new Error("A rodada já terminou.");
  }

  const player = state.players[uid];

  if (!player) {
    throw new Error("Jogador não encontrado.");
  }

  if (
    player.folded ||
    player.sittingOut ||
    player.allIn
  ) {
    throw new Error("Jogador não pode pagar o blind.");
  }

  const paid = contribute(state, player, amount);

  state.currentBet = Math.max(
    state.currentBet,
    player.bet
  );

  return paid;
}


/* =========================================================
   05. JOGADORES ATIVOS
========================================================= */

function getActivePlayers(state) {
  validateState(state);

  return Object.values(state.players).filter(player => {
    return !player.folded && !player.sittingOut;
  });
}

function getPlayersWhoCanAct(state) {
  return getActivePlayers(state).filter(player => {
    return !player.allIn && player.chips > 0;
  });
}


/* =========================================================
   06. VERIFICAR FIM DA RODADA
========================================================= */

function isBettingRoundComplete(state) {
  validateState(state);

  const active = getActivePlayers(state);
  const canAct = getPlayersWhoCanAct(state);

  // Apenas um jogador permanece na mão.
  if (active.length <= 1) {
    return true;
  }

  // Ninguém mais pode realizar ações.
  if (canAct.length <= 1) {
    return true;
  }

  // Todos os jogadores que podem agir
  // já responderam à aposta atual.
  return canAct.every(player => {
    return player.acted &&
      player.bet === state.currentBet;
  });
}


/* =========================================================
   07. REABRIR AÇÕES APÓS AUMENTO COMPLETO
========================================================= */

function reopenBetting(state, actingUid) {
  for (const player of Object.values(state.players)) {
    if (
      player.uid !== actingUid &&
      !player.folded &&
      !player.allIn &&
      !player.sittingOut
    ) {
      player.acted = false;
      player.canRaise = true;
    }
  }
}


/* =========================================================
   08. EXECUTAR AÇÃO
========================================================= */

function applyAction(state, uid, action, amount = 0) {
  validateState(state);

  if (!ACTIONS.includes(action)) {
    throw new Error("Ação de poker inválida.");
  }

  const player = state.players[uid];

  if (!player) {
    throw new Error("Jogador não encontrado.");
  }

  validatePlayer(player);

  if (
    player.folded ||
    player.allIn ||
    player.sittingOut
  ) {
    throw new Error("Jogador não pode agir.");
  }

  if (state.roundComplete) {
    throw new Error("A rodada de apostas já terminou.");
  }

  // Se o motor de turnos já definiu o jogador atual,
  // somente ele poderá realizar uma ação.
  if (
    state.currentTurnUid &&
    state.currentTurnUid !== uid
  ) {
    throw new Error("Não é a vez deste jogador.");
  }

  const toCall = Math.max(
    0,
    state.currentBet - player.bet
  );

  let paid = 0;
  let raiseSize = 0;

  switch (action) {

    /* -----------------------------------------
       FOLD
    ----------------------------------------- */

    case "fold": {
      player.folded = true;
      player.acted = true;
      player.canRaise = false;

      break;
    }

    /* -----------------------------------------
       CHECK
    ----------------------------------------- */

    case "check": {
      if (toCall > 0) {
        throw new Error(
          "Não é possível passar com uma aposta pendente."
        );
      }

      player.acted = true;
      player.canRaise = false;

      break;
    }

    /* -----------------------------------------
       CALL
    ----------------------------------------- */

    case "call": {
      if (toCall <= 0) {
        throw new Error(
          "Não existe aposta para acompanhar."
        );
      }

      // Se não tiver fichas suficientes,
      // o jogador realiza um call parcial e fica all-in.
      paid = contribute(
        state,
        player,
        Math.min(toCall, player.chips)
      );

      player.acted = true;
      player.canRaise = false;

      break;
    }

    /* -----------------------------------------
       RAISE
       amount = fichas adicionais colocadas
       nesta ação, além da aposta já realizada.
    ----------------------------------------- */

    case "raise": {
      validateAmount(amount, "Aumento");

      if (amount <= 0 || amount > player.chips) {
        throw new Error("Valor de aumento inválido.");
      }

      if (!player.canRaise) {
        throw new Error(
          "O direito de aumentar não foi reaberto."
        );
      }

      const targetBet = player.bet + amount;

      if (targetBet <= state.currentBet) {
        throw new Error(
          "O aumento precisa superar a aposta atual."
        );
      }

      raiseSize = targetBet - state.currentBet;

      const isAllIn = amount === player.chips;

      // Um aumento inferior ao mínimo só é permitido
      // quando o jogador coloca todas as fichas.
      if (
        raiseSize < state.minRaise &&
        !isAllIn
      ) {
        throw new Error(
          "Aumento mínimo não respeitado."
        );
      }

      paid = contribute(state, player, amount);

      state.currentBet = player.bet;

      player.acted = true;
      player.canRaise = false;

      // Somente um aumento completo reabre
      // o direito de aumentar dos adversários.
      if (raiseSize >= state.minRaise) {
        state.minRaise = raiseSize;

        reopenBetting(state, uid);
      }

      break;
    }

    /* -----------------------------------------
       ALL-IN
    ----------------------------------------- */

    case "all-in": {
      if (player.chips <= 0) {
        throw new Error("Jogador sem fichas.");
      }

      const previousBet = state.currentBet;

      paid = contribute(
        state,
        player,
        player.chips
      );

      if (player.bet > previousBet) {
        raiseSize = player.bet - previousBet;

        state.currentBet = player.bet;

        // Um all-in só reabre as apostas
        // quando representa um aumento completo.
        if (raiseSize >= state.minRaise) {
          state.minRaise = raiseSize;

          reopenBetting(state, uid);
        }
      }

      player.acted = true;
      player.canRaise = false;

      break;
    }
  }

  state.roundComplete = isBettingRoundComplete(state);

  return {
    state,
    action,
    uid,
    toCall,
    paid,
    raiseSize,
    roundComplete: state.roundComplete
  };
}


/* =========================================================
   09. EXPORTAÇÕES
========================================================= */

module.exports = {
  ACTIONS,
  validateAmount,
  validatePlayer,
  validateState,
  createBettingState,
  contribute,
  postBlind,
  getActivePlayers,
  getPlayersWhoCanAct,
  isBettingRoundComplete,
  applyAction
};
