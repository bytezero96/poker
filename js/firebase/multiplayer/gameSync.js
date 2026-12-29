
/* =========================================================
   ROYAL FLUSH — GAME SYNC
   Sincronização multiplayer em tempo real
   Firebase Realtime Database
========================================================= */

import {
  listenRoomInfo,
  listenRoomPlayers,
  listenRoomChat
} from "./database.js";


/* =========================================================
   01. VALIDAÇÃO
========================================================= */

function validateRoomId(roomId) {

  if (
    typeof roomId !== "string" ||
    !roomId.trim() ||
    roomId.includes("/")
  ) {
    throw new Error("Identificador de sala inválido.");
  }

  return roomId.trim();

}


/* =========================================================
   02. SINCRONIZAÇÃO DAS INFORMAÇÕES
========================================================= */

export function syncRoomInfo(roomId, callback) {

  const id = validateRoomId(roomId);

  if (typeof callback !== "function") {
    throw new Error("Callback de informações inválido.");
  }

  return listenRoomInfo(id, callback);

}


/* =========================================================
   03. SINCRONIZAÇÃO DOS JOGADORES
========================================================= */

export function syncRoomPlayers(roomId, callback) {

  const id = validateRoomId(roomId);

  if (typeof callback !== "function") {
    throw new Error("Callback de jogadores inválido.");
  }

  return listenRoomPlayers(id, callback);

}


/* =========================================================
   04. SINCRONIZAÇÃO DO CHAT
========================================================= */

export function syncRoomChat(roomId, callback) {

  const id = validateRoomId(roomId);

  if (typeof callback !== "function") {
    throw new Error("Callback de chat inválido.");
  }

  return listenRoomChat(id, callback);

}


/* =========================================================
   05. SINCRONIZAÇÃO COMPLETA DA SALA
========================================================= */

export function syncRoom(roomId, handlers = {}) {

  const id = validateRoomId(roomId);

  const unsubscribers = [];

  try {

    if (typeof handlers.onInfo === "function") {

      unsubscribers.push(
        syncRoomInfo(id, handlers.onInfo)
      );

    }

    if (typeof handlers.onPlayers === "function") {

      unsubscribers.push(
        syncRoomPlayers(id, handlers.onPlayers)
      );

    }

    if (typeof handlers.onChat === "function") {

      unsubscribers.push(
        syncRoomChat(id, handlers.onChat)
      );

    }

  } catch (error) {

    unsubscribers.forEach((unsubscribe) => {
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    });

    throw error;

  }


  /* ================================================
     ENCERRAR TODAS AS ESCUTAS
  ================================================ */

  let active = true;

  return function stopRoomSync() {

    if (!active) return;

    active = false;

    unsubscribers.forEach((unsubscribe) => {

      if (typeof unsubscribe === "function") {
        unsubscribe();
      }

    });

  };

}
