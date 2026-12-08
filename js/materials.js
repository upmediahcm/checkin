import * as THREE from "three";

/**
 * Procedural PBR Texture & Material Library for UP MEDIA 3D Diorama
 */

function createCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export function createWoodTextures({
  baseColor = "#e8c49a",
  grainColor = "#d3a675",
  seamColor = "#b58656",
  plankRows = 8,
  plankCols = 4
} = {}) {
  const size = 512;
  const colorCanvas = createCanvas(size, size);
  const roughCanvas = createCanvas(size, size);
  const bumpCanvas = createCanvas(size, size);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  const rowH = size / plankRows;
  const colW = size / plankCols;

  for (let r = 0; r < plankRows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= plankCols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;

      // Subtle per-plank tone variation
      const shade = (Math.sin(r * 7.3 + c * 13.1) * 0.5 + 0.5) * 14 - 7;
      cCtx.fillStyle = baseColor;
      cCtx.fillRect(x, y, colW, rowH);
      cCtx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 255})` : `rgba(0,0,0,${-shade / 255})`;
      cCtx.fillRect(x, y, colW, rowH);

      // Roughness per plank (polished wood ~ 0.35 - 0.55)
      const rVal = Math.round(95 + (Math.sin(r * 3 + c * 5) * 0.5 + 0.5) * 35);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x, y, colW, rowH);

      bCtx.fillStyle = "#c8c8c8";
      bCtx.fillRect(x, y, colW, rowH);

      // Wood grain streaks
      cCtx.strokeStyle = grainColor;
      cCtx.globalAlpha = 0.28;
      cCtx.lineWidth = 1.5;
      for (let g = 0; g < 6; g++) {
        const gy = y + ((g + 0.5) / 6) * rowH;
        cCtx.beginPath();
        cCtx.moveTo(x, gy);
        cCtx.bezierCurveTo(x + colW * 0.3, gy + 3, x + colW * 0.7, gy - 3, x + colW, gy);
        cCtx.stroke();
      }
      cCtx.globalAlpha = 1;

      // Plank seams
      cCtx.strokeStyle = seamColor;
      cCtx.lineWidth = 2;
      cCtx.strokeRect(x, y, colW, rowH);

      bCtx.strokeStyle = "#404040";
      bCtx.lineWidth = 2.5;
      bCtx.strokeRect(x, y, colW, rowH);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 2);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);

  return { map, roughnessMap, bumpMap };
}

export function createGeometricRugTexture() {
  const size = 512;
  const c = createCanvas(size, size);
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#fff4e6";
  ctx.fillRect(0, 0, size, size);

  // Geometric diamonds
  const step = 64;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      ctx.fillStyle = (x / step + y / step) % 2 === 0 ? "#ffd8a8" : "#ffc9c9";
      ctx.beginPath();
      ctx.moveTo(x + step / 2, y + 6);
      ctx.lineTo(x + step - 6, y + step / 2);
      ctx.lineTo(x + step / 2, y + step - 6);
      ctx.lineTo(x + 6, y + step / 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Border
  ctx.strokeStyle = "#e8590c";
  ctx.lineWidth = 18;
  ctx.strokeRect(12, 12, size - 24, size - 24);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAsphaltTexture() {
  const size = 256;
  const c = createCanvas(size, size);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#373d47";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 45 + Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 2);
  return tex;
}

export function createGrassTexture() {
  const size = 256;
  const c = createCanvas(size, size);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#7ed99b";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.5 ? "#69c988" : "#96e6b0";
    ctx.fillRect(x, y, 3, 5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

export function createVideoTimelineTexture() {
  const c = createCanvas(512, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#181b24";
  ctx.fillRect(0, 0, 512, 256);

  // Preview window
  ctx.fillStyle = "#2b3040";
  ctx.fillRect(16, 14, 290, 130);
  const grad = ctx.createLinearGradient(16, 14, 306, 144);
  grad.addColorStop(0, "#ff6b9d");
  grad.addColorStop(1, "#6c5ce7");
  ctx.fillStyle = grad;
  ctx.fillRect(24, 22, 274, 114);

  // Inspector panel
  ctx.fillStyle = "#222633";
  ctx.fillRect(318, 14, 178, 130);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = "#485068";
    ctx.fillRect(328, 28 + i * 26, 150, 12);
  }

  // Timeline tracks
  const tracks = [
    { y: 158, color: "#00cec9", blocks: [[20, 120], [150, 180], [340, 140]] },
    { y: 186, color: "#ff7675", blocks: [[40, 160], [220, 110], [350, 110]] },
    { y: 214, color: "#fdcb6e", blocks: [[20, 250], [290, 180]] }
  ];
  for (const tr of tracks) {
    ctx.fillStyle = "#1e222d";
    ctx.fillRect(16, tr.y, 480, 22);
    ctx.fillStyle = tr.color;
    for (const [bx, bw] of tr.blocks) {
      ctx.fillRect(bx, tr.y + 3, bw, 16);
    }
  }

  // Playhead
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(210, 152, 3, 92);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let _contactShadowTex = null;
export function getContactShadowTexture() {
  if (_contactShadowTex) return _contactShadowTex;
  const size = 128;
  const c = createCanvas(size, size);
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(15, 20, 30, 0.42)");
  grad.addColorStop(0.55, "rgba(15, 20, 30, 0.18)");
  grad.addColorStop(1, "rgba(15, 20, 30, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  _contactShadowTex = new THREE.CanvasTexture(c);
  return _contactShadowTex;
}

export function createContactShadow(width = 1.2, depth = 1.2, opacity = 0.85) {
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  return mesh;
}

export function createTemperedGlassMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xdff6ff,
    transmission: 0.6,
    opacity: 1,
    transparent: true,
    roughness: 0.1,
    metalness: 0.0,
    ior: 1.5,
    thickness: 0.1
  });
}

let _softGlowTex = null;
export function getSoftGlowTexture() {
  if (_softGlowTex) return _softGlowTex;
  const size = 256;
  const c = createCanvas(size, size);
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
  grad.addColorStop(0, "rgba(255, 248, 214, 0.9)");
  grad.addColorStop(0.25, "rgba(255, 232, 155, 0.45)");
  grad.addColorStop(0.6, "rgba(255, 220, 120, 0.12)");
  grad.addColorStop(1, "rgba(255, 220, 120, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  _softGlowTex = new THREE.CanvasTexture(c);
  _softGlowTex.colorSpace = THREE.SRGBColorSpace;
  return _softGlowTex;
}

let _headlightPoolTex = null;
export function getSoftHeadlightPoolTexture() {
  if (_headlightPoolTex) return _headlightPoolTex;
  const w = 256;
  const h = 128;
  const c = createCanvas(w, h);
  const ctx = c.getContext("2d");
  // Soft elongated fan gradient projecting along +X
  const grad = ctx.createRadialGradient(24, 64, 4, 130, 64, 124);
  grad.addColorStop(0, "rgba(255, 250, 210, 0.72)");
  grad.addColorStop(0.35, "rgba(255, 240, 175, 0.34)");
  grad.addColorStop(0.75, "rgba(255, 230, 140, 0.08)");
  grad.addColorStop(1, "rgba(255, 230, 140, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(10, 56);
  ctx.lineTo(250, 4);
  ctx.lineTo(250, 124);
  ctx.lineTo(10, 72);
  ctx.closePath();
  ctx.fill();
  _headlightPoolTex = new THREE.CanvasTexture(c);
  _headlightPoolTex.colorSpace = THREE.SRGBColorSpace;
  return _headlightPoolTex;
}
