
import * as THREE from "three";

/* =========================================
   ROYAL FLUSH
   PROCEDURAL TEXTURE GENERATOR
========================================= */

const TEXTURE_SIZE = 1024;

function createCanvas(width = TEXTURE_SIZE, height = TEXTURE_SIZE) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function createTexture(canvas, repeat = false) {
  const texture = new THREE.CanvasTexture(canvas);

  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }

  return texture;
}

/* =========================================
   FELTRO VERDE
========================================= */

export function createFeltTexture() {
  const canvas = createCanvas(1024, 1024);
  const ctx = canvas.getContext("2d");

  const gradient = ctx.createRadialGradient(
    512, 512, 100,
    512, 512, 700
  );

  gradient.addColorStop(0, "#11714f");
  gradient.addColorStop(0.65, "#075b40");
  gradient.addColorStop(1, "#03452f");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 1024);

  // Ruído de tecido
  for (let i = 0; i < 85000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;

    const alpha = Math.random() * 0.075;

    ctx.fillStyle = Math.random() > 0.5
      ? `rgba(255,255,255,${alpha})`
      : `rgba(0,0,0,${alpha})`;

    ctx.fillRect(x, y, 1.4, 1.4);
  }

  // Fibras diagonais
  ctx.globalAlpha = 0.055;
  ctx.strokeStyle = "#d2e5d8";
  ctx.lineWidth = 1;

  for (let i = -1024; i < 2048; i += 7) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 1024, 1024);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;

  return createTexture(canvas, true);
}

/* =========================================
   VERSO DAS CARTAS
========================================= */

export function createCardBackTexture() {
  const canvas = createCanvas(512, 768);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#7d1719";
  ctx.fillRect(0, 0, 512, 768);

  // Moldura externa
  ctx.strokeStyle = "#e8d3b0";
  ctx.lineWidth = 15;
  ctx.strokeRect(18, 18, 476, 732);

  ctx.strokeStyle = "#c79d6a";
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, 448, 704);

  // Padrão geométrico
  ctx.save();

  ctx.beginPath();
  ctx.rect(43, 43, 426, 682);
  ctx.clip();

  for (let x = -512; x < 1024; x += 34) {
    for (let y = -512; y < 1200; y += 34) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);

      ctx.fillStyle = "#a52a2d";
      ctx.fillRect(-8, -8, 16, 16);

      ctx.strokeStyle = "#d8a878";
      ctx.lineWidth = 2;
      ctx.strokeRect(-13, -13, 26, 26);

      ctx.restore();
    }
  }

  ctx.restore();

  // Centro ornamental
  ctx.beginPath();
  ctx.arc(256, 384, 88, 0, Math.PI * 2);

  ctx.fillStyle = "#771719";
  ctx.fill();

  ctx.strokeStyle = "#e5c99c";
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = "#f2dfbb";
  ctx.font = "bold 64px Georgia";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("♛", 256, 384);

  return createTexture(canvas);
}

/* =========================================
   FRENTE DAS CARTAS
========================================= */

export function createCardFrontTexture(card) {
  const canvas = createCanvas(512, 768);
  const ctx = canvas.getContext("2d");

  const red = card.suit === "♥" || card.suit === "♦";

  const ink = red ? "#b92c31" : "#171b20";

  // Fundo
  ctx.fillStyle = "#f8f5eb";
  ctx.fillRect(0, 0, 512, 768);

  // Moldura
  ctx.strokeStyle = "#d4ccba";
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, 496, 752);

  // Cantos
  ctx.fillStyle = ink;
  ctx.textAlign = "center";

  ctx.font = "bold 73px Georgia";
  ctx.fillText(card.rank, 75, 96);

  ctx.font = "65px Georgia";
  ctx.fillText(card.suit, 75, 155);

  // Centro da carta
  if (["J", "Q", "K"].includes(card.rank)) {
    drawFaceCard(ctx, card.rank, ink);
  } else if (card.rank === "A") {
    ctx.font = "310px Georgia";
    ctx.fillText(card.suit, 256, 455);
  } else {
    drawPips(ctx, card);
  }

  // Índice inferior invertido
  ctx.save();
  ctx.translate(512, 768);
  ctx.rotate(Math.PI);

  ctx.fillStyle = ink;
  ctx.textAlign = "center";

  ctx.font = "bold 73px Georgia";
  ctx.fillText(card.rank, 75, 96);

  ctx.font = "65px Georgia";
  ctx.fillText(card.suit, 75, 155);

  ctx.restore();

  return createTexture(canvas);
}

/* =========================================
   DESENHO DAS FIGURAS
========================================= */

function drawFaceCard(ctx, rank, color) {
  const centerX = 256;
  const centerY = 390;

  ctx.save();

  // Moldura ornamental
  ctx.strokeStyle = "#c29a5b";
  ctx.lineWidth = 7;
  ctx.strokeRect(130, 190, 252, 390);

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(143, 203, 226, 364);

  // Fundo
  const bg = ctx.createLinearGradient(130, 190, 380, 580);

  bg.addColorStop(0, "#e7d8b4");
  bg.addColorStop(0.5, "#f4ebd5");
  bg.addColorStop(1, "#d7c49a");

  ctx.fillStyle = bg;
  ctx.fillRect(146, 206, 220, 358);

  // Figura estilizada
  ctx.fillStyle = color;

  ctx.beginPath();
  ctx.arc(centerX, 292, 57, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#e5b98a";

  ctx.beginPath();
  ctx.arc(centerX, 285, 37, 0, Math.PI * 2);
  ctx.fill();

  // Coroa
  ctx.fillStyle = "#d0a343";

  ctx.beginPath();
  ctx.moveTo(190, 239);
  ctx.lineTo(208, 195);
  ctx.lineTo(238, 225);
  ctx.lineTo(256, 183);
  ctx.lineTo(277, 225);
  ctx.lineTo(306, 195);
  ctx.lineTo(322, 239);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#73531d";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Corpo
  ctx.fillStyle = color;

  ctx.beginPath();
  ctx.moveTo(170, 530);
  ctx.lineTo(185, 370);
  ctx.lineTo(256, 345);
  ctx.lineTo(327, 370);
  ctx.lineTo(342, 530);
  ctx.closePath();
  ctx.fill();

  // Detalhes
  ctx.strokeStyle = "#d2aa5d";
  ctx.lineWidth = 7;

  ctx.beginPath();
  ctx.moveTo(256, 355);
  ctx.lineTo(256, 520);
  ctx.stroke();

  ctx.fillStyle = "#d6b35e";
  ctx.font = "bold 50px Georgia";
  ctx.textAlign = "center";
  ctx.fillText(rank, centerX, 470);

  // Ornamentos
  ctx.font = "35px Georgia";
  ctx.fillText("♛", centerX, 555);

  ctx.restore();
}

/* =========================================
   POSIÇÃO DOS NAIPES
========================================= */

function drawPips(ctx, card) {
  const value = Number(card.value);

  const positions = {
    2: [[256, 280], [256, 485]],

    3: [[256, 240], [256, 385], [256, 530]],

    4: [
      [180, 270], [330, 270],
      [180, 500], [330, 500]
    ],

    5: [
      [180, 270], [330, 270],
      [256, 385],
      [180, 500], [330, 500]
    ],

    6: [
      [180, 250], [330, 250],
      [180, 385], [330, 385],
      [180, 520], [330, 520]
    ],

    7: [
      [180, 240], [330, 240],
      [180, 365], [330, 365],
      [256, 430],
      [180, 520], [330, 520]
    ],

    8: [
      [180, 230], [330, 230],
      [180, 340], [330, 340],
      [180, 455], [330, 455],
      [180, 560], [330, 560]
    ],

    9: [
      [180, 220], [330, 220],
      [180, 320], [330, 320],
      [256, 390],
      [180, 480], [330, 480],
      [180, 580], [330, 580]
    ],

    10: [
      [180, 215], [330, 215],
      [180, 300], [330, 300],
      [180, 390], [330, 390],
      [180, 480], [330, 480],
      [180, 565], [330, 565]
    ]
  };

  ctx.fillStyle =
    card.suit === "♥" || card.suit === "♦"
      ? "#bd292e"
      : "#171b20";

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 63px Georgia";

  const points = positions[value] || [];

  points.forEach(([x, y]) => {
    ctx.fillText(card.suit, x, y);
  });
}

/* =========================================
   TEXTURA DAS FICHAS
========================================= */

const CHIP_COLORS = {
  1: "#b92e2e",
  10: "#2456a4",
  25: "#258451",
  100: "#242424",
  500: "#e9e7df"
};

export function createChipTexture(value) {
  const canvas = createCanvas(512, 512);
  const ctx = canvas.getContext("2d");

  const color = CHIP_COLORS[value] || "#b92e2e";

  const light = value === 500 ? "#242424" : "#ffffff";

  // Fundo
  ctx.clearRect(0, 0, 512, 512);

  // Disco
  ctx.beginPath();
  ctx.arc(256, 256, 245, 0, Math.PI * 2);

  ctx.fillStyle = color;
  ctx.fill();

  // Borda
  ctx.strokeStyle = "#d8c9a7";
  ctx.lineWidth = 14;
  ctx.stroke();

  // Anéis
  ctx.strokeStyle = light;
  ctx.lineWidth = 8;

  ctx.beginPath();
  ctx.arc(256, 256, 204, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 256, 153, 0, Math.PI * 2);
  ctx.stroke();

  // Marcas externas
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;

    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(angle);

    ctx.fillStyle = light;
    ctx.fillRect(-15, -238, 30, 50);

    ctx.restore();
  }

  // Valor
  ctx.fillStyle = light;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.font = "bold 112px Arial";
  ctx.fillText(String(value), 256, 255);

  ctx.font = "bold 25px Arial";
  ctx.fillText("ROYAL FLUSH", 256, 340);

  return createTexture(canvas);
}

/* =========================================
   TEXTURA DO DEALER
========================================= */

export function createDealerTexture() {
  const canvas = createCanvas(512, 512);
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, 512, 512);

  ctx.beginPath();
  ctx.arc(256, 256, 240, 0, Math.PI * 2);

  ctx.fillStyle = "#f0eadc";
  ctx.fill();

  ctx.strokeStyle = "#a58b5c";
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 256, 210, 0, Math.PI * 2);

  ctx.strokeStyle = "#bda579";
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = "#29251e";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.font = "bold 65px Georgia";
  ctx.fillText("D", 256, 220);

  ctx.font = "bold 48px Arial";
  ctx.fillText("DEALER", 256, 310);

  return createTexture(canvas);
}

/* =========================================
   EXPORTAÇÃO DE CORES
========================================= */

export const CHIP_COLORS_MAP = CHIP_COLORS;
