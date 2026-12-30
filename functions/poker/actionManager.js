
/* =========================================================
   ROYAL FLUSH — ACTION MANAGER
   Gerenciamento das ações dos jogadores
   Texas Hold'em
   Executado exclusivamente no servidor
========================================================= */

const {
  applyAction,
  isBettingRoundComplete
} = require("./betting");

const {
  validateGameState,
  syncFinancialState
} = require("./gameState");

const {
  advanceTurn,
  syncTurnWithBetting
} = require("./turnManager");


/* =========================================================
   01. VALIDAR ESTADO PARA RECEBER UMA AÇÃO
========================================================= */

function validateActionState(gameState) {
  validateGameState(gameState);

  if (
    gameState.status !== "active" ||
    gameState.street === "showdown" ||
    gameState.street === "finished"
  ) {
    throw new Error(
      "Não é possível realizar ações nesta etapa da mão."
    );
  }

  if (!gameState.currentTurnUid) {
    throw new Error(
      "Não existe um jogador com o turno ativo."
    );
  }

  if (
    gameState.betting.roundComplete ||
    gameState.bettingComplete
  ) {
    throw new Error(
      "A rodada de apostas já foi concluída."
    );
  }

  if (
    gameState.betting.currentTurnUid !== null &&
    gameState.betting.currentTurnUid !==
      gameState.currentTurnUid
  ) {
    throw new Error(
      "O turno do jogo está inconsistente com o motor de apostas."
    );
  }

  return true;
}


/* =========================================================
   02. SINCRONIZAR ESTADO FINANCEIRO E TURNOS
========================================================= */

function synchronizeGame(gameState) {
  syncFinancialState(gameState);

  syncTurnWithBetting(gameState);

  return gameState;
}


/* =========================================================
   03. VALIDAR IDENTIDADE DO JOGADOR
========================================================= */

function validateActingPlayer(gameState, uid) {
  if (
    typeof uid !== "string" ||
    uid.trim().length === 0
  ) {
    throw new Error(
      "Identificador do jogador inválido."
    );
  }

  if (uid !== gameState.currentTurnUid) {
    throw new Error(
      "Não é a vez deste jogador."
    );
  }

  const player = gameState.players.find(
    item => item.uid === uid
  );

  if (!player) {
    throw new Error(
      "Jogador não encontrado na mesa."
    );
  }

  if (
    player.folded ||
    player.allIn ||
    player.sittingOut ||
    player.chips <= 0
  ) {
    throw new Error(
      "O jogador não pode realizar esta ação."
    );
  }

  return player;
}


/* =========================================================
   04. VALIDAR PARÂMETROS DA AÇÃO
========================================================= */

function validateActionParameters(action, amount) {
  const validActions = [
    "fold",
    "check",
    "call",
    "raise",
    "all-in"
  ];

  if (
    typeof action !== "string" ||
    !validActions.includes(action)
  ) {
    throw new Error(
      "Ação de poker inválida."
    );
  }

  if (
    !Number.isSafeInteger(amount) ||
    amount < 0
  ) {
    throw new Error(
      "Valor da ação inválido."
    );
  }

  if (
    ["fold", "check", "call", "all-in"].includes(action) &&
    amount !== 0
  ) {
    throw new Error(
      "Esta ação não aceita um valor adicional."
    );
  }

  if (
    action === "raise" &&
    amount <= 0
  ) {
    throw new Error(
      "O aumento precisa ser maior que zero."
    );
  }

  return true;
}


/* =========================================================
   05. COMMIT DO ESTADO
========================================================= */

function commitGameState(target, source) {
  for (const key of Object.keys(target)) {
    delete target[key];
  }

  Object.assign(target, source);

  return target;
}


/* =========================================================
   06. EXECUTAR A AÇÃO DO JOGADOR
========================================================= */

function executePlayerAction(
  gameState,
  uid,
  action,
  amount = 0
) {
  /*
   * Validar o estado original antes de criar
   * a cópia de trabalho.
   */

  validateActionState(gameState);

  validateActingPlayer(gameState, uid);

  validateActionParameters(action, amount);


  /*
   * Criar cópia independente.
   *
   * Nenhuma alteração financeira será aplicada
   * ao estado original antes da conclusão
   * de todas as validações.
   */

  const workingState = structuredClone(gameState);


  /* -----------------------------------------
     Sincronizar estado de trabalho
  ----------------------------------------- */

  synchronizeGame(workingState);

  workingState.betting.currentTurnUid = uid;


  /* -----------------------------------------
     Aplicar ação no Betting Engine
  ----------------------------------------- */

  const result = applyAction(
    workingState.betting,
    uid,
    action,
    amount
  );


  /* -----------------------------------------
     Sincronizar informações financeiras
  ----------------------------------------- */

  synchronizeGame(workingState);


  /* -----------------------------------------
     Verificar encerramento da rodada
  ----------------------------------------- */

  const roundComplete = isBettingRoundComplete(
    workingState.betting
  );

  workingState.betting.roundComplete =
    roundComplete;

  workingState.bettingComplete =
    roundComplete;


  /* -----------------------------------------
     Encerrar turno ou avançar jogador
  ----------------------------------------- */

  if (roundComplete) {
    workingState.currentTurnUid = null;

    workingState.currentTurnSeat = null;

    workingState.betting.currentTurnUid = null;

  } else {
    /*
     * O jogador que acabou de agir continua
     * identificado até o Turn Manager encontrar
     * o próximo jogador pendente.
     */

    workingState.betting.currentTurnUid = uid;

    const nextState = advanceTurn(workingState);

    workingState.currentTurnUid =
      nextState.currentTurnUid;

    workingState.currentTurnSeat =
      nextState.currentTurnSeat;

    workingState.bettingComplete =
      nextState.bettingComplete;

    workingState.betting.currentTurnUid =
      nextState.currentTurnUid;
  }


  /* -----------------------------------------
     Sincronizar estado final
  ----------------------------------------- */

  syncFinancialState(workingState);


  /* -----------------------------------------
     Validar estado completo antes do commit
  ----------------------------------------- */

  validateGameState(workingState);


  /* -----------------------------------------
     Aplicar alterações ao estado original
  ----------------------------------------- */

  commitGameState(
    gameState,
    workingState
  );


  /* -----------------------------------------
     Retornar resultado
  ----------------------------------------- */

  return {
    gameState,

    actionResult: {
      action: result.action,
      uid: result.uid,
      paid: result.paid,
      toCall: result.toCall,
      raiseSize: result.raiseSize,
      roundComplete
    }
  };
}


/* =========================================================
   07. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateActionState,
  synchronizeGame,
  validateActingPlayer,
  executePlayerAction
};
