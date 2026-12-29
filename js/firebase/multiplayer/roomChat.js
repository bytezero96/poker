
/* =========================================================
   ROYAL FLUSH — ROOM CHAT
   Comunicação entre jogadores da mesma mesa
========================================================= */

import { functions } from "./multiplayer.js";

import {
  httpsCallable
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-functions.js";

import {
  syncRoomChat
} from "./gameSync.js";


const sendRoomMessageCall = httpsCallable(
  functions,
  "sendRoomMessage"
);


/* =========================================================
   ENVIAR MENSAGEM
========================================================= */

export async function sendRoomMessage({
  roomId,
  message
}) {
  if (
    typeof roomId !== "string" ||
    !roomId.trim()
  ) {
    throw new Error("ID da sala inválido.");
  }

  if (typeof message !== "string") {
    throw new Error("Mensagem inválida.");
  }

  const content = message.trim();

  if (!content) {
    throw new Error("Digite uma mensagem.");
  }

  if (content.length > 300) {
    throw new Error("A mensagem deve ter no máximo 300 caracteres.");
  }

  const result = await sendRoomMessageCall({
    roomId: roomId.trim(),
    message: content
  });

  return result.data;
}


/* =========================================================
   RECEBER MENSAGENS
========================================================= */

export function listenRoomMessages(roomId, callback) {
  if (typeof callback !== "function") {
    throw new Error("Callback de mensagens inválido.");
  }

  return syncRoomChat(roomId, callback);
}
