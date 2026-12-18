
import * as THREE from "three";

import {
  createFeltTexture,
  createCardBackTexture,
  createCardFrontTexture,
  createChipTexture,
  createDealerTexture,
  CHIP_COLORS_MAP
} from "./textures.js";

/* =========================================
   ROYAL FLUSH
   THREE.JS SCENE ENGINE
========================================= */

export class PokerScene {

  constructor(container) {

    this.container = typeof container === "string"
      ? document.querySelector(container)
      : container;

    if (!this.container) {
      throw new Error("Container da cena 3D não encontrado.");
    }

    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;

    this.clock = new THREE.Clock();

    this.cards = [];
    this.communityCards = [];
    this.playerCards = [];

    this.chips = [];
    this.playerChipStacks = [];

    this.dealer = null;
    this.potGroup = null;

    this.playerPositions = [
      new THREE.Vector3(-5.1, 1.05, -2.2),
      new THREE.Vector3(-2.6, 1.05, -3.4),
      new THREE.Vector3(2.6, 1.05, -3.4),
      new THREE.Vector3(5.1, 1.05, -2.2)
    ];

    this.mouse = {
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0
    };

    this.initialized = false;
    this.animationFrame = null;

    this.materials = {};
    this.groups = {};

    this._createRenderer();
    this._createScene();
    this._createCamera();
    this._createLighting();

    this._createMaterials();
    this._createEnvironment();
    this._createTable();
    this._createCommunityArea();
    this._createPlayerAreas();
    this._createPot();
    this._createDealer();

    this._bindEvents();

    this.initialized = true;

    this.animate();
  }

  /* =====================================
     RENDERER
  ===================================== */

  _createRenderer() {

    const canvas = document.createElement("canvas");

    const context =
      canvas.getContext("webgl2", {
        alpha: false,
        antialias: true
      }) ||
      canvas.getContext("webgl", {
        alpha: false,
        antialias: true
      });

    if (!context) {
      throw new Error("WebGL indisponível neste navegador.");
    }

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context,
      antialias: true,
      powerPreference: "high-performance"
    });

    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 1.7)
    );

    this.renderer.setSize(
      this.width,
      this.height
    );

    this.renderer.shadowMap.enabled = true;

    this.renderer.shadowMap.type =
      THREE.PCFSoftShadowMap;

    this.renderer.outputColorSpace =
      THREE.SRGBColorSpace;

    this.renderer.toneMapping =
      THREE.ACESFilmicToneMapping;

    this.renderer.toneMappingExposure = 1.25;

    this.container.appendChild(
      this.renderer.domElement
    );

  }

  /* =====================================
     SCENE
  ===================================== */

  _createScene() {

    this.scene = new THREE.Scene();

    this.scene.background = new THREE.Color("#100b08");

    this.scene.fog = new THREE.FogExp2(
      "#160e09",
      0.025
    );

  }

  /* =====================================
     CAMERA
  ===================================== */

  _createCamera() {

    this.camera = new THREE.PerspectiveCamera(
      43,
      this.width / this.height,
      0.1,
      100
    );

    this.camera.position.set(
      0,
      7.8,
      10.8
    );

    this.camera.lookAt(
      0,
      0.8,
      0
    );

    this.cameraBasePosition =
      this.camera.position.clone();

  }

  /* =====================================
     LIGHTING
  ===================================== */

  _createLighting() {

    // Iluminação ambiente

    const ambient = new THREE.AmbientLight(
      "#e1c6a0",
      1.15
    );

    this.scene.add(ambient);

    // Luz principal

    const mainLight = new THREE.SpotLight(
      "#ffe2b3",
      180
    );

    mainLight.position.set(
      0,
      9,
      0
    );

    mainLight.angle = Math.PI / 4;
    mainLight.penumbra = 0.7;
    mainLight.decay = 2;
    mainLight.distance = 25;

    mainLight.castShadow = true;

    mainLight.shadow.mapSize.width = 2048;
    mainLight.shadow.mapSize.height = 2048;

    mainLight.shadow.bias = -0.0002;
    mainLight.shadow.radius = 5;

    mainLight.target.position.set(
      0,
      0,
      0
    );

    this.scene.add(mainLight);
    this.scene.add(mainLight.target);

    // Luz de preenchimento

    const fillLight = new THREE.PointLight(
      "#d6a66c",
      28,
      18
    );

    fillLight.position.set(
      -5,
      4,
      2
    );

    this.scene.add(fillLight);

    // Luz traseira

    const rearLight = new THREE.PointLight(
      "#a76b3d",
      35,
      18
    );

    rearLight.position.set(
      5,
      4,
      -5
    );

    this.scene.add(rearLight);

    // Luz suave sobre o feltro

    const tableLight = new THREE.PointLight(
      "#b8e3c6",
      18,
      13
    );

    tableLight.position.set(
      0,
      4,
      0
    );

    this.scene.add(tableLight);

  }

  /* =====================================
     MATERIALS
  ===================================== */

  _createMaterials() {

    const feltTexture = createFeltTexture();

    feltTexture.repeat.set(2, 2);

    this.materials.felt =
      new THREE.MeshStandardMaterial({
        map: feltTexture,
        color: "#ffffff",
        roughness: 0.94,
        metalness: 0
      });

    this.materials.leather =
      new THREE.MeshStandardMaterial({
        color: "#211610",
        roughness: 0.45,
        metalness: 0.1
      });

    this.materials.leatherDark =
      new THREE.MeshStandardMaterial({
        color: "#100c09",
        roughness: 0.55,
        metalness: 0.08
      });

    this.materials.gold =
      new THREE.MeshStandardMaterial({
        color: "#b68a49",
        metalness: 0.78,
        roughness: 0.24
      });

    this.materials.goldBright =
      new THREE.MeshStandardMaterial({
        color: "#e2c184",
        metalness: 0.85,
        roughness: 0.19,
        emissive: "#5d3510",
        emissiveIntensity: 0.15
      });

    this.materials.wood =
      new THREE.MeshStandardMaterial({
        color: "#29170f",
        roughness: 0.38,
        metalness: 0.12
      });

    this.materials.cardBack =
      new THREE.MeshStandardMaterial({
        map: createCardBackTexture(),
        roughness: 0.65
      });

    this.materials.cardSide =
      new THREE.MeshStandardMaterial({
        color: "#d9d0bb",
        roughness: 0.8
      });

    this.materials.chipMaterials = {};

    Object.keys(CHIP_COLORS_MAP).forEach(value => {

      this.materials.chipMaterials[value] =
        new THREE.MeshStandardMaterial({
          map: createChipTexture(Number(value)),
          roughness: 0.65
        });

    });

  }

  /* =====================================
     ENVIRONMENT
  ===================================== */

  _createEnvironment() {

    const room = new THREE.Group();

    // Piso

    const floorGeometry =
      new THREE.PlaneGeometry(100, 100);

    const floorMaterial =
      new THREE.MeshStandardMaterial({
        color: "#17100c",
        roughness: 0.92
      });

    const floor = new THREE.Mesh(
      floorGeometry,
      floorMaterial
    );

    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.5;

    floor.receiveShadow = true;

    room.add(floor);

    // Paredes laterais

    const wallMaterial =
      new THREE.MeshStandardMaterial({
        color: "#21150e",
        roughness: 0.88
      });

    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(30, 10, 0.5),
      wallMaterial
    );

    backWall.position.set(
      0,
      4.5,
      -12
    );

    room.add(backWall);

    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 10, 25),
      wallMaterial
    );

    leftWall.position.set(
      -15,
      4.5,
      0
    );

    room.add(leftWall);

    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 10, 25),
      wallMaterial
    );

    rightWall.position.set(
      15,
      4.5,
      0
    );

    room.add(rightWall);

    // Colunas decorativas

    for (let i = -2; i <= 2; i++) {

      const column = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 7, 0.45),
        this.materials.wood
      );

      column.position.set(
        i * 5,
        3,
        -11.6
      );

      room.add(column);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.12, 0.6),
        this.materials.gold
      );

      trim.position.set(
        i * 5,
        5.8,
        -11.4
      );

      room.add(trim);

    }

    this.scene.add(room);

    // Bokeh de iluminação

    this.bokehLights = new THREE.Group();

    const lightPositions = [
      [-10, 5.5, -9],
      [-6, 7, -10],
      [-2, 5.8, -11],
      [3, 6.7, -10],
      [8, 5.5, -9],
      [11, 7, -11],
      [-12, 3.5, -8],
      [12, 3.8, -8]
    ];

    lightPositions.forEach((position, index) => {

      const color = index % 2 === 0
        ? "#ffca82"
        : "#e6a35e";

      const light = new THREE.PointLight(
        color,
        13,
        5
      );

      light.position.set(...position);

      this.bokehLights.add(light);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 12, 12),
        new THREE.MeshBasicMaterial({
          color,
          toneMapped: false
        })
      );

      bulb.position.copy(light.position);

      this.bokehLights.add(bulb);

    });

    this.scene.add(this.bokehLights);

    // Decoração lateral

    this._createSideFurniture();

  }

  /* =====================================
     SIDE FURNITURE
  ===================================== */

  _createSideFurniture() {

    const furniture = new THREE.Group();

    const tableMaterial =
      new THREE.MeshStandardMaterial({
        color: "#25160f",
        roughness: 0.4
      });

    const sideTable = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.8,
        0.9,
        0.18,
        32
      ),
      tableMaterial
    );

    sideTable.position.set(
      -10,
      0.6,
      -5
    );

    furniture.add(sideTable);

    const support = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.3,
        0.45,
        1.1,
        20
      ),
      this.materials.wood
    );

    support.position.set(
      -10,
      0,
      -5
    );

    furniture.add(support);

    const lamp = new THREE.PointLight(
      "#ffbd72",
      22,
      5
    );

    lamp.position.set(
      -10,
      3,
      -5
    );

    furniture.add(lamp);

    this.scene.add(furniture);

  }

  /* =====================================
     TABLE
  ===================================== */

  _createTable() {

    this.tableGroup = new THREE.Group();

    const width = 7.4;
    const depth = 4.25;

    // Base inferior

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(
        1,
        1,
        0.5,
        96
      ),
      this.materials.wood
    );

    base.scale.set(
      width,
      1,
      depth
    );

    base.position.y = 0.25;
    base.castShadow = true;

    this.tableGroup.add(base);

    // Estrutura de sustentação

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(
        1.5,
        1.9,
        0.85,
        32
      ),
      this.materials.leatherDark
    );

    pedestal.position.set(
      0,
      -0.15,
      0
    );

    this.tableGroup.add(pedestal);

    // Superfície acolchoada inferior

    const lowerRail = new THREE.Mesh(
      new THREE.CylinderGeometry(
        1,
        1,
        0.36,
        96
      ),
      this.materials.leatherDark
    );

    lowerRail.scale.set(
      7.45,
      1,
      4.3
    );

    lowerRail.position.y = 0.62;
    lowerRail.castShadow = true;

    this.tableGroup.add(lowerRail);

    // Feltro

    const felt = new THREE.Mesh(
      new THREE.CylinderGeometry(
        1,
        1,
        0.14,
        128
      ),
      [
        this.materials.leatherDark,
        this.materials.leatherDark,
        this.materials.felt,
        this.materials.leatherDark,
        this.materials.leatherDark,
        this.materials.leatherDark
      ]
    );

    felt.scale.set(
      6.65,
      1,
      3.52
    );

    felt.position.y = 0.88;

    felt.receiveShadow = true;

    this.tableGroup.add(felt);

    // Bordas acolchoadas

    const rail = new THREE.Mesh(
      new THREE.TorusGeometry(
        1,
        0.25,
        20,
        128
      ),
      this.materials.leather
    );

    rail.scale.set(
      6.95,
      1,
      3.85
    );

    rail.rotation.x = Math.PI / 2;

    rail.position.y = 0.96;

    rail.castShadow = true;
    rail.receiveShadow = true;

    this.tableGroup.add(rail);

    // Friso dourado

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(
        1,
        0.035,
        12,
        128
      ),
      this.materials.goldBright
    );

    goldRing.scale.set(
      6.76,
      1,
      3.63
    );

    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.96;

    this.tableGroup.add(goldRing);

    // Segunda costura decorativa

    const seam = new THREE.Mesh(
      new THREE.TorusGeometry(
        1,
        0.018,
        8,
        128
      ),
      new THREE.MeshStandardMaterial({
        color: "#8f704a",
        roughness: 0.7
      })
    );

    seam.scale.set(
      6.96,
      1,
      3.86
    );

    seam.rotation.x = Math.PI / 2;
    seam.position.y = 1.14;

    this.tableGroup.add(seam);

    // Linha oval de apostas

    const points = [];

    for (let i = 0; i <= 160; i++) {

      const angle =
        (i / 160) * Math.PI * 2;

      points.push(
        new THREE.Vector3(
          Math.cos(angle) * 5.8,
          0.96,
          Math.sin(angle) * 2.75
        )
      );

    }

    const lineGeometry =
      new THREE.BufferGeometry().setFromPoints(points);

    const line = new THREE.Line(
      lineGeometry,
      new THREE.LineBasicMaterial({
        color: "#a9c4a9",
        transparent: true,
        opacity: 0.52
      })
    );

    this.tableGroup.add(line);

    // Detalhe de acabamento

    const decorativePoints = [];

    for (let i = 0; i <= 160; i++) {

      const angle =
        (i / 160) * Math.PI * 2;

      decorativePoints.push(
        new THREE.Vector3(
          Math.cos(angle) * 6.25,
          1.01,
          Math.sin(angle) * 3.22
        )
      );

    }

    const decorativeLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(
        decorativePoints
      ),
      new THREE.LineBasicMaterial({
        color: "#76583a",
        transparent: true,
        opacity: 0.65
      })
    );

    this.tableGroup.add(decorativeLine);

    // Apoio de braços frontal

    this.scene.add(this.tableGroup);

  }

  /* =====================================
     COMMUNITY AREA
  ===================================== */

  _createCommunityArea() {

    this.communityGroup = new THREE.Group();

    this.communityGroup.position.set(
      0,
      1.12,
      -0.15
    );

    this.scene.add(this.communityGroup);

    // Posições das cinco cartas

    this.communityPositions = [];

    const spacing = 1.08;

    for (let i = 0; i < 5; i++) {

      this.communityPositions.push(
        new THREE.Vector3(
          (i - 2) * spacing,
          0,
          0
        )
      );

    }

  }

  /* =====================================
     PLAYER AREAS
  ===================================== */

  _createPlayerAreas() {

    this.playerGroups = [];

    for (let i = 0; i < 4; i++) {

      const group = new THREE.Group();

      group.position.copy(
        this.playerPositions[i]
      );

      this.scene.add(group);

      this.playerGroups.push(group);

      // Área de cartas

      const cardArea = new THREE.Mesh(
        new THREE.BoxGeometry(
          1.4,
          0.025,
          0.85
        ),
        new THREE.MeshStandardMaterial({
          color: "#0c4b35",
          roughness: 1,
          transparent: true,
          opacity: 0.5
        })
      );

      cardArea.position.y = 0.02;

      group.add(cardArea);

      // Pilhas de fichas

      const chipGroup = new THREE.Group();

      chipGroup.position.set(
        0,
        0.1,
        0.8
      );

      group.add(chipGroup);

      this.playerChipStacks.push(chipGroup);

    }

  }

  /* =====================================
     POT
  ===================================== */

  _createPot() {

    this.potGroup = new THREE.Group();

    this.potGroup.position.set(
      0,
      1.12,
      1.05
    );

    this.scene.add(this.potGroup);

    this.potChips = [];

  }

  /* =====================================
     DEALER BUTTON
  ===================================== */

  _createDealer() {

    const geometry = new THREE.CylinderGeometry(
      0.25,
      0.25,
      0.08,
      48
    );

    const material =
      new THREE.MeshStandardMaterial({
        map: createDealerTexture(),
        roughness: 0.45
      });

    this.dealer = new THREE.Mesh(
      geometry,
      [
        this.materials.gold,
        this.materials.gold,
        material,
        this.materials.gold,
        this.materials.gold,
        this.materials.gold
      ]
    );

    this.dealer.position.set(
      -4.7,
      1.04,
      1.8
    );

    this.dealer.castShadow = true;

    this.scene.add(this.dealer);

  }

  /* =====================================
     CREATE CARD
  ===================================== */

  createCard(card, faceUp = false) {

    const frontTexture = faceUp
      ? createCardFrontTexture(card)
      : this.materials.cardBack.map;

    const frontMaterial =
      new THREE.MeshStandardMaterial({
        map: frontTexture,
        roughness: 0.65
      });

    const backMaterial =
      this.materials.cardBack;

    const geometry = new THREE.BoxGeometry(
      0.82,
      0.035,
      1.16
    );

    // +X, -X, +Y, -Y, +Z, -Z
    const materials = [
      this.materials.cardSide,
      this.materials.cardSide,
      frontMaterial,
      backMaterial,
      this.materials.cardSide,
      this.materials.cardSide
    ];

    const mesh = new THREE.Mesh(
      geometry,
      materials
    );

    mesh.castShadow = true;
    mesh.receiveShadow = true;

    mesh.userData = {
      card,
      faceUp,
      frontMaterial,
      backMaterial
    };

    return mesh;

  }

  /* =====================================
     PLAYER CARDS
  ===================================== */

  setPlayerCards(cards) {

    this.playerCards.forEach(card => {

      this.scene.remove(card);
      card.geometry.dispose();

      if (card.userData.frontMaterial) {
        card.userData.frontMaterial.dispose();
      }

    });

    this.playerCards = [];

    if (!Array.isArray(cards)) return;

    cards.slice(0, 2).forEach((card, index) => {

      const mesh = this.createCard(card, true);

      mesh.position.set(
        -0.48 + index * 0.82,
        1.48,
        4.05
      );

      mesh.rotation.set(
        -0.13,
        index === 0 ? -0.13 : 0.13,
        index === 0 ? -0.08 : 0.08
      );

      this.scene.add(mesh);

      this.playerCards.push(mesh);

    });

  }

  /* =====================================
     COMMUNITY CARDS
  ===================================== */

  setCommunityCards(cards) {

    this.communityCards.forEach(card => {

      this.communityGroup.remove(card);
      card.geometry.dispose();

      if (card.userData.frontMaterial) {
        card.userData.frontMaterial.dispose();
      }

    });

    this.communityCards = [];

    if (!Array.isArray(cards)) return;

    cards.slice(0, 5).forEach((card, index) => {

      const mesh = this.createCard(card, true);

      mesh.position.copy(
        this.communityPositions[index]
      );

      mesh.position.y = 0.08;

      mesh.rotation.x = -Math.PI / 2;

      mesh.rotation.z = 0;

      this.communityGroup.add(mesh);

      this.communityCards.push(mesh);

    });

  }

  /* =====================================
     HIDDEN OPPONENT CARDS
  ===================================== */

  setOpponentCards(playerIndex, count = 2) {

    const group = this.playerGroups[playerIndex];

    if (!group || playerIndex === 3) return;

    const old = group.userData.cards || [];

    old.forEach(card => {

      group.remove(card);
      card.geometry.dispose();

    });

    group.userData.cards = [];

    for (let i = 0; i < count; i++) {

      const mesh = this.createCard({}, false);

      mesh.position.set(
        -0.44 + i * 0.88,
        0.1,
        -0.18
      );

      mesh.rotation.x = -Math.PI / 2;

      group.add(mesh);

      group.userData.cards.push(mesh);

    }

  }

  /* =====================================
     FLIP CARD
  ===================================== */

  flipCard(mesh, card) {

    if (!mesh) return;

    const startRotation = mesh.rotation.y;

    const duration = 500;
    const start = performance.now();

    const frontTexture = createCardFrontTexture(card);

    const frontMaterial =
      new THREE.MeshStandardMaterial({
        map: frontTexture,
        roughness: 0.65
      });

    const oldMaterial = mesh.material[2];

    const animateFlip = now => {

      const progress = Math.min(
        (now - start) / duration,
        1
      );

      const eased =
        progress < 0.5
          ? 2 * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 2) / 2;

      mesh.rotation.y =
        startRotation + eased * Math.PI;

      if (progress >= 0.5 && !mesh.userData.faceUp) {

        mesh.material[2] = frontMaterial;

        mesh.userData.faceUp = true;
        mesh.userData.card = card;

      }

      if (progress < 1) {

        requestAnimationFrame(animateFlip);

      } else {

        mesh.rotation.y = startRotation + Math.PI;

        if (oldMaterial && oldMaterial !== this.materials.cardBack) {
          oldMaterial.dispose();
        }

      }

    };

    requestAnimationFrame(animateFlip);

  }

  /* =====================================
     DEAL ANIMATION
  ===================================== */

  animateDeal(mesh, destination, duration = 650) {

    if (!mesh) return Promise.resolve();

    const startPosition = mesh.position.clone();

    const startRotation = mesh.rotation.clone();

    const endPosition = destination.clone();

    const startTime = performance.now();

    return new Promise(resolve => {

      const update = now => {

        const progress = Math.min(
          (now - startTime) / duration,
          1
        );

        const eased = 1 - Math.pow(1 - progress, 3);

        mesh.position.lerpVectors(
          startPosition,
          endPosition,
          eased
        );

        mesh.position.y +=
          Math.sin(progress * Math.PI) * 0.65;

        mesh.rotation.x =
          startRotation.x +
          Math.PI * 2 * eased;

        mesh.rotation.z =
          startRotation.z +
          Math.sin(progress * Math.PI) * 0.1;

        if (progress < 1) {

          requestAnimationFrame(update);

        } else {

          mesh.position.copy(endPosition);

          resolve();

        }

      };

      requestAnimationFrame(update);

    });

  }

  /* =====================================
     CHIP CREATION
  ===================================== */

  createChip(value) {

    const material =
      this.materials.chipMaterials[value] ||
      this.materials.chipMaterials[1];

    const geometry = new THREE.CylinderGeometry(
      0.22,
      0.22,
      0.09,
      32
    );

    const chip = new THREE.Mesh(
      geometry,
      [
        material,
        material,
        material
      ]
    );

    chip.castShadow = true;
    chip.receiveShadow = true;

    chip.userData.value = value;

    return chip;

  }

  /* =====================================
     CHIP STACKS
  ===================================== */

  setPlayerChips(playerIndex, values = []) {

    const group = this.playerChipStacks[playerIndex];

    if (!group) return;

    while (group.children.length > 0) {

      const child = group.children[0];

      group.remove(child);
      child.geometry.dispose();

    }

    values.forEach((item, index) => {

      const value = typeof item === "object"
        ? item.value
        : item;

      const amount = typeof item === "object"
        ? Math.min(item.count || 1, 30)
        : 1;

      for (let i = 0; i < amount; i++) {

        const chip = this.createChip(value);

        chip.position.set(
          (index - values.length / 2) * 0.48,
          0.045 + i * 0.09,
          0
        );

        group.add(chip);

      }

    });

  }

  /* =====================================
     POT CHIPS
  ===================================== */

  setPot(value) {

    if (!this.potGroup) return;

    this.potChips.forEach(chip => {

      this.potGroup.remove(chip);
      chip.geometry.dispose();

    });

    this.potChips = [];

    if (!value || value <= 0) return;

    const denominations = [
      { value: 500, amount: 500 },
      { value: 100, amount: 100 },
      { value: 25, amount: 25 },
      { value: 10, amount: 10 },
      { value: 1, amount: 1 }
    ];

    let remaining = Math.floor(value);

    const pieces = [];

    denominations.forEach(denomination => {

      const count = Math.min(
        Math.floor(remaining / denomination.amount),
        12
      );

      remaining -= count * denomination.amount;

      for (let i = 0; i < count; i++) {
        pieces.push(denomination.value);
      }

    });

    pieces.slice(0, 45).forEach((chip, index) => {

      const mesh = this.createChip(chip);

      const angle = index * 2.399;

      const radius = 0.18 + Math.floor(index / 12) * 0.15;

      mesh.position.set(
        Math.cos(angle) * radius,
        0.06 + Math.floor(index / 12) * 0.09,
        Math.sin(angle) * radius
      );

      this.potGroup.add(mesh);

      this.potChips.push(mesh);

    });

  }

  /* =====================================
     DEALER POSITION
  ===================================== */

  setDealer(playerIndex) {

    if (!this.dealer) return;

    const position = this.playerPositions[
      playerIndex % this.playerPositions.length
    ];

    this.dealer.position.set(
      position.x,
      1.06,
      position.z + 0.9
    );

  }

  /* =====================================
     PLAYER TURN
  ===================================== */

  setActivePlayer(playerIndex) {

    this.activePlayer = playerIndex;

  }

  /* =====================================
     ANIMATION OF CHIPS
  ===================================== */

  animateChipToPot(playerIndex, value) {

    const playerGroup = this.playerGroups[playerIndex];

    if (!playerGroup) return Promise.resolve();

    const chip = this.createChip(value);

    chip.position.copy(
      playerGroup.position
    );

    chip.position.y += 0.5;

    this.scene.add(chip);

    const destination = new THREE.Vector3(
      0,
      1.25,
      1.05
    );

    return this._moveObject(
      chip,
      destination,
      650
    ).then(() => {

      this.scene.remove(chip);
      chip.geometry.dispose();

    });

  }

  /* =====================================
     GENERIC OBJECT MOVEMENT
  ===================================== */

  _moveObject(object, destination, duration = 600) {

    const start = performance.now();

    const origin = object.position.clone();

    return new Promise(resolve => {

      const update = now => {

        const progress = Math.min(
          (now - start) / duration,
          1
        );

        const eased =
          1 - Math.pow(1 - progress, 3);

        object.position.lerpVectors(
          origin,
          destination,
          eased
        );

        object.position.y +=
          Math.sin(progress * Math.PI) * 0.5;

        if (progress < 1) {

          requestAnimationFrame(update);

        } else {

          object.position.copy(destination);
          resolve();

        }

      };

      requestAnimationFrame(update);

    });

  }

  /* =====================================
     MOUSE PARALLAX
  ===================================== */

  _bindEvents() {

    this.onMouseMove = event => {

      const rect =
        this.container.getBoundingClientRect();

      this.mouse.targetX =
        ((event.clientX - rect.left) / rect.width - 0.5) * 2;

      this.mouse.targetY =
        ((event.clientY - rect.top) / rect.height - 0.5) * 2;

    };

    this.onResize = () => {

      this.width = this.container.clientWidth || window.innerWidth;
      this.height = this.container.clientHeight || window.innerHeight;

      this.camera.aspect =
        this.width / this.height;

      this.camera.updateProjectionMatrix();

      this.renderer.setSize(
        this.width,
        this.height
      );

      this.renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, 1.7)
      );

    };

    this.container.addEventListener(
      "pointermove",
      this.onMouseMove
    );

    window.addEventListener(
      "resize",
      this.onResize
    );

  }

  /* =====================================
     MAIN ANIMATION LOOP
  ===================================== */

  animate() {

    if (!this.initialized && this.initialized !== false) {
      return;
    }

    this.animationFrame =
      requestAnimationFrame(() => this.animate());

    const elapsed = this.clock.getElapsedTime();

    // Parallax suave

    this.mouse.x +=
      (this.mouse.targetX - this.mouse.x) * 0.035;

    this.mouse.y +=
      (this.mouse.targetY - this.mouse.y) * 0.035;

    this.camera.position.x =
      this.cameraBasePosition.x +
      this.mouse.x * 0.32;

    this.camera.position.y =
      this.cameraBasePosition.y -
      this.mouse.y * 0.16;

    this.camera.lookAt(
      this.mouse.x * 0.15,
      0.8 - this.mouse.y * 0.08,
      0
    );

    // Movimento sutil do Dealer

    if (this.dealer) {

      this.dealer.position.y =
        1.06 + Math.sin(elapsed * 2) * 0.012;

    }

    // Movimento das fichas do pote

    if (this.potChips.length) {

      this.potChips.forEach((chip, index) => {

        chip.rotation.y =
          Math.sin(elapsed * 0.5 + index) * 0.025;

      });

    }

    this.renderer.render(
      this.scene,
      this.camera
    );

  }

  /* =====================================
     CLEANUP
  ===================================== */

  dispose() {

    cancelAnimationFrame(this.animationFrame);

    this.container.removeEventListener(
      "pointermove",
      this.onMouseMove
    );

    window.removeEventListener(
      "resize",
      this.onResize
    );

    this.scene.traverse(object => {

      if (object.geometry) {
        object.geometry.dispose();
      }

      if (object.material) {

        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];

        materials.forEach(material => {

          if (material.map) {
            material.map.dispose();
          }

          material.dispose();

        });

      }

    });

    this.renderer.dispose();

    this.renderer.domElement.remove();

  }

}
