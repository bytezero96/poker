
/* =========================================================
   ROYAL FLUSH — MULTIPLAYER GAME SYNC
   Sincronização em tempo real da sala
   Firebase Realtime Database
========================================================= */

import {
  listenRoomInfo,
  listenRoomPlayers,
  listenRoomChat
} from "./database.js";

import {
  startPresence,
  listenRoomPresence
} from "./presence.js";


function validateRoomId(roomId) {
  if (
    typeof roomId !== "string" ||
    !roomId.trim() ||
    roomId.includes("/") ||
    roomId === "." ||
    roomId === ".."
  ) {
    throw new Error("ID da sala inválido.");
  }

  return roomId.trim();
}


/* =========================================================
   01. SINCRONIZAR INFORMAÇÕES DA SALA
========================================================= */

export function syncRoomInfo(roomId, callback) {
  const id = validateRoomId(roomId);

  if (typeof callback !== "function") {
    throw new Error("Callback de informações inválido.");
  }

  return listenRoomInfo(id, callback);
}


/* =========================================================
   02. SINCRONIZAR JOGADORES
========================================================= */

export function syncRoomPlayers(roomId, callback) {
  const id = validateRoomId(roomId);

  if (typeof callback !== "function") {
    throw new Error("Callback de jogadores inválido.");
  }

  return listenRoomPlayers(id, callback);
}


/* =========================================================
   03. SINCRONIZAR CHAT
========================================================= */

export function syncRoomChat(roomId, callback) {
  const id = validateRoomId(roomId);

  if (typeof callback !== "function") {
    throw new Error("Callback de chat inválido.");
  }

  return listenRoomChat(id, callback);
}


/* =========================================================
   04. SINCRONIZAR PRESENÇA
========================================================= */

export function syncRoomPresence(roomId, callback) {
  const id = validateRoomId(roomId);

  if (typeof callback !== "function") {
    throw new Error("Callback de presença inválido.");
  }

  return listenRoomPresence(id, callback);
}


/* =========================================================
   05. SINCRONIZAÇÃO COMPLETA DA SALA
========================================================= */

export function syncRoom(roomId, handlers = {}) {
  const id = validateRoomId(roomId);

  const unsubscribers = [];

  let active = true;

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

    if (typeof handlers.onPresence === "function") {
      unsubscribers.push(
        syncRoomPresence(id, handlers.onPresence)
      );
    }

    // Registra a presença do jogador atual.
    const stopPresence = startPresence(
      id,
      (status) => {
        if (
          active &&
          typeof handlers.onPresenceStatus === "function"
        ) {
          handlers.onPresenceStatus(status);
        }
      }
    );

    unsubscribers.push(stopPresence);

  } catch (error) {
    active = false;

    unsubscribers.forEach((unsubscribe) => {
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    });

    throw error;
  }

  // Função para encerrar todas as sincronizações.
  return async function stopRoomSync() {
    if (!active) return;

    active = false;

    for (const unsubscribe of unsubscribers) {
      if (typeof unsubscribe === "function") {
        await unsubscribe();
      }
    }
  };
}
