
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

import { createScene } from "./scene.js";
import { createPokerTable } from "./table.js";
import { createPokerCamera } from "./camera.js";

export function initRoyalFlush3D(container) {
  if (!container) {
    throw new Error("Container 3D do Royal Flush não encontrado.");
  }

  const scene = createScene();

  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);

  const camera = createPokerCamera(width, height);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";

  container.appendChild(renderer.domElement);

  const pokerTable = createPokerTable();
  scene.add(pokerTable);

  // Piso escuro para receber sombras
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshStandardMaterial({
      color: "#080d12",
      roughness: 0.85
    })
  );

  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.87;
  floor.receiveShadow = true;

  scene.add(floor);

  function resize() {
    const newWidth = Math.max(container.clientWidth, 1);
    const newHeight = Math.max(container.clientHeight, 1);

    camera.aspect = newWidth / newHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(newWidth, newHeight);
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  let animationFrame;

  function animate() {
    animationFrame = requestAnimationFrame(animate);
    renderer.render(scene, camera);
  }

  animate();

  return {
    scene,
    camera,
    renderer,
    table: pokerTable,

    destroy() {
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
