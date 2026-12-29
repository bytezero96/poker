
/* =========================================================
   ROYAL FLUSH — PUBLIC ROOM SYNC
   Monitoramento das mesas públicas
   Firebase Realtime Database
========================================================= */

import {
  listenPublicRooms
} from "./database.js";


/* =========================================================
   SINCRONIZAR LISTA DE MESAS PÚBLICAS
========================================================= */

export function syncPublicRooms(callback, onError = console.error) {
  if (typeof callback !== "function") {
    throw new Error("Callback de salas públicas inválido.");
  }

  if (typeof onError !== "function") {
    throw new Error("Callback de erro inválido.");
  }

  return listenPublicRooms(
    (rooms) => {
      const publicRooms = Object.entries(rooms)
        .map(([roomId, room]) => ({
          roomId,
          ...room
        }))
        .filter((room) => {
          return (
            room.status === "waiting" &&
            Number(room.playersCount || 0) < 6
          );
        })
        .sort((a, b) => {
          return (a.createdAt || 0) - (b.createdAt || 0);
        });

      callback(publicRooms);
    },
    onError
  );
}
