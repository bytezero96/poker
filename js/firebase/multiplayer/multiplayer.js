
/* =========================================================
   ROYAL FLUSH — MULTIPLAYER CLIENT
   Comunicação com Firebase Cloud Functions
========================================================= */

import { getFunctions, httpsCallable } from
  "https://www.gstatic.com/firebasejs/13.5.1/firebase-functions.js";

import { app } from "../firebaseConfig.js";


/* =========================================================
   01. CONFIGURAÇÃO
========================================================= */

// Região padrão das Cloud Functions.
// Precisaremos manter a mesma região no deploy do backend.

const functions = getFunctions(app, "us-central1");


/* =========================================================
   02. CHAMADAS AO BACKEND
========================================================= */

const multiplayerStatusCall = httpsCallable(
  functions,
  "multiplayerStatus"
);

const multiplayerDatabaseStatusCall = httpsCallable(
  functions,
  "multiplayerDatabaseStatus"
);


/* =========================================================
   03. TESTE DO BACKEND
========================================================= */

export async function checkMultiplayerStatus() {

  try {

    const result = await multiplayerStatusCall();

    return result.data;

  } catch (error) {

    console.error(
      "[Royal Flush] Erro ao verificar backend:",
      error
    );

    throw error;

  }

}


/* =========================================================
   04. TESTE DOS BANCOS
========================================================= */

export async function checkMultiplayerDatabase() {

  try {

    const result = await multiplayerDatabaseStatusCall();

    return result.data;

  } catch (error) {

    console.error(
      "[Royal Flush] Erro ao verificar bancos:",
      error
    );

    throw error;

  }

}


/* =========================================================
   05. EXPORTAÇÃO
========================================================= */

export {
  functions
};
