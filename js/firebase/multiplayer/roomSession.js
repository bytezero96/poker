
/* =========================================================
   ROYAL FLUSH — ROOM SESSION
   Gerenciamento da sessão multiplayer
========================================================= */

import { syncRoom } from "./gameSync.js";
import { leaveRoom } from "./roomManager.js";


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
   INICIAR SESSÃO
========================================================= */

export function startRoomSession({
  roomId,
  handlers = {}
}) {
  const id = validateRoomId(roomId);

  if (
    !handlers ||
    typeof handlers !== "object" ||
    Array.isArray(handlers)
  ) {
    throw new Error("Configuração de sincronização inválida.");
  }

  let active = true;

  // Inicia a sincronização da sala e da presença.
  const stopSync = syncRoom(id, handlers);


  /* =======================================================
     ENCERRAR SINCRONIZAÇÃO
  ======================================================= */

  async function stop() {
    if (!active) return;

    active = false;

    await stopSync();
  }


  /* =======================================================
     SAIR DA SALA
  ======================================================= */

  async function leave() {
    if (!active) return;

    active = false;

    // Encerra listeners e presença antes de sair.
    await stopSync();

    // Solicita ao backend a remoção do jogador.
    return await leaveRoom({
      roomId: id
    });
  }


  return {
    roomId: id,
    stop,
    leave,

    get isActive() {
      return active;
    }
  };
}
