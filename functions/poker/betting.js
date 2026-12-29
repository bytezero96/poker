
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
  if (!Number.isSafeInteger(value) || value < 0) {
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

  return true;
}

function validateState(state) {
  if (
    !state ||
    typeof state !== "object" ||
    !state.players ||
    typeof state.players !== "object" ||
    Array.isArray(state.players)
  ) {
    throw new Error("Estado de apostas inválido.");
  }

  validateAmount(state.currentBet, "Aposta atual");
  validateAmount(state.minRaise, "Aumento mínimo");
  validateAmount(state.pot, "Pote");

  if (state.minRaise <= 0) {
    throw new Error("Aumento mínimo inválido.");
  }

  const uids = new Set();

  for (const [uid, player] of Object.entries(state.players)) {
    validatePlayer(player);

    if (uid !== player.uid) {
      throw new Error("Identificador de jogador inconsistente.");
    }

    if (uids.has(uid)) {
      throw new Error("Jogadores duplicados.");
    }

    uids.add(uid);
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

  if (
    !Array.isArray(players) ||
    players.length < 2 ||
    players.length > 6
  ) {
    throw new Error("A mesa precisa ter entre 2 e 6 jogadores.");
  }

  const state = {
    currentBet: 0,
    minRaise: bigBlind,
    pot: 0,
    roundComplete: false,
    currentTurnUid: null,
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

    if (Object.prototype.hasOwnProperty.call(state.players, player.uid)) {
      throw new Error("Jogadores duplicados.");
    }

    const chips = validateAmount(player.chips, "Fichas");
    const bet = validateAmount(player.bet ?? 0, "Aposta");
    const totalContribution = validateAmount(
      player.totalContribution ?? 0,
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
      canRaise: player.canRaise !== false
    };

    state.pot += bet + totalContribution;

    state.currentBet = Math.max(
      state.currentBet,
      bet
    );
  }

  validateState(state);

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

  if (player.folded || player.sittingOut || player.allIn) {
    throw new Error("Jogador não pode contribuir.");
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

  // O jogador paga apenas o que possui.
  // Se não conseguir pagar o blind integral,
  // fica automaticamente all-in.
  const paid = contribute(
    state,
    player,
    Math.min(amount, player.chips)
  );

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

  // Um único jogador restante vence a mão.
  if (active.length <= 1) {
    return true;
  }

  // Se ninguém pode agir, a rodada terminou.
  if (canAct.length === 0) {
    return true;
  }

  // Se apenas um jogador pode agir,
  // ele ainda precisa responder caso esteja
  // enfrentando uma aposta maior.
  if (canAct.length === 1) {
    const player = canAct[0];

    return (
      player.acted &&
      player.bet === state.currentBet
    );
  }

  // Todos os jogadores capazes de agir
  // precisam ter respondido à aposta atual.
  return canAct.every(player => {
    return (
      player.acted &&
      player.bet === state.currentBet
    );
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
      !player.sittingOut &&
      player.chips > 0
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
    player.sittingOut ||
    player.chips <= 0
  ) {
    throw new Error("Jogador não pode agir.");
  }

  if (state.roundComplete) {
    throw new Error("A rodada de apostas já terminou.");
  }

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
       nesta ação.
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

      if (
        raiseSize < state.minRaise &&
        !isAllIn
      ) {
        throw new Error(
          "Aumento mínimo não respeitado."
        );
      }

      const previousMinRaise = state.minRaise;

      paid = contribute(
        state,
        player,
        amount
      );

      state.currentBet = player.bet;

      player.acted = true;
      player.canRaise = false;

      if (raiseSize >= previousMinRaise) {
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
      const previousMinRaise = state.minRaise;

      paid = contribute(
        state,
        player,
        player.chips
      );

      if (player.bet > previousBet) {
        raiseSize = player.bet - previousBet;

        state.currentBet = player.bet;

        if (raiseSize >= previousMinRaise) {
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
