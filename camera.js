
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

export function createPokerCamera(width, height) {
  const camera = new THREE.PerspectiveCamera(
    36,
    width / height,
    0.1,
    100
  );

  camera.position.set(0, 7.8, 10.5);
  camera.lookAt(0, 0.4, 0);

  return camera;
}
