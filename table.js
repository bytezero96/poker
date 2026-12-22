
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

export function createPokerTable() {
  const table = new THREE.Group();

  const woodMaterial = new THREE.MeshStandardMaterial({
    color: "#38251b",
    roughness: 0.32,
    metalness: 0.12
  });

  const goldMaterial = new THREE.MeshStandardMaterial({
    color: "#b99552",
    roughness: 0.3,
    metalness: 0.75
  });

  const feltMaterial = new THREE.MeshStandardMaterial({
    color: "#174b3b",
    roughness: 0.92,
    metalness: 0
  });

  const darkMaterial = new THREE.MeshStandardMaterial({
    color: "#111719",
    roughness: 0.42,
    metalness: 0.2
  });

  function addLayer(width, depth, height, y, material) {
    const geometry = new THREE.CylinderGeometry(
      1, 1, height, 96, 1, false
    );

    const mesh = new THREE.Mesh(geometry, material);

    mesh.scale.set(width, 1, depth);
    mesh.position.y = y;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    table.add(mesh);
    return mesh;
  }

  // Base inferior
  addLayer(5.5, 3.1, 0.35, 0.35, darkMaterial);

  // Corpo de madeira
  addLayer(5.35, 2.95, 0.22, 0.59, woodMaterial);

  // Acabamento metálico
  addLayer(5.15, 2.75, 0.09, 0.735, goldMaterial);

  // Superfície de feltro
  addLayer(5.02, 2.62, 0.07, 0.81, feltMaterial);

  // Pés da mesa
  const legMaterial = new THREE.MeshStandardMaterial({
    color: "#211b18",
    roughness: 0.5,
    metalness: 0.25
  });

  for (const x of [-3.1, 3.1]) {
    for (const z of [-1.35, 1.35]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 1.2, 0.32),
        legMaterial
      );

      leg.position.set(x, -0.25, z);
      leg.castShadow = true;
      table.add(leg);
    }
  }

  // Detalhe central discreto
  const centerLine = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, 0.012, 8, 96),
    goldMaterial
  );

  centerLine.rotation.x = Math.PI / 2;
  centerLine.position.y = 0.855;
  centerLine.scale.set(1.45, 0.68, 1);

  table.add(centerLine);

  return table;
}
