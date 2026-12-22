
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

export function createScene() {
  const scene = new THREE.Scene();

  scene.background = new THREE.Color("#080d12");
  scene.fog = new THREE.FogExp2("#080d12", 0.025);

  const ambientLight = new THREE.AmbientLight("#ffffff", 1.5);
  scene.add(ambientLight);

  const overheadLight = new THREE.DirectionalLight("#ffe3b0", 3);
  overheadLight.position.set(-3, 8, 5);
  overheadLight.castShadow = true;

  overheadLight.shadow.mapSize.set(2048, 2048);
  overheadLight.shadow.camera.left = -12;
  overheadLight.shadow.camera.right = 12;
  overheadLight.shadow.camera.top = 12;
  overheadLight.shadow.camera.bottom = -12;
  overheadLight.shadow.bias = -0.0002;

  scene.add(overheadLight);

  const fillLight = new THREE.PointLight("#4c8c78", 18, 18);
  fillLight.position.set(4, 3, -4);
  scene.add(fillLight);

  const warmLight = new THREE.PointLight("#d5a45c", 12, 15);
  warmLight.position.set(-5, 2, 3);
  scene.add(warmLight);

  return scene;
}
