import * as THREE from "three";

/**
 * TextureFactory.js — 1024x1024 Procedural PBR Maps (map, roughnessMap, bumpMap)
 * & High-Res Nendoroid Anime Face / DaVinci Resolve Timeline Textures
 */

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function finalizePBR(colorCanvas, roughCanvas, bumpCanvas, repeatX = 3, repeatY = 2) {
  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);

  return { map, roughnessMap, bumpMap };
}

export function createOakWoodPBR(repeatX = 4, repeatY = 3) {
  const size = 1024;
  const cCan = makeCanvas(size, size);
  const rCan = makeCanvas(size, size);
  const bCan = makeCanvas(size, size);

  const cCtx = cCan.getContext("2d");
  const rCtx = rCan.getContext("2d");
  const bCtx = bCan.getContext("2d");

  const rows = 10;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;

      const tone = (Math.sin(r * 7.1 + c * 11.7) * 0.5 + 0.5) * 18 - 9;
      cCtx.fillStyle = "#d9b48a";
      cCtx.fillRect(x, y, colW, rowH);
      cCtx.fillStyle = tone > 0 ? `rgba(255,245,230,${tone / 255})` : `rgba(60,35,10,${-tone / 255})`;
      cCtx.fillRect(x, y, colW, rowH);

      const roughVal = Math.round(78 + (Math.sin(r * 4.2 + c * 9.1) * 0.5 + 0.5) * 30);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x, y, colW, rowH);

      bCtx.fillStyle = "#d4d4d4";
      bCtx.fillRect(x, y, colW, rowH);

      // Wood grain fibers
      for (let g = 0; g < 16; g++) {
        const gy = y + ((g + 0.4) / 16) * rowH;
        cCtx.strokeStyle = g % 3 === 0 ? "rgba(130, 88, 48, 0.25)" : "rgba(170, 125, 78, 0.18)";
        cCtx.lineWidth = g % 4 === 0 ? 2 : 1;
        cCtx.beginPath();
        cCtx.moveTo(x, gy);
        cCtx.bezierCurveTo(x + colW * 0.33, gy + Math.sin(g) * 4, x + colW * 0.66, gy - Math.cos(g) * 4, x + colW, gy);
        cCtx.stroke();

        bCtx.strokeStyle = "rgba(160,160,160,0.4)";
        bCtx.lineWidth = 1;
        bCtx.beginPath();
        bCtx.moveTo(x, gy);
        bCtx.lineTo(x + colW, gy);
        bCtx.stroke();
      }

      // Natural wood knots
      if ((r + c) % 3 === 0) {
        const kx = x + colW * (0.3 + ((r * 3) % 5) * 0.1);
        const ky = y + rowH * 0.5;
        cCtx.fillStyle = "rgba(105, 68, 34, 0.45)";
        cCtx.beginPath();
        cCtx.ellipse(kx, ky, 10, 5, 0.1, 0, Math.PI * 2);
        cCtx.fill();
      }

      // Plank seams
      cCtx.strokeStyle = "#9c7248";
      cCtx.lineWidth = 3;
      cCtx.strokeRect(x, y, colW, rowH);

      bCtx.strokeStyle = "#303030";
      bCtx.lineWidth = 4;
      bCtx.strokeRect(x, y, colW, rowH);
    }
  }

  return finalizePBR(cCan, rCan, bCan, repeatX, repeatY);
}

const _hairPbrCache = {};
export function createHairStrandPBR(hexColor = 0x2d3436) {
  const key = String(hexColor);
  if (_hairPbrCache[key]) return _hairPbrCache[key];

  const size = 512;
  const cCan = makeCanvas(size, size);
  const rCan = makeCanvas(size, size);
  const bCan = makeCanvas(size, size);

  const cCtx = cCan.getContext("2d");
  const rCtx = rCan.getContext("2d");
  const bCtx = bCan.getContext("2d");

  const baseCol = new THREE.Color(hexColor);
  const r = Math.round(baseCol.r * 255);
  const g = Math.round(baseCol.g * 255);
  const b = Math.round(baseCol.b * 255);

  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, `rgb(${Math.max(0, r - 28)},${Math.max(0, g - 28)},${Math.max(0, b - 28)})`);
  grad.addColorStop(0.45, `rgb(${r},${g},${b})`);
  grad.addColorStop(1, `rgb(${Math.max(0, r - 18)},${Math.max(0, g - 18)},${Math.max(0, b - 18)})`);
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "#686868";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Hundreds of fine directional hair fibers
  for (let i = 0; i < 420; i++) {
    const x = (i / 420) * size + (Math.sin(i * 19.3) * 1.8);
    const wave = Math.sin(i * 3.7) * 6;
    const isLight = i % 3 === 0;
    const isDark = i % 4 === 0;

    cCtx.strokeStyle = isLight
      ? `rgba(${Math.min(255, r + 52)},${Math.min(255, g + 52)},${Math.min(255, b + 52)},0.48)`
      : isDark
      ? `rgba(${Math.max(0, r - 48)},${Math.max(0, g - 48)},${Math.max(0, b - 48)},0.52)`
      : `rgba(${Math.min(255, r + 20)},${Math.min(255, g + 20)},${Math.min(255, b + 20)},0.3)`;
    cCtx.lineWidth = (i % 5 === 0) ? 2.2 : 1.1;
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.bezierCurveTo(x + wave, size * 0.33, x - wave, size * 0.66, x + wave * 0.4, size);
    cCtx.stroke();

    bCtx.strokeStyle = isLight ? "#c8c8c8" : "#3a3a3a";
    bCtx.lineWidth = 1.4;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.bezierCurveTo(x + wave, size * 0.33, x - wave, size * 0.66, x + wave * 0.4, size);
    bCtx.stroke();
  }

  // Soft anime hair sheen band
  const sheen = cCtx.createLinearGradient(0, size * 0.25, 0, size * 0.52);
  sheen.addColorStop(0, "rgba(255,255,255,0)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0.22)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  cCtx.fillStyle = sheen;
  cCtx.fillRect(0, size * 0.25, size, size * 0.27);

  const pbr = finalizePBR(cCan, rCan, bCan, 2, 1);
  _hairPbrCache[key] = pbr;
  return pbr;
}

export function createGrayTileFloorPBR(repeatX = 6, repeatY = 4) {
  const size = 1024;
  const cCan = makeCanvas(size, size);
  const rCan = makeCanvas(size, size);
  const bCan = makeCanvas(size, size);
  const cCtx = cCan.getContext("2d");
  const rCtx = rCan.getContext("2d");
  const bCtx = bCan.getContext("2d");

  const grid = 4;
  const tile = size / grid;
  for (let row = 0; row < grid; row++) {
    for (let col = 0; col < grid; col++) {
      const x = col * tile;
      const y = row * tile;
      const shade = 152 + Math.round(Math.sin(row * 5.7 + col * 9.3) * 8);
      cCtx.fillStyle = `rgb(${shade},${shade + 3},${shade + 7})`;
      cCtx.fillRect(x, y, tile, tile);

      rCtx.fillStyle = `rgb(${85 + ((row + col) % 2) * 14},${85 + ((row + col) % 2) * 14},${85 + ((row + col) % 2) * 14})`;
      rCtx.fillRect(x, y, tile, tile);
      bCtx.fillStyle = "#c8c8c8";
      bCtx.fillRect(x, y, tile, tile);

      // Subtle mineral terrazzo/concrete grain inside each gray tile
      for (let i = 0; i < 160; i++) {
        const gx = x + Math.random() * tile;
        const gy = y + Math.random() * tile;
        const d = Math.random() > 0.5 ? 20 : -18;
        cCtx.fillStyle = `rgba(${shade + d},${shade + d},${shade + d + 4},0.22)`;
        cCtx.fillRect(gx, gy, 3, 2);
      }
      // Subtle stone veins
      cCtx.strokeStyle = "rgba(255,255,255,0.12)";
      cCtx.lineWidth = 2;
      cCtx.beginPath();
      cCtx.moveTo(x + 12, y + tile * 0.3);
      cCtx.bezierCurveTo(x + tile * 0.4, y + tile * 0.22, x + tile * 0.65, y + tile * 0.65, x + tile - 10, y + tile * 0.55);
      cCtx.stroke();

      cCtx.strokeStyle = "#6c757d";
      cCtx.lineWidth = 4;
      cCtx.strokeRect(x, y, tile, tile);
      bCtx.strokeStyle = "#323232";
      bCtx.lineWidth = 5;
      bCtx.strokeRect(x, y, tile, tile);
    }
  }
  return finalizePBR(cCan, rCan, bCan, repeatX, repeatY);
}

export function createBossDarkGrayFloorPBR(repeatX = 3, repeatY = 3) {
  const size = 1024;
  const cCan = makeCanvas(size, size);
  const rCan = makeCanvas(size, size);
  const bCan = makeCanvas(size, size);
  const cCtx = cCan.getContext("2d");
  const rCtx = rCan.getContext("2d");
  const bCtx = bCan.getContext("2d");

  const grid = 4;
  const tile = size / grid;
  for (let row = 0; row < grid; row++) {
    for (let col = 0; col < grid; col++) {
      const x = col * tile;
      const y = row * tile;
      const shade = 56 + Math.round(Math.cos(row * 4.3 + col * 7.1) * 6);
      cCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
      cCtx.fillRect(x, y, tile, tile);
      rCtx.fillStyle = "#484848";
      rCtx.fillRect(x, y, tile, tile);
      bCtx.fillStyle = "#c8c8c8";
      bCtx.fillRect(x, y, tile, tile);

      // Brushed slate veins
      for (let v = 0; v < 5; v++) {
        cCtx.strokeStyle = v % 2 === 0 ? "rgba(180,190,205,0.1)" : "rgba(20,22,26,0.28)";
        cCtx.lineWidth = 2;
        cCtx.beginPath();
        cCtx.moveTo(x, y + (v + 0.5) * (tile / 5));
        cCtx.bezierCurveTo(x + tile * 0.35, y + v * 40 + 25, x + tile * 0.7, y + v * 35, x + tile, y + (v + 0.3) * (tile / 5));
        cCtx.stroke();
      }
      cCtx.strokeStyle = "#1f242b";
      cCtx.lineWidth = 5;
      cCtx.strokeRect(x, y, tile, tile);
      bCtx.strokeStyle = "#222222";
      bCtx.lineWidth = 5;
      bCtx.strokeRect(x, y, tile, tile);
    }
  }
  return finalizePBR(cCan, rCan, bCan, repeatX, repeatY);
}

export function createPlushFurRugPBR() {
  const size = 1024;
  const cCan = makeCanvas(size, size);
  const rCan = makeCanvas(size, size);
  const bCan = makeCanvas(size, size);
  const cCtx = cCan.getContext("2d");
  const rCtx = rCan.getContext("2d");
  const bCtx = bCan.getContext("2d");

  // Warm charcoal-taupe luxury plush fur base
  cCtx.fillStyle = "#5a5e66";
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#dcdcdc";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#7a7a7a";
  bCtx.fillRect(0, 0, size, size);

  // Subtle woven outer border
  cCtx.strokeStyle = "#3f434a";
  cCtx.lineWidth = 28;
  cCtx.strokeRect(14, 14, size - 28, size - 28);

  // Thousands of soft plush fur tufts for realistic shaggy rug look
  for (let i = 0; i < 16000; i++) {
    const x = 18 + Math.random() * (size - 36);
    const y = 18 + Math.random() * (size - 36);
    const len = 8 + Math.random() * 14;
    const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
    const tone = 72 + Math.floor(Math.random() * 78);

    cCtx.strokeStyle = `rgba(${tone},${tone + 2},${tone + 6},0.65)`;
    cCtx.lineWidth = 2.2;
    cCtx.lineCap = "round";
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    cCtx.stroke();

    const bv = 90 + Math.floor(Math.random() * 145);
    bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.lineWidth = 2.4;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bCtx.stroke();
  }

  return finalizePBR(cCan, rCan, bCan, 1, 1);
}

export function createWalnutWoodPBR() {
  const size = 1024;
  const cCan = makeCanvas(size, size);
  const rCan = makeCanvas(size, size);
  const bCan = makeCanvas(size, size);
  const cCtx = cCan.getContext("2d");
  const rCtx = rCan.getContext("2d");
  const bCtx = bCan.getContext("2d");

  cCtx.fillStyle = "#5c3a24";
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#5a5a5a";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#c8c8c8";
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 140; i++) {
    const y = (i / 140) * size;
    cCtx.strokeStyle = i % 2 === 0 ? "rgba(38, 22, 12, 0.35)" : "rgba(110, 72, 46, 0.22)";
    cCtx.lineWidth = 3;
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.bezierCurveTo(size * 0.3, y + Math.sin(i) * 8, size * 0.7, y - Math.cos(i) * 8, size, y);
    cCtx.stroke();
  }

  return finalizePBR(cCan, rCan, bCan, 1, 1);
}

export function createPlasterWallPBR() {
  const size = 1024;
  const cCan = makeCanvas(size, size);
  const rCan = makeCanvas(size, size);
  const bCan = makeCanvas(size, size);
  const cCtx = cCan.getContext("2d");
  const rCtx = rCan.getContext("2d");
  const bCtx = bCan.getContext("2d");

  cCtx.fillStyle = "#f4f1ea";
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#b8b8b8";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 115 + Math.floor(Math.random() * 35);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 3, 3);
    cCtx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.03)";
    cCtx.fillRect(x, y, 3, 3);
  }

  return finalizePBR(cCan, rCan, bCan, 4, 1);
}

export function createAsphaltPBR() {
  const size = 1024;
  const cCan = makeCanvas(size, size);
  const rCan = makeCanvas(size, size);
  const bCan = makeCanvas(size, size);
  const cCtx = cCan.getContext("2d");
  const rCtx = rCan.getContext("2d");
  const bCtx = bCan.getContext("2d");

  cCtx.fillStyle = "#2d3138";
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#d2d2d2";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 45000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 30 + Math.floor(Math.random() * 55);
    cCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    cCtx.fillRect(x, y, 2.5, 2.5);
    const bv = 80 + Math.floor(Math.random() * 90);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2.5, 2.5);
  }

  return finalizePBR(cCan, rCan, bCan, 6, 1.5);
}

export function createGraniteSidewalkPBR() {
  const size = 1024;
  const cCan = makeCanvas(size, size);
  const rCan = makeCanvas(size, size);
  const bCan = makeCanvas(size, size);
  const cCtx = cCan.getContext("2d");
  const rCtx = rCan.getContext("2d");
  const bCtx = bCan.getContext("2d");

  cCtx.fillStyle = "#cfd4da";
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#969696";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#d0d0d0";
  bCtx.fillRect(0, 0, size, size);

  const tiles = 8;
  const step = size / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      const shade = 200 + ((r * 7 + c * 13) % 24) - 12;
      cCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      cCtx.fillRect(c * step + 3, r * step + 3, step - 6, step - 6);

      cCtx.strokeStyle = "#868e96";
      cCtx.lineWidth = 4;
      cCtx.strokeRect(c * step, r * step, step, step);

      bCtx.strokeStyle = "#353535";
      bCtx.lineWidth = 5;
      bCtx.strokeRect(c * step, r * step, step, step);
    }
  }

  // Granite speckles
  for (let i = 0; i < 15000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    cCtx.fillStyle = Math.random() > 0.5 ? "rgba(60,60,60,0.18)" : "rgba(255,255,255,0.22)";
    cCtx.fillRect(x, y, 2, 2);
  }

  return finalizePBR(cCan, rCan, bCan, 8, 1);
}

export function createGrassPBR(repeatX = 6, repeatY = 5) {
  const size = 1024;
  const cCan = makeCanvas(size, size);
  const rCan = makeCanvas(size, size);
  const bCan = makeCanvas(size, size);
  const cCtx = cCan.getContext("2d");
  const rCtx = rCan.getContext("2d");
  const bCtx = bCan.getContext("2d");

  // Base lush lawn with subtle mowing stripes
  cCtx.fillStyle = "#6cc268";
  cCtx.fillRect(0, 0, size, size);
  const stripeW = size / 8;
  for (let s = 0; s < 8; s++) {
    if (s % 2 === 0) {
      cCtx.fillStyle = "rgba(255,255,255,0.05)";
      cCtx.fillRect(s * stripeW, 0, stripeW, size);
    }
  }

  rCtx.fillStyle = "#c8c8c8";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#787878";
  bCtx.fillRect(0, 0, size, size);

  // Clover & moss patches
  for (let p = 0; p < 120; p++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const pr = 18 + Math.random() * 42;
    cCtx.fillStyle = p % 2 === 0 ? "rgba(62, 138, 68, 0.22)" : "rgba(148, 216, 114, 0.22)";
    cCtx.beginPath();
    cCtx.arc(px, py, pr, 0, Math.PI * 2);
    cCtx.fill();
  }

  // 28,000 crisp grass blades + bump strokes
  for (let i = 0; i < 28000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 5 + Math.random() * 9;
    const tilt = (Math.random() - 0.5) * 4;
    const gShade = i % 3 === 0 ? "#4ba34c" : i % 3 === 1 ? "#83d673" : "#5bb358";
    cCtx.strokeStyle = gShade;
    cCtx.lineWidth = 1.6;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + tilt, y - len);
    cCtx.stroke();

    const bv = 130 + (i % 80);
    bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.lineWidth = 1.6;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + tilt, y - len);
    bCtx.stroke();
  }

  // Tiny scattered white & yellow wildflowers
  for (let f = 0; f < 90; f++) {
    const fx = Math.random() * size;
    const fy = Math.random() * size;
    cCtx.fillStyle = f % 2 === 0 ? "#fff9db" : "#ffe066";
    cCtx.beginPath();
    cCtx.arc(fx, fy, 2.2, 0, Math.PI * 2);
    cCtx.fill();
  }

  return finalizePBR(cCan, rCan, bCan, repeatX, repeatY);
}

export function createDaVinciTimelineTexture() {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#14161e";
  ctx.fillRect(0, 0, 1024, 512);

  // Top menu bar
  ctx.fillStyle = "#1e212b";
  ctx.fillRect(0, 0, 1024, 32);
  ctx.fillStyle = "#adb5bd";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText("DaVinci Resolve Studio  —  UP_MEDIA_TVC_FINAL.drp", 20, 21);

  // Media pool + Preview
  ctx.fillStyle = "#1c1f29";
  ctx.fillRect(16, 46, 220, 240);
  ctx.fillStyle = "#262a36";
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(28 + (i % 2) * 100, 60 + Math.floor(i / 2) * 70, 90, 56);
  }

  // Video Preview Window
  const grad = ctx.createLinearGradient(256, 46, 740, 286);
  grad.addColorStop(0, "#ff6b9d");
  grad.addColorStop(0.5, "#845ef7");
  grad.addColorStop(1, "#339af0");
  ctx.fillStyle = grad;
  ctx.fillRect(256, 46, 484, 240);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = "900 30px sans-serif";
  ctx.fillText("UP MEDIA", 425, 175);

  // Color Wheels Panel
  ctx.fillStyle = "#1c1f29";
  ctx.fillRect(756, 46, 252, 240);
  for (let w = 0; w < 3; w++) {
    const cx = 810 + (w % 2) * 120;
    const cy = 110 + Math.floor(w / 2) * 110;
    ctx.strokeStyle = w === 0 ? "#ff6b6b" : w === 1 ? "#51cf66" : "#339af0";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Multi-track Timeline & Audio Waveforms
  const tracks = [
    { y: 310, color: "#339af0", label: "V2", segs: [[80, 220], [340, 280], [660, 240]] },
    { y: 356, color: "#cc5de8", label: "V1", segs: [[40, 380], [430, 520]] },
    { y: 402, color: "#20c997", label: "A1", segs: [[40, 910]], wave: true },
    { y: 448, color: "#fcc419", label: "A2", segs: [[120, 740]], wave: true }
  ];

  for (const tr of tracks) {
    ctx.fillStyle = "#1b1e26";
    ctx.fillRect(16, tr.y, 992, 38);
    ctx.fillStyle = "#868e96";
    ctx.font = "bold 14px monospace";
    ctx.fillText(tr.label, 24, tr.y + 24);

    for (const [sx, sw] of tr.segs) {
      ctx.fillStyle = tr.color;
      ctx.fillRect(sx, tr.y + 4, sw, 30);
      if (tr.wave) {
        ctx.strokeStyle = "rgba(0,0,0,0.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let wx = sx; wx < sx + sw; wx += 4) {
          const amp = (Math.sin(wx * 0.17) * 0.5 + 0.5) * 12;
          ctx.moveTo(wx, tr.y + 19 - amp);
          ctx.lineTo(wx, tr.y + 19 + amp);
        }
        ctx.stroke();
      }
    }
  }

  // Red Playhead
  ctx.fillStyle = "#ff4757";
  ctx.fillRect(490, 298, 3, 200);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _faceTexCache = {};
export function getNendoroidFaceTexture(expression = "happy") {
  if (_faceTexCache[expression]) return _faceTexCache[expression];

  const size = 1024;
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");

  // Porcelain anime skin base with subtle cheek/forehead warmth
  ctx.fillStyle = "#ffe5d4";
  ctx.fillRect(0, 0, size, size);

  const drawEye = (cx, cy, isLeft) => {
    if (expression === "dizzy") {
      ctx.strokeStyle = "#2d3436";
      ctx.lineWidth = 14;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 6; a += 0.2) {
        const rad = a * 3.8;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      return;
    }

    // Soft upper eyelid shadow
    ctx.fillStyle = "rgba(214, 138, 114, 0.28)";
    ctx.beginPath();
    ctx.ellipse(cx, cy - 12, 72, 76, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();

    // White sclera
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 66, 74, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich 3D-style Anime Iris with deep limbal ring + amber/brown gradient
    const irisGrad = ctx.createLinearGradient(cx, cy - 64, cx, cy + 64);
    irisGrad.addColorStop(0, "#1d0c04");
    irisGrad.addColorStop(0.45, "#5c2d12");
    irisGrad.addColorStop(0.85, "#a85c2a");
    irisGrad.addColorStop(1, "#d98c4a");
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 52, 62, 0, 0, Math.PI * 2);
    ctx.fill();

    // Outer limbal ring
    ctx.strokeStyle = "#1a0a04";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 52, 62, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Deep glossy pupil
    ctx.fillStyle = "#120703";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 24, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lower iris crescent glow
    ctx.strokeStyle = "rgba(255, 224, 178, 0.65)";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 38, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();

    // Signature anime catchlights (large + medium + sparkle)
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx - 18, cy - 24, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 18, cy + 24, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 22, cy - 18, 5, 0, Math.PI * 2);
    ctx.fill();

    // Thick curved upper eyelash + outer lash wings
    ctx.strokeStyle = "#1b1626";
    ctx.lineWidth = 16;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 70, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx + (isLeft ? -62 : 62), cy - 14);
    ctx.lineTo(cx + (isLeft ? -82 : 82), cy - 30);
    ctx.stroke();
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx + (isLeft ? -56 : 56), cy - 30);
    ctx.lineTo(cx + (isLeft ? -72 : 72), cy - 48);
    ctx.stroke();

    // Subtle lower lash arc
    ctx.strokeStyle = "rgba(45, 36, 56, 0.45)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 68, Math.PI * 0.22, Math.PI * 0.78);
    ctx.stroke();

    // Delicate double-eyelid crease
    ctx.strokeStyle = "rgba(186, 118, 96, 0.48)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 82, Math.PI * 1.22, Math.PI * 1.78);
    ctx.stroke();
  };

  drawEye(384, 512, true);
  drawEye(640, 512, false);

  // Expressive eyebrows
  ctx.strokeStyle = "#3f2a1d";
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(384, 428, 52, Math.PI * 1.2, Math.PI * 1.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(640, 428, 52, Math.PI * 1.2, Math.PI * 1.8);
  ctx.stroke();

  // Subtle cute nose bridge shadow around center (512, 566)
  ctx.fillStyle = "rgba(224, 148, 124, 0.4)";
  ctx.beginPath();
  ctx.ellipse(512, 570, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft anime cheek blush + 2 cute diagonal blush strokes
  for (const bx of [324, 700]) {
    const blush = ctx.createRadialGradient(bx, 608, 6, bx, 608, 58);
    blush.addColorStop(0, "rgba(255, 118, 145, 0.62)");
    blush.addColorStop(1, "rgba(255, 118, 145, 0)");
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(bx, 608, 58, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(bx - 16, 600);
    ctx.lineTo(bx - 6, 616);
    ctx.moveTo(bx + 2, 598);
    ctx.lineTo(bx + 12, 614);
    ctx.stroke();
  }

  // Expressive smiling mouth
  if (expression === "dizzy") {
    ctx.strokeStyle = "#c0392b";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(468, 662);
    ctx.quadraticCurveTo(490, 638, 512, 662);
    ctx.quadraticCurveTo(534, 686, 556, 662);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#f27c7c";
    ctx.beginPath();
    ctx.ellipse(512, 654, 42, 20, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(512, 650, 28, 9, 0, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = "#c94c5a";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(512, 652, 42, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _faceTexCache[expression] = tex;
  return tex;
}
