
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
    gameState.betting.currentTurnUid !== null &&
    gameState.betting.currentTurnUid !== gameState.currentTurnUid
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
    throw new Error("Identificador do jogador inválido.");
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

  return player;
}


/* =========================================================
   04. EXECUTAR A AÇÃO DO JOGADOR
========================================================= */

function executePlayerAction(
  gameState,
  uid,
  action,
  amount = 0
) {
  /* -----------------------------------------
     Validar estado e jogador
  ----------------------------------------- */

  validateActionState(gameState);

  validateActingPlayer(gameState, uid);


  /* -----------------------------------------
     Sincronizar o identificador do turno
  ----------------------------------------- */

  gameState.betting.currentTurnUid = uid;


  /* -----------------------------------------
     Aplicar ação no motor de apostas
  ----------------------------------------- */

  const result = applyAction(
    gameState.betting,
    uid,
    action,
    amount
  );


  /* -----------------------------------------
     Atualizar informações financeiras
  ----------------------------------------- */

  synchronizeGame(gameState);


  /* -----------------------------------------
     Verificar encerramento da rodada
  ----------------------------------------- */

  const roundComplete = isBettingRoundComplete(
    gameState.betting
  );

  gameState.betting.roundComplete = roundComplete;
  gameState.bettingComplete = roundComplete;


  /* -----------------------------------------
     Encerrar turno se a rodada terminou
  ----------------------------------------- */

  if (roundComplete) {
    gameState.currentTurnUid = null;
    gameState.currentTurnSeat = null;

    gameState.betting.currentTurnUid = null;
  } else {

    /* -----------------------------------------
       Encontrar próximo jogador
    ----------------------------------------- */

    gameState.betting.currentTurnUid = uid;

    const nextState = advanceTurn(gameState);

    gameState.currentTurnUid =
      nextState.currentTurnUid;

    gameState.currentTurnSeat =
      nextState.currentTurnSeat;

    gameState.bettingComplete =
      nextState.bettingComplete;

    gameState.betting.currentTurnUid =
      nextState.currentTurnUid;
  }


  /* -----------------------------------------
     Validar estado final
  ----------------------------------------- */

  validateGameState(gameState);


  /* -----------------------------------------
     Retornar resultado da ação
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
   05. EXPORTAÇÕES
========================================================= */

module.exports = {
  validateActionState,
  synchronizeGame,
  validateActingPlayer,
  executePlayerAction
};
