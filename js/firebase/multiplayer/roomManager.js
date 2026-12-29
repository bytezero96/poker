
/* =========================================================
   ROYAL FLUSH — ROOM MANAGER
   Gerenciamento de salas multiplayer
   Comunicação com Firebase Cloud Functions
========================================================= */

import { functions } from "./multiplayer.js";

import { httpsCallable } from
  "https://www.gstatic.com/firebasejs/13.5.1/firebase-functions.js";


/* =========================================================
   01. CONFIGURAÇÕES
========================================================= */

export const MAX_PLAYERS = 6;


/* =========================================================
   02. FUNÇÕES DO BACKEND
========================================================= */

// Estas funções serão implementadas no servidor.

const createRoomCall = httpsCallable(
  functions,
  "createRoom"
);

const joinRoomCall = httpsCallable(
  functions,
  "joinRoom"
);

const leaveRoomCall = httpsCallable(
  functions,
  "leaveRoom"
);


/* =========================================================
   03. VALIDAÇÃO
========================================================= */

function validateBuyIn(value) {

  const buyIn = Number(value);

  if (
    !Number.isSafeInteger(buyIn) ||
    buyIn <= 0
  ) {
    throw new Error("Valor de entrada inválido.");
  }

  return buyIn;

}


/* =========================================================
   04. CRIAR SALA
========================================================= */

export async function createRoom({
  type,
  name,
  buyIn
}) {

  if (!["public", "private"].includes(type)) {
    throw new Error("Tipo de sala inválido.");
  }

  const payload = {
    type,
    name: String(name || "").trim(),
    buyIn: validateBuyIn(buyIn),
    maxPlayers: MAX_PLAYERS
  };

  if (!payload.name) {
    throw new Error("Informe o nome da mesa.");
  }

  const result = await createRoomCall(payload);

  return result.data;

}


/* =========================================================
   05. ENTRAR EM SALA
========================================================= */

export async function joinRoom({
  roomId,
  inviteCode = null
}) {

  if (
    typeof roomId !== "string" ||
    !roomId.trim()
  ) {
    throw new Error("Sala inválida.");
  }

  const result = await joinRoomCall({
    roomId: roomId.trim(),
    inviteCode
  });

  return result.data;

}


/* =========================================================
   06. SAIR DA SALA
========================================================= */

export async function leaveRoom({
  roomId
}) {

  if (
    typeof roomId !== "string" ||
    !roomId.trim()
  ) {
    throw new Error("Sala inválida.");
  }

  const result = await leaveRoomCall({
    roomId: roomId.trim()
  });

  return result.data;

}
