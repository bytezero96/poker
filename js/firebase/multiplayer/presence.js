
/* =========================================================
   ROYAL FLUSH — PLAYER PRESENCE
   Firebase Realtime Database
   Status: online / offline
========================================================= */

import { realtimeDb, auth } from "../firebaseConfig.js";

import {
  ref,
  onValue,
  set,
  remove,
  onDisconnect,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";


function validateRoomId(roomId) {
  if (
    typeof roomId !== "string" ||
    !roomId.trim() ||
    roomId.includes("/")
  ) {
    throw new Error("ID da sala inválido.");
  }

  return roomId.trim();
}


/**
 * Inicia o monitoramento de presença do jogador.
 *
 * O jogador precisa estar autenticado e já fazer
 * parte da sala.
 *
 * Retorna uma função para encerrar o monitoramento.
 */
export function startPresence(roomId, callback = () => {}) {
  const id = validateRoomId(roomId);
  const user = auth.currentUser;

  if (!user) {
    throw new Error("É necessário estar autenticado.");
  }

  const presenceRef = ref(
    realtimeDb,
    `rooms/${id}/presence/${user.uid}`
  );

  const connectedRef = ref(realtimeDb, ".info/connected");

  let active = true;
  let disconnectHandler = null;

  const unsubscribe = onValue(
    connectedRef,
    async (snapshot) => {
      if (!active || snapshot.val() !== true) {
        return;
      }

      try {
        disconnectHandler = onDisconnect(presenceRef);

        await disconnectHandler.set({
          state: "offline",
          lastChanged: serverTimestamp()
        });

        if (!active) return;

        await set(presenceRef, {
          state: "online",
          lastChanged: serverTimestamp()
        });

        if (active) {
          callback({
            state: "online",
            uid: user.uid
          });
        }

      } catch (error) {
        console.error(
          "[Royal Flush] Erro ao atualizar presença:",
          error
        );

        callback({
          state: "error",
          uid: user.uid,
          error
        });
      }
    }
  );

  return async function stopPresence() {
    if (!active) return;

    active = false;
    unsubscribe();

    try {
      if (disconnectHandler) {
        await disconnectHandler.cancel();
      }

      await remove(presenceRef);

    } catch (error) {
      console.error(
        "[Royal Flush] Erro ao encerrar presença:",
        error
      );
    }
  };
}


/**
 * Consulta a presença dos jogadores da sala.
 */
export function listenRoomPresence(roomId, callback) {
  const id = validateRoomId(roomId);

  if (typeof callback !== "function") {
    throw new Error("Callback de presença inválido.");
  }

  const presenceRef = ref(
    realtimeDb,
    `rooms/${id}/presence`
  );

  return onValue(
    presenceRef,
    (snapshot) => {
      callback(snapshot.val() || {});
    },
    (error) => {
      console.error(
        "[Royal Flush] Erro ao consultar presença:",
        error
      );
    }
  );
}
