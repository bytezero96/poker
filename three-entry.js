
import { initRoyalFlush3D } from "./renderer.js";

const container = document.querySelector("#poker-3d-container");

if (container) {
  try {
    window.royalFlush3D = initRoyalFlush3D(container);
    console.log("Royal Flush 3D inicializado.");
  } catch (error) {
    console.error("Erro ao inicializar o Royal Flush 3D:", error);
  }
}
