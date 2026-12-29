
/* =========================================================
   ROYAL FLUSH — MULTIPLAYER DATABASE
   Firebase Realtime Database
   Comunicação e leitura em tempo real
========================================================= */

import { realtimeDb } from "../firebaseConfig.js";

import {
  ref,
  onValue,
  onChildAdded
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";


/* =========================================================
   01. REFERÊNCIAS DO BANCO
========================================================= */

const PATHS = {
  publicRooms: "publicRooms",
  rooms: "rooms"
};


function validateId(id, label = "ID") {
  if (
    typeof id !== "string" ||
    !id.trim() ||
    id.includes("/") ||
    id === "." ||
    id === ".."
  ) {
    throw new Error(`${label} inválido.`);
  }

  return id.trim();
}


function publicRoomsRef() {
  return ref(realtimeDb, PATHS.publicRooms);
}


function roomRef(roomId) {
  const id = validateId(roomId, "ID da sala");

  return ref(realtimeDb, `${PATHS.rooms}/${id}`);
}


function roomInfoRef(roomId) {
  return ref(
    realtimeDb,
    `${PATHS.rooms}/${validateId(roomId)}/info`
  );
}


function roomPlayersRef(roomId) {
  return ref(
    realtimeDb,
    `${PATHS.rooms}/${validateId(roomId)}/players`
  );
}


function roomChatRef(roomId) {
  return ref(
    realtimeDb,
    `${PATHS.rooms}/${validateId(roomId)}/chat`
  );
}


/* =========================================================
   02. LISTAGEM DE MESAS PÚBLICAS
========================================================= */

export function listenPublicRooms(callback, onError = console.error) {
  if (typeof callback !== "function") {
    throw new Error("Callback inválido.");
  }

  return onValue(
    publicRoomsRef(),
    (snapshot) => {
      const rooms = snapshot.val() || {};

      callback(rooms);
    },
    onError
  );
}


/* =========================================================
   03. INFORMAÇÕES DA MESA
========================================================= */

export function listenRoomInfo(
  roomId,
  callback,
  onError = console.error
) {
  if (typeof callback !== "function") {
    throw new Error("Callback inválido.");
  }

  return onValue(
    roomInfoRef(roomId),
    (snapshot) => {
      callback(snapshot.val());
    },
    onError
  );
}


/* =========================================================
   04. JOGADORES NA MESA
========================================================= */

export function listenRoomPlayers(
  roomId,
  callback,
  onError = console.error
) {
  if (typeof callback !== "function") {
    throw new Error("Callback inválido.");
  }

  return onValue(
    roomPlayersRef(roomId),
    (snapshot) => {
      callback(snapshot.val() || {});
    },
    onError
  );
}


/* =========================================================
   05. CHAT DA MESA
========================================================= */

export function listenRoomChat(
  roomId,
  callback,
  onError = console.error
) {
  if (typeof callback !== "function") {
    throw new Error("Callback inválido.");
  }

  return onChildAdded(
    roomChatRef(roomId),
    (snapshot) => {
      callback({
        id: snapshot.key,
        ...snapshot.val()
      });
    },
    onError
  );
}


/* =========================================================
   06. EXPORTAÇÕES AUXILIARES
========================================================= */

export {
  publicRoomsRef,
  roomRef,
  roomInfoRef,
  roomPlayersRef,
  roomChatRef
};
