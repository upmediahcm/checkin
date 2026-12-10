import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { createChibiMesh } from "./chibi.js?v=20261209_9";
import { CHIBI_PRESETS, store } from "./store.js?v=20261209_9";
import { createContactShadow, createGeometricRugTexture, getSoftGlowTexture } from "./materials.js";
import {
  createAsphaltPBR,
  createBossDarkGrayFloorPBR,
  createGraniteSidewalkPBR,
  createGrassPBR,
  createGrayTileFloorPBR,
  createOakWoodPBR,
  createPlasterWallPBR,
  createPlushFurRugPBR,
  createWalnutWoodPBR
} from "./TextureFactory.js?v=3";
import {
  createAputureSoftboxLight,
  createOfficeMicroDetails,
  createProWorkstation,
  createResourceRoomProps,
  createStudioCameraRig
} from "./propsFactory.js";
import { SaigonCityEnvironment } from "./cityEnvironment.js?v=20261210_2";

const GRID_STEP = 1.8;

function makeSignTexture(bgColor, textColor, title, subtitle = "") {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = textColor;
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 120px Nunito, sans-serif";
  ctx.fillText(title, canvas.width / 2, subtitle ? 124 : canvas.height / 2);

  if (subtitle) {
    ctx.font = "800 46px Nunito, sans-serif";
    ctx.fillStyle = "#dfe6e9";
    ctx.fillText(subtitle, canvas.width / 2, 236);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class Office3DScene {
  constructor(container, labelsContainer, tooltipEl, callbacks) {
    this.container = container;
    this.labelsContainer = labelsContainer;
    this.tooltipEl = tooltipEl;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcde7ff);
    // Zero fog around UP MEDIA & nearby city (<118m from camera); gentle mist only on far horizon (118m-240m)
    this.scene.fog = new THREE.Fog(0xdbeafe, 118, 240);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.interactives = [];
    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.dynamicGroup);

    this.chibiActors = new Map();
    this.chibiHitboxes = [];
    this.activeInteractions = [];
    this.officePropMap = new Map();
    this.draggingObject = null;
    this.selectedDragRoot = null;
    this.selectedHighlightBox = null;
    this.lowQualityMode = false;
    this.roomLabels = [];
    this.serverLeds = [];
    this.streetLampLights = [];
    this.clouds = [];
    this.buildMode = false;
    this.buildGridHelper = null;
    this.buildPlane = null;
    this.hoverMarker = null;

    this.clock = new THREE.Clock();
    this.initRendererAndCamera();
    this.initLightsAndEnv();
    this.initPostProcessing();
    this.buildDioramaBaseAndOutside();
    this.buildStaticOffice();
    this.buildStudioAndResourceProps();
    this.cityEnv = new SaigonCityEnvironment(this.scene);
    this.initCloudGobo();
    this.buildBuildModeHelpers();
    this.bindEvents();
    this.animate();
  }

  initRendererAndCamera() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / h;
    const frustum = 14.5;

    this.frustum = frustum;
    this.camera = new THREE.OrthographicCamera(
      -frustum * aspect,
      frustum * aspect,
      frustum,
      -frustum,
      -120,
      320
    );
    this.camera.position.set(24, 22, 24);
    this.camera.lookAt(0, 0, 1.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance"
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.5, 1.5);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minZoom = 0.4;
    this.controls.maxZoom = 15.0;
    this.controls.minPolarAngle = Math.PI / 7;
    this.controls.maxPolarAngle = Math.PI / 2.35;
    this.controls.enablePan = true;
    this.controls.update();
  }

  initLightsAndEnv() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.25; // Keep ambient fill low for crisp 3D light/shadow contrast
    pmrem.dispose();

    // 3-Point Dynamic Lighting
    this.hemiLight = new THREE.HemisphereLight(0xfffaf4, 0x4b5563, 0.28);
    this.scene.add(this.hemiLight);

    // Key Sun Light with 4096x4096 sharp shadows
    this.sunLight = new THREE.DirectionalLight(0xfff2d6, 2.2);
    this.sunLight.position.set(22, 24, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 4096;
    this.sunLight.shadow.mapSize.height = 4096;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 85;
    const d = 26;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0003;
    this.scene.add(this.sunLight);

    // Subtle Cool Rim Light
    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.22);
    this.rimLight.position.set(-20, 12, -16);
    this.scene.add(this.rimLight);
  }

  updateSunByClock(elapsed) {
    if (!this.sunLight) return;
    const now = store.getCurrentNow();
    const hour = now.getHours() + now.getMinutes() / 60;

    // Cloud cover cycle: smoothly alternates between bright sunny moments and soft cloud-covered moments
    const cloudClear = 0.5 + 0.5 * Math.sin(elapsed * 0.28 + Math.sin(elapsed * 0.11) * 1.4);

    let sunX = 24;
    let sunY = 24;
    let sunZ = 16;
    let baseSun = 2.2;
    let sunColor = 0xfff2d6;
    let skyColor = 0xcde7ff;
    let baseHemi = 0.28;

    if (hour >= 6 && hour < 10.5) {
      // Morning sun from East
      const k = (hour - 6) / 4.5;
      sunX = 28 - k * 14;
      sunY = 16 + k * 12;
      sunZ = 18;
      baseSun = 2.25;
      sunColor = 0xfff0cc;
      skyColor = 0xcde7ff;
    } else if (hour >= 10.5 && hour < 14.5) {
      // Bright Noon sun
      const k = (hour - 10.5) / 4;
      sunX = 14 - k * 28;
      sunY = 30;
      sunZ = 12;
      baseSun = 2.45;
      sunColor = 0xffffff;
      skyColor = 0xbfe2ff;
    } else if (hour >= 14.5 && hour < 17.8) {
      // Warm Golden Afternoon sun from West
      const k = (hour - 14.5) / 3.3;
      sunX = -14 - k * 16;
      sunY = 26 - k * 12;
      sunZ = 14;
      baseSun = 2.1;
      sunColor = 0xffcf99;
      skyColor = 0xf4d3b8;
    } else {
      // Evening / Night moonlight
      sunX = -18;
      sunY = 22;
      sunZ = -12;
      baseSun = 0.65;
      sunColor = 0x8fa8ff;
      skyColor = 0x1e293b;
      baseHemi = 0.18;
    }

    const isNight = hour < 6 || hour >= 17.8;
    this.cityEnv?.setNightMode(isNight);
    for (const sl of this.streetLampLights) {
      sl.light.intensity = isNight ? 2.6 : 0;
      sl.bulbMat.emissiveIntensity = isNight ? 2.4 : 0.4;
      if (sl.halo) sl.halo.visible = isNight;
    }

    this.sunLight.position.set(sunX, sunY, sunZ);
    this.sunLight.color.setHex(sunColor);
    this.sunLight.intensity = baseSun * (0.58 + 0.48 * cloudClear);
    this.hemiLight.intensity = baseHemi * (0.75 + 0.35 * cloudClear);
    this.scene.background.setHex(skyColor);
    if (this.scene.fog) this.scene.fog.color.setHex(skyColor);
  }

  initCloudGobo() {
    // 512x512 Soft Cloud Shadow Gobo Texture
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 512, 512);

    // Soft dark patches act as cloud shadows (alphaMap / alphaTest)
    const blobs = [
      [120, 140, 85], [180, 130, 70], [360, 290, 95], [420, 310, 65], [220, 400, 75]
    ];
    for (const [bx, by, br] of blobs) {
      const grad = ctx.createRadialGradient(bx, by, 10, bx, by, br);
      grad.addColorStop(0, "rgba(0,0,0,0.95)");
      grad.addColorStop(0.6, "rgba(0,0,0,0.4)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    const cloudTex = new THREE.CanvasTexture(c);
    cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
    cloudTex.repeat.set(2, 2);

    const goboMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false
    });
    this.cloudGobo = new THREE.Mesh(new THREE.PlaneGeometry(52, 52), goboMat);
    this.cloudGobo.rotation.x = -Math.PI / 2;
    this.cloudGobo.position.set(0, 20, 4);
    this.cloudGobo.castShadow = true;
    this.cloudGobo.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      alphaMap: cloudTex,
      alphaTest: 0.5
    });
    this.cloudTex = cloudTex;
    this.scene.add(this.cloudGobo);

    // Realistic Volumetric Layered 3D Game Clouds (sunlit white tops + soft cool-blue shaded undersides)
    const cloudTopMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      emissive: 0xffffff,
      emissiveIntensity: 0.12,
      transparent: true,
      opacity: 0.92
    });
    const cloudUnderMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.95,
      transparent: true,
      opacity: 0.85
    });
    for (let i = 0; i < 6; i++) {
      const cGrp = new THREE.Group();
      const puffs = [
        [0, 0.55, 0, 1.5, 1.5, 0.9, 1.2, true],
        [-1.3, 0.25, 0.3, 1.25, 1.3, 0.75, 1.1, true],
        [1.35, 0.3, -0.2, 1.3, 1.3, 0.78, 1.1, true],
        [-0.6, 0.85, -0.25, 1.1, 1.1, 0.8, 1.0, true],
        [0.65, 0.75, 0.25, 1.05, 1.1, 0.75, 1.0, true],
        [-2.2, -0.05, 0.1, 0.95, 1.2, 0.55, 0.9, false],
        [2.2, -0.05, -0.1, 0.9, 1.2, 0.55, 0.9, false],
        [0, -0.15, 0, 1.8, 1.6, 0.45, 1.3, false]
      ];
      for (const [px, py, pz, pr, sx, sy, sz, isTop] of puffs) {
        const puff = new THREE.Mesh(
          new THREE.DodecahedronGeometry(pr, 2),
          isTop ? cloudTopMat : cloudUnderMat
        );
        puff.scale.set(sx, sy, sz);
        puff.position.set(px, py, pz);
        cGrp.add(puff);
      }
      cGrp.position.set(-42 + i * 16, 21.5 + (i % 2) * 2.2, -16 + (i % 3) * 14);
      this.scene.add(cGrp);
      this.clouds.push({ grp: cGrp, speed: 1.0 + (i % 3) * 0.35 });
    }
  }

  initPostProcessing() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.16, 0.65, 0.88);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  buildDioramaBaseAndOutside() {
    // Detailed 1024x1024 PBR Grass Lawn & Expansive Continuous Urban Ground (520x520 so map never floats)
    const outerGrassPBR = createGrassPBR(64, 64);
    const groundMat = new THREE.MeshStandardMaterial({
      map: outerGrassPBR.map,
      roughnessMap: outerGrassPBR.roughnessMap,
      bumpMap: outerGrassPBR.bumpMap,
      bumpScale: 0.02,
      roughness: 0.9
    });
    const worldGround = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), groundMat);
    worldGround.rotation.x = -Math.PI / 2;
    worldGround.position.y = -0.06;
    worldGround.receiveShadow = true;
    this.scene.add(worldGround);

    const slabW = 44;
    const slabD = 26;

    const companyGrassPBR = createGrassPBR(7, 5);
    const grass = new THREE.Mesh(
      new THREE.BoxGeometry(slabW, 0.14, slabD),
      new THREE.MeshStandardMaterial({
        map: companyGrassPBR.map,
        roughnessMap: companyGrassPBR.roughnessMap,
        bumpMap: companyGrassPBR.bumpMap,
        bumpScale: 0.025,
        roughness: 0.88
      })
    );
    grass.position.set(0, -0.04, -1.5);
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Grand 28m Wide Boulevard (extended 380m) + 2 Cross-Streets (extended 380m)
    const asphaltPBR = createAsphaltPBR();
    asphaltPBR.map.repeat.set(56, 4.5);
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltPBR.map,
      roughnessMap: asphaltPBR.roughnessMap,
      bumpMap: asphaltPBR.bumpMap,
      bumpScale: 0.02,
      roughness: 0.86
    });

    const road = new THREE.Mesh(new THREE.BoxGeometry(380, 0.1, 28.0), roadMat);
    road.position.set(0, 0.02, 24.0);
    road.receiveShadow = true;
    this.scene.add(road);

    for (const cx of [-27, 27]) {
      const crossRoad = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.095, 380), roadMat);
      crossRoad.position.set(cx, 0.015, 12);
      crossRoad.receiveShadow = true;
      this.scene.add(crossRoad);
    }

    // Double yellow center divider + green median strip + dashed white lane lines across 28m boulevard
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfcc419, roughness: 0.75 });
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.78 });
    for (const yz of [23.85, 24.15]) {
      const centerLine = new THREE.Mesh(new THREE.BoxGeometry(340, 0.02, 0.12), yellowMat);
      centerLine.position.set(0, 0.08, yz);
      this.scene.add(centerLine);
    }
    for (let x = -170; x <= 170; x += 3.6) {
      if (Math.abs(Math.abs(x) - 27) < 5.2) continue;
      for (const lz of [14.5, 19.2, 28.8, 33.5]) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.02, 0.16), dashMat);
        dash.position.set(x, 0.08, lz);
        this.scene.add(dash);
      }
    }

    // Granite Tile Sidewalk (1024x1024 PBR maps)
    const granitePBR = createGraniteSidewalkPBR();
    const sidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.14, 2.2),
      new THREE.MeshStandardMaterial({
        map: granitePBR.map,
        roughnessMap: granitePBR.roughnessMap,
        bumpMap: granitePBR.bumpMap,
        bumpScale: 0.015,
        roughness: 0.55
      })
    );
    sidewalk.position.set(0, 0.03, 9.0);
    sidewalk.receiveShadow = true;
    this.scene.add(sidewalk);

    // Mini Parking Lot
    const parking = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.1, 3.6),
      new THREE.MeshStandardMaterial({ map: asphaltPBR.map, roughnessMap: asphaltPBR.roughnessMap, roughness: 0.85 })
    );
    parking.position.set(11.6, 0.03, 8.2);
    parking.receiveShadow = true;
    this.scene.add(parking);

    for (let i = 0; i < 3; i++) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 2.2), dashMat);
      line.position.set(10.0 + i * 1.5, 0.09, 8.2);
      this.scene.add(line);
    }

    const treePositions = [
      [-12.2, 9.2], [-12.2, 3], [-12.2, -4],
      [12.2, -4], [13.0, 2], [-8.5, 9.2], [7.5, 9.2]
    ];
    for (const [tx, tz] of treePositions) {
      this.scene.add(this.createStylizedTree(tx, tz));
    }

    for (const lx of [-6.0, 6.0]) {
      this.scene.add(this.createStreetLamp(lx, 9.8));
    }

    // UP MEDIA Gate: Matte Black Box-Steel Frame + 3D Backlit White Mica Sign + Stone Planters
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0.08, 8.2);

    const matteSteel = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.4, metalness: 0.7 });
    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.1, 0.55), matteSteel);
    leftPillar.position.set(-2.5, 1.55, 0);
    leftPillar.castShadow = true;
    const rightPillar = leftPillar.clone();
    rightPillar.position.x = 2.5;

    const beam = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.25, 0.6), matteSteel);
    beam.position.set(0, 3.1, 0);
    beam.castShadow = true;

    const signTex = makeSignTexture("#111111", "#FFFFFF", "UP MEDIA", "STUDIO & CREATIVE AGENCY");
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffffff,
      emissiveMap: signTex,
      emissiveIntensity: 0.95,
      roughness: 0.25
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.48, 0.38), [
      matteSteel, matteSteel, matteSteel, matteSteel, signMat, signMat
    ]);
    signBoard.position.set(0, 3.7, 0);
    signBoard.castShadow = true;

    const gateLight = new THREE.PointLight(0xffffff, 1.4, 7, 1.8);
    gateLight.position.set(0, 3.2, 0.8);

    gateGroup.add(leftPillar, rightPillar, beam, signBoard, gateLight);
    this.scene.add(gateGroup);

    // 3D Máy Chấm Công (FaceID / Fingerprint Timekeeping Kiosk) right next to entrance
    const scannerGrp = new THREE.Group();
    scannerGrp.position.set(1.9, 0.12, 7.1);
    const standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.2, 10), matteSteel);
    standPole.position.y = 0.6;
    const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.45, 0.08), matteSteel);
    tablet.position.y = 1.28;
    const faceScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x38bdf8, emissiveIntensity: 1.5 })
    );
    faceScreen.position.set(0, 1.28, 0.045);
    scannerGrp.add(standPole, tablet, faceScreen);
    this.scene.add(scannerGrp);
  }

  createStylizedTree(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0.01, z);
    g.add(createContactShadow(2.1, 2.1, 0.65));

    // Brick tree pit & dark soil
    const pit = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.16, 1.05),
      new THREE.MeshStandardMaterial({ color: 0xa65c47, roughness: 0.85 })
    );
    pit.position.y = 0.08;
    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.17, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.95 })
    );
    soil.position.y = 0.085;
    g.add(pit, soil);

    // Multi-branched trunk
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.3, 10), barkMat);
    trunk.position.y = 0.72;
    trunk.castShadow = true;
    g.add(trunk);

    const branchTips = [[0, 2.35, 0]];
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2 + 0.35;
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.9, 8), barkMat);
      branch.position.set(Math.cos(a) * 0.32, 1.5, Math.sin(a) * 0.32);
      branch.rotation.z = -Math.cos(a) * 0.62;
      branch.rotation.x = Math.sin(a) * 0.62;
      branch.castShadow = true;
      g.add(branch);
      branchTips.push([Math.cos(a) * 0.68, 1.95, Math.sin(a) * 0.68]);
    }

    // Dense volumetric foliage canopy (layered natural green crowns + 60+ outer leaf sprigs)
    const crownPalette = [0x2b8a3e, 0x2f9e44, 0x37b24d, 0x40c057, 0x51cf66];
    const crownMats = crownPalette.map(
      (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.78, metalness: 0.02 })
    );
    const leafMats = crownPalette.map(
      (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.65, side: THREE.DoubleSide })
    );

    const canopyOffsets = [
      [0, 2.48, 0, 0.88],
      [-0.52, 2.18, 0.34, 0.68],
      [0.54, 2.22, -0.3, 0.66],
      [0.24, 2.15, 0.56, 0.64],
      [-0.36, 2.12, -0.48, 0.62],
      [0, 2.86, 0.08, 0.56]
    ];
    canopyOffsets.forEach(([cx, cy, cz, r], idx) => {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), crownMats[idx % crownMats.length]);
      puff.position.set(cx, cy, cz);
      puff.scale.set(1.12, 0.85, 1.08);
      puff.castShadow = true;
      puff.receiveShadow = true;
      g.add(puff);
    });

    const leafGeo = new THREE.PlaneGeometry(0.4, 0.24);
    branchTips.forEach(([tx, ty, tz], bi) => {
      for (let l = 0; l < 12; l++) {
        const ang = (l / 12) * Math.PI * 2 + bi * 0.45;
        const rad = 0.35 + (l % 4) * 0.18;
        const leaf = new THREE.Mesh(leafGeo, leafMats[(l + bi) % leafMats.length]);
        leaf.position.set(tx + Math.cos(ang) * rad, ty + 0.25 + ((l % 4) - 1.5) * 0.2, tz + Math.sin(ang) * rad);
        leaf.rotation.set(0.45 + (l % 3) * 0.3, ang, 0.35);
        leaf.castShadow = true;
        g.add(leaf);
      }
    });

    return g;
  }

  createStreetLamp(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0.08, z);
    g.add(createContactShadow(0.7, 0.7, 0.6));

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e2229, metalness: 0.8, roughness: 0.28 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.1, 10), poleMat);
    pole.position.y = 1.55;
    pole.castShadow = true;

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.6), poleMat);
    arm.position.set(0, 3.05, 0.25);

    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3bf, emissive: 0xffe066, emissiveIntensity: 0.4 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), bulbMat);
    bulb.position.set(0, 2.95, 0.52);

    const lampLight = new THREE.PointLight(0xffe066, 0, 14, 1.5);
    lampLight.position.set(0, 2.8, 0.52);

    const lampHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getSoftGlowTexture(),
        color: 0xffe066,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    lampHalo.scale.set(2.4, 2.4, 1);
    lampHalo.position.set(0, 2.95, 0.52);
    lampHalo.visible = false;

    this.streetLampLights.push({ light: lampLight, bulbMat, halo: lampHalo });

    g.add(pole, arm, bulb, lampLight, lampHalo);
    return g;
  }

  buildStaticOffice() {
    this.officeShellGroup = new THREE.Group();
    this.scene.add(this.officeShellGroup);
    this.currentOfficeExtraDepth = -1;
    this.currentRemovedWallsKey = "";
    this.rebuildOfficeShell(0, []);
  }

  rebuildOfficeShell(extraDepth = 0, removedBaseWalls = []) {
    const rwKey = JSON.stringify(removedBaseWalls || []);
    if (
      this.currentOfficeExtraDepth === extraDepth &&
      this.currentRemovedWallsKey === rwKey &&
      this.officeShellGroup.children.length > 0
    ) {
      return;
    }
    this.currentOfficeExtraDepth = extraDepth;
    this.currentRemovedWallsKey = rwKey;

    while (this.officeShellGroup.children.length > 0) {
      this.officeShellGroup.remove(this.officeShellGroup.children[0]);
    }

    const totalDepth = 14.4 + extraDepth;
    const centerZ = -extraDepth / 2;

    // 1024x1024 Detailed Gray Tile Office Floor (21.6m x 14.4m = 12x8 grid cells of 1.8m)
    const grayPBR = createGrayTileFloorPBR(6, Math.round(4 + extraDepth * 0.3));
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(21.6, 0.22, totalDepth),
      new THREE.MeshStandardMaterial({
        map: grayPBR.map,
        roughnessMap: grayPBR.roughnessMap,
        bumpMap: grayPBR.bumpMap,
        bumpScale: 0.018,
        roughness: 0.42
      })
    );
    floor.position.set(0, 0.02, centerZ);
    floor.receiveShadow = true;
    this.officeShellGroup.add(floor);

    // Dark Gray Slate Floor + Shaggy Plush Fur Rug in Phòng Giám Đốc
    const bossZ = -4.2 - extraDepth;
    const bossFloorPBR = createBossDarkGrayFloorPBR(3, 3);
    const execFloor = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.04, 5.0),
      new THREE.MeshStandardMaterial({
        map: bossFloorPBR.map,
        roughnessMap: bossFloorPBR.roughnessMap,
        bumpMap: bossFloorPBR.bumpMap,
        bumpScale: 0.02,
        roughness: 0.36
      })
    );
    execFloor.position.set(-6.5, 0.14, bossZ);
    execFloor.receiveShadow = true;
    this.officeShellGroup.add(execFloor);

    const furRugPBR = createPlushFurRugPBR();
    const execRug = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.045, 3.2),
      new THREE.MeshStandardMaterial({
        map: furRugPBR.map,
        roughnessMap: furRugPBR.roughnessMap,
        bumpMap: furRugPBR.bumpMap,
        bumpScale: 0.045,
        roughness: 0.94
      })
    );
    execRug.position.set(-6.5, 0.168, bossZ - 0.15);
    execRug.receiveShadow = true;
    this.officeShellGroup.add(execRug);

    const resRug = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.03, 6.8),
      new THREE.MeshStandardMaterial({ color: 0xe5dbff, roughness: 0.85 })
    );
    resRug.position.set(7.0, 0.14, 2.2);
    resRug.receiveShadow = true;
    this.officeShellGroup.add(resRug);
    this.registerInteractive(resRug, "resources", "📚 Click mở Phòng Tài Nguyên & Web Portal");

    // Luxury Tempered Glass Walls & Partitions with Anodized Black Aluminum Mullions + Frosted Decal Strip
    const glassWallMat = new THREE.MeshPhysicalMaterial({
      color: 0xeef7ff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      clearcoat: 1.0,
      depthWrite: false
    });
    const frostedDecalMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.38,
      depthWrite: false
    });
    const anodizedAlum = new THREE.MeshStandardMaterial({ color: 0x181a1f, metalness: 0.9, roughness: 0.25 });
    const inoxHandleMat = new THREE.MeshStandardMaterial({ color: 0xe9ecef, metalness: 0.95, roughness: 0.12 });

    const isWallRemoved = (wx, wz) =>
      (removedBaseWalls || []).some((rw) => Math.abs(rw.gx - wx) < 1.25 && Math.abs(rw.gz - wz) < 1.25);

    const addGlassWall = (x, z, w, d, h = 1.55) => {
      const isHorizontal = w > d;
      const span = isHorizontal ? w : d;
      const segCount = Math.max(1, Math.round(span / GRID_STEP));
      const segLen = span / segCount;

      for (let i = 0; i < segCount; i++) {
        const offset = -span / 2 + (i + 0.5) * segLen;
        const sx = isHorizontal ? x + offset : x;
        const sz = isHorizontal ? z : z + offset;
        if (isWallRemoved(sx, sz)) continue;

        const sw = isHorizontal ? segLen : w;
        const sd = isHorizontal ? d : segLen;
        const grp = new THREE.Group();

        const glass = new THREE.Mesh(new THREE.BoxGeometry(sw, h, sd), glassWallMat);
        glass.position.set(sx, h / 2 + 0.12, sz);

        const decal = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.005, 0.16, sd + 0.005), frostedDecalMat);
        decal.position.set(sx, 0.95, sz);

        const topFrame = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.04, 0.06, sd + 0.04), anodizedAlum);
        topFrame.position.set(sx, h + 0.14, sz);
        const botFrame = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.04, 0.08, sd + 0.04), anodizedAlum);
        botFrame.position.set(sx, 0.16, sz);

        grp.add(glass, decal, topFrame, botFrame);

        if (i === 0 || i % 2 === 0) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, h + 0.06, 0.08), anodizedAlum);
          post.position.set(isHorizontal ? sx - sw / 2 : sx, h / 2 + 0.14, isHorizontal ? sz : sz - sd / 2);
          grp.add(post);
        }

        this.officeShellGroup.add(grp);
      }
    };

    // Outer glass curtain walls aligned 100% with 1.8m grid lines (x = ±10.8, z = -7.2 / +7.2)
    addGlassWall(0, -7.2 - extraDepth, 21.6, 0.08);
    addGlassWall(-10.8, centerZ, 0.08, totalDepth);
    addGlassWall(10.8, centerZ, 0.08, totalDepth);
    addGlassWall(-6.3, 7.2, 9.0, 0.08);
    addGlassWall(6.3, 7.2, 9.0, 0.08);

    // Stainless steel glass entrance door handles
    for (const hx of [-1.75, 1.75]) {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 10), inoxHandleMat);
      handle.position.set(hx, 0.95, 7.28);
      this.officeShellGroup.add(handle);
    }

    // Internal glass partitions aligned to 1.8m grid lines (x = -3.6, x = +3.6)
    addGlassWall(-3.6, centerZ - 0.9, 0.06, Math.max(5.4, totalDepth - 5.4), 1.35);
    addGlassWall(3.6, 3.6, 0.06, 7.2, 1.35);

    // Interactive Notice Board
    const noticeBoard = new THREE.Group();
    noticeBoard.position.set(-2.6, 0.12, 6.68);
    const nbFrame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.18, 0.14), anodizedAlum);
    nbFrame.position.y = 1.35;
    nbFrame.castShadow = true;
    const nbFace = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.98, 0.16),
      new THREE.MeshStandardMaterial({ map: makeSignTexture("#fff9db", "#e67700", "THÔNG CÁO", "Click xem bảng tin") })
    );
    nbFace.position.y = 1.35;
    noticeBoard.add(nbFrame, nbFace);
    this.officeShellGroup.add(noticeBoard);
    this.registerInteractive(nbFace, "notices", "📢 Click mở Bảng thông cáo chung");

    // Interactive Public Attendance Board
    const attBoard = new THREE.Group();
    attBoard.position.set(2.6, 0.12, 6.68);
    const abFrame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.18, 0.14), anodizedAlum);
    abFrame.position.y = 1.35;
    abFrame.castShadow = true;
    const abFace = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.98, 0.16),
      new THREE.MeshStandardMaterial({ map: makeSignTexture("#e6fcf5", "#099268", "CHẤM CÔNG", "Bảng vàng hôm nay") })
    );
    abFace.position.y = 1.35;
    attBoard.add(abFrame, abFace);
    this.officeShellGroup.add(attBoard);
    const registerShellProp = (pid, obj) => {
      obj.userData.dragMeta = { kind: "office_prop", id: pid };
      obj.userData._origPos = obj.position.clone();
      this.officePropMap.set(pid, obj);
    };
    registerShellProp("prop_notice_board", noticeBoard);
    registerShellProp("prop_att_board", attBoard);
    this.registerInteractive(abFace, "attendance", "🏆 Click mở Bảng chấm công công khai");
  }

  buildStudioAndResourceProps() {
    const registerProp = (pid, obj) => {
      obj.userData.dragMeta = { kind: "office_prop", id: pid };
      obj.userData._origPos = obj.position.clone();
      this.officePropMap.set(pid, obj);
    };

    // Phòng Quay Dựng / Media: Aputure Softbox + Sony FX3 on RS4 Gimbal
    const softbox = createAputureSoftboxLight(7.8, -5.6);
    const camRig = createStudioCameraRig(8.0, -2.5);
    this.scene.add(softbox, camRig);
    registerProp("prop_softbox", softbox);
    registerProp("prop_cam_rig", camRig);

    // Phòng Tài Nguyên: Steel/Wood Bookshelves, Multifunction Printer, Blinking Server Rack
    const { group, serverLeds } = createResourceRoomProps((m, t, tip) => this.registerInteractive(m, t, tip));
    this.scene.add(group);
    this.serverLeds = serverLeds;
    group.children.forEach((ch, idx) => registerProp(`prop_res_${idx}`, ch));

    // Office Micro-Details (Water Dispenser, Coat Rack, Mini Pantry, Indoor Plants)
    const micro = createOfficeMicroDetails();
    this.scene.add(micro);
    micro.children.forEach((ch, idx) => registerProp(`prop_micro_${idx}`, ch));

    // Web Portal Terminal Desk
    const kioskGrp = new THREE.Group();
    kioskGrp.position.set(7.6, 0.12, 4.0);
    kioskGrp.add(createContactShadow(1.6, 1.1, 0.65));
    const kDesk = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.82, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x22262e, metalness: 0.6, roughness: 0.35 })
    );
    kDesk.position.y = 0.41;
    kDesk.castShadow = true;
    const kScreen = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.58, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x339af0, emissiveIntensity: 1.4 })
    );
    kScreen.position.set(0, 1.14, -0.1);
    kScreen.rotation.x = -0.18;
    kioskGrp.add(kDesk, kScreen);
    this.scene.add(kioskGrp);
    registerProp("prop_kiosk", kioskGrp);
    this.registerInteractive(kDesk, "resources", "🌐 Click mở UP MEDIA Web Portal");
    this.registerInteractive(kScreen, "resources", "🌐 Click mở UP MEDIA Web Portal");
  }

  registerInteractive(mesh, type, tooltip) {
    mesh.userData.interactiveType = type;
    mesh.userData.tooltip = tooltip;
    this.interactives.push(mesh);
  }

  buildBuildModeHelpers() {
    const gridDivs = 68;
    const gridSize = gridDivs * GRID_STEP; // 122.4m exact (each cell = 1.8m, lines at k * 1.8)
    this.buildGridHelper = new THREE.GridHelper(gridSize, gridDivs, 0xff6b9d, 0xdfe6e9);
    this.buildGridHelper.position.set(0, 0.16, 0);
    this.buildGridHelper.visible = false;
    this.scene.add(this.buildGridHelper);

    this.buildPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(gridSize, gridSize),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.buildPlane.rotation.x = -Math.PI / 2;
    this.buildPlane.position.set(0, 0.16, 0);
    this.scene.add(this.buildPlane);

    this.hoverMarker = new THREE.Group();
    const markerTile = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_STEP * 0.92, 0.12, GRID_STEP * 0.92),
      new THREE.MeshBasicMaterial({ color: 0xff6b9d, transparent: true, opacity: 0.45 })
    );
    const dirArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.48, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd43b })
    );
    dirArrow.rotation.x = -Math.PI / 2; // Points toward -Z (front monitor direction at rotY = 0)
    dirArrow.position.set(0, 0.16, -0.45);
    this.hoverMarker.add(markerTile, dirArrow);
    this.hoverMarker.visible = false;
    this.scene.add(this.hoverMarker);
  }

  setBuildRotation(rotY) {
    this.buildRotY = rotY;
    if (this.hoverMarker) {
      this.hoverMarker.rotation.y = rotY;
    }
  }

  snapPointToGrid(p) {
    const tool = this.callbacks.getBuildTool?.();
    if (tool === "wall") {
      const cx = (Math.floor(p.x / GRID_STEP) + 0.5) * GRID_STEP;
      const cz = (Math.floor(p.z / GRID_STEP) + 0.5) * GRID_STEP;
      const half = GRID_STEP / 2;
      const dir = ((Math.round(((this.buildRotY || 0) * 180) / Math.PI / 90) % 4) + 4) % 4;
      if (dir === 0) return { gx: Number(cx.toFixed(2)), gz: Number((cz - half).toFixed(2)) };
      if (dir === 1) return { gx: Number((cx + half).toFixed(2)), gz: Number(cz.toFixed(2)) };
      if (dir === 2) return { gx: Number(cx.toFixed(2)), gz: Number((cz + half).toFixed(2)) };
      return { gx: Number((cx - half).toFixed(2)), gz: Number(cz.toFixed(2)) };
    }
    return {
      gx: Number(((Math.floor(p.x / GRID_STEP) + 0.5) * GRID_STEP).toFixed(2)),
      gz: Number(((Math.floor(p.z / GRID_STEP) + 0.5) * GRID_STEP).toFixed(2))
    };
  }

  setSelectedHighlight(root) {
    if (this.selectedHighlightBox) {
      this.scene.remove(this.selectedHighlightBox);
      this.selectedHighlightBox.dispose?.();
      this.selectedHighlightBox = null;
    }
    this.selectedDragRoot = root || null;
    if (root) {
      this.selectedHighlightBox = new THREE.BoxHelper(root, 0xffd43b);
      this.scene.add(this.selectedHighlightBox);
    }
  }

  setBuildMode(enabled) {
    this.buildMode = enabled;
    this.buildGridHelper.visible = enabled;
    if (!enabled) {
      this.hoverMarker.visible = false;
      this.setSelectedHighlight(null);
    }
    for (const rl of this.roomLabels) {
      rl.el.classList.toggle("build-draggable", enabled);
    }
  }

  syncRoomLabels(state, extraDepth = 0) {
    for (const rl of this.roomLabels) rl.el.remove();
    this.roomLabels = [];

    const savedPos = state.officeLayout?.deptTagPositions || {};
    const defaults = {
      director: { x: -6.5, z: -4.2 - extraDepth, icon: "👑" },
      media: { x: 3.4, z: -4.2 - extraDepth * 0.65, icon: "🎬" },
      content: { x: -6.5, z: 2.2 - extraDepth * 0.35, icon: "✍️" },
      account: { x: 0.6, z: 2.2 - extraDepth * 0.15, icon: "💼" },
      marketing: { x: 7.2, z: -4.2 - extraDepth * 0.5, icon: "📣" }
    };

    const items = [];
    const depts = state.departments || [];
    let hasMarketing = false;

    depts.forEach((d, idx) => {
      const isMkt = /marketing/i.test(d.name || "") || d.id === "marketing";
      if (isMkt) hasMarketing = true;
      const def = defaults[d.id] || (isMkt ? defaults.marketing : null);
      const custom = savedPos[d.id];
      const x = custom?.x ?? def?.x ?? d.zone?.x ?? (-5.4 + (idx % 4) * 3.6);
      const z = custom?.z ?? def?.z ?? d.zone?.z ?? (-1.8 - Math.floor(idx / 4) * 2.4);
      const icon = def?.icon || (isMkt ? "📣" : "🏷️");
      const label = /^(👑|🎬|✍️|💼|📣|📚|🏷️)/.test(d.name) ? d.name : `${icon} ${d.name}`;
      items.push({ id: d.id, name: label, x, z });
    });

    if (!hasMarketing) {
      const mPos = savedPos.marketing || defaults.marketing;
      items.push({ id: "marketing", name: "📣 Phòng Marketing", x: mPos.x, z: mPos.z });
    }

    const resPos = savedPos.resources || { x: 7.0, z: 2.2 };
    items.push({ id: "resources", name: "📚 Phòng Tài Nguyên", x: resPos.x, z: resPos.z });

    for (const item of items) {
      const el = document.createElement("div");
      el.className = `room-label-3d${this.buildMode ? " build-draggable" : ""}`;
      el.textContent = item.name;
      el.dataset.deptTagId = item.id;
      const rl = { id: item.id, el, pos: new THREE.Vector3(item.x, 2.25, item.z) };

      el.addEventListener("pointerdown", (e) => {
        if (!this.buildMode) return;
        e.stopPropagation();
        this.controls.enabled = false;
        this.draggingDeptTag = rl;
      });

      this.labelsContainer.appendChild(el);
      this.roomLabels.push(rl);
    }
  }

  syncWithState(state) {
    const layout = state.officeLayout || { extraFloors: [], extraWalls: [], removedBaseWalls: [], desks: [] };
    const empCount = (state.employees || []).length;
    const extraDepth = empCount > 12 ? Math.min(18, Math.ceil((empCount - 12) / 8) * 3) : 0;
    this.rebuildOfficeShell(extraDepth, layout.removedBaseWalls || []);
    this.syncRoomLabels(state, extraDepth);

    const prevMeta = this.selectedDragRoot?.userData?.dragMeta || null;
    while (this.dynamicGroup.children.length > 0) {
      this.dynamicGroup.remove(this.dynamicGroup.children[0]);
    }

    if (!this.extraFloorMat && (layout.extraFloors || []).length > 0) {
      const tilePBR = createGrayTileFloorPBR(1, 1);
      this.extraFloorMat = new THREE.MeshStandardMaterial({
        map: tilePBR.map,
        roughnessMap: tilePBR.roughnessMap,
        bumpMap: tilePBR.bumpMap,
        bumpScale: 0.018,
        roughness: 0.42
      });
    }

    (layout.extraFloors || []).forEach((fl, flIdx) => {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(GRID_STEP, 0.22, GRID_STEP),
        this.extraFloorMat
      );
      tile.position.set(fl.gx, 0.02, fl.gz);
      tile.receiveShadow = true;
      tile.userData.dragMeta = { kind: "floor", index: flIdx };
      this.dynamicGroup.add(tile);
    });

    const extraGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xeef7ff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      clearcoat: 1.0,
      depthWrite: false
    });
    const extraAlumMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, metalness: 0.9, roughness: 0.25 });

    const extraFrostedMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.38,
      depthWrite: false
    });

    (layout.extraWalls || []).forEach((wl, wlIdx) => {
      const wg = new THREE.Group();
      wg.position.set(wl.gx, 0, wl.gz);
      wg.rotation.y = wl.rotY || 0;
      const h = 1.55;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(GRID_STEP, h, 0.08), extraGlassMat);
      glass.position.set(0, h / 2 + 0.12, 0);
      const decal = new THREE.Mesh(new THREE.BoxGeometry(GRID_STEP + 0.005, 0.16, 0.085), extraFrostedMat);
      decal.position.set(0, 0.95, 0);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(GRID_STEP + 0.04, 0.06, 0.12), extraAlumMat);
      topRail.position.set(0, h + 0.14, 0);
      const botRail = new THREE.Mesh(new THREE.BoxGeometry(GRID_STEP + 0.04, 0.08, 0.12), extraAlumMat);
      botRail.position.set(0, 0.16, 0);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, h + 0.06, 0.08), extraAlumMat);
      post.position.set(-GRID_STEP / 2, h / 2 + 0.14, 0);
      const wallGrabHitbox = new THREE.Mesh(
        new THREE.BoxGeometry(GRID_STEP, h, 0.45),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      wallGrabHitbox.position.set(0, h / 2 + 0.12, 0);
      wg.add(glass, decal, topRail, botRail, post, wallGrabHitbox);
      wg.userData.dragMeta = { kind: "wall", index: wlIdx, rotY: wl.rotY || 0 };
      this.dynamicGroup.add(wg);
    });

    for (const d of layout.desks || []) {
      const deskGrp = createProWorkstation(d);
      deskGrp.userData.dragMeta = { kind: "desk", id: d.id };
      this.dynamicGroup.add(deskGrp);
    }

    this.cityEnv?.applyRemovedCityIds(layout.removedCityIds || []);
    this.cityEnv?.applyMovedCityPositions(layout.movedCityPositions || {});

    const movedProps = layout.movedOfficeProps || {};
    for (const [pid, obj] of this.officePropMap.entries()) {
      const m = movedProps[pid];
      if (m) {
        obj.position.x = m.x;
        obj.position.z = m.z;
      } else if (obj.userData._origPos) {
        obj.position.x = obj.userData._origPos.x;
        obj.position.z = obj.userData._origPos.z;
      }
    }

    for (const item of layout.cityItems || []) {
      const obj = this.cityEnv?.createCustomCityItem(item.type, item.gx, item.gz, item.rotY || 0);
      if (obj) {
        obj.userData.customCityItemId = item.id;
        obj.userData.dragMeta = { kind: "custom_city", id: item.id };
        this.dynamicGroup.add(obj);
      }
    }

    if (prevMeta) {
      const all = [
        ...this.dynamicGroup.children,
        ...Array.from(this.officePropMap.values()),
        ...(this.cityEnv?.getRemovableCityRoots() || [])
      ];
      const match = all.find((o) => {
        const m = o.userData?.dragMeta;
        if (!m || m.kind !== prevMeta.kind) return false;
        if (m.id !== undefined) return m.id === prevMeta.id;
        return m.index === prevMeta.index;
      });
      this.setSelectedHighlight(match || null);
    }

    const currentIds = new Set(state.employees.map((e) => e.id));
    for (const [id, actor] of this.chibiActors.entries()) {
      if (!currentIds.has(id)) {
        this.scene.remove(actor.mesh);
        actor.nameEl.remove();
        actor.bubbleEl.remove();
        this.chibiActors.delete(id);
      }
    }

    const occupiedDeskIds = new Set();
    const deptOverflowCount = new Map();
    state.employees.forEach((emp, idx) => {
      const status = store.getEmployeeStatus(emp);
      const allDesks = layout.desks || [];
      const deptDesks = allDesks.filter((d) => d.deptId === emp.deptId);

      // Never allow two employees to sit at the same desk!
      let desk =
        allDesks.find((d) => d.id === emp.deskId && d.deptId === emp.deptId && !occupiedDeskIds.has(d.id)) ||
        deptDesks.find((d) => !occupiedDeskIds.has(d.id)) ||
        allDesks.find((d) => !occupiedDeskIds.has(d.id));

      if (!desk) {
        const ovIdx = deptOverflowCount.get(emp.deptId) || 0;
        deptOverflowCount.set(emp.deptId, ovIdx + 1);
        const col = ovIdx % 3;
        const row = Math.floor(ovIdx / 3);
        const baseZones = {
          director: { x: -7.5, z: -5.2 - extraDepth },
          media: { x: -1.6, z: -5.4 - extraDepth },
          content: { x: -8.4, z: 0.8 },
          account: { x: -1.4, z: 0.8 }
        };
        const bz = baseZones[emp.deptId] || { x: -1.4, z: 0.8 };
        desk = {
          id: `overflow_desk_${emp.id}`,
          deptId: emp.deptId,
          gx: bz.x + col * 2.4,
          gz: bz.z + row * 2.0,
          rotY: 0,
          isExtra: true
        };
        this.dynamicGroup.add(createProWorkstation(desk));
      }
      occupiedDeskIds.add(desk.id);
      const rotY = desk?.rotY || 0;
      const upAxis = new THREE.Vector3(0, 1, 0);
      const chairOffset = new THREE.Vector3(0, 0, 0.64).applyAxisAngle(upAxis, rotY);
      const monitorOffset = new THREE.Vector3(0, 0, -0.25).applyAxisAngle(upAxis, rotY);
      const deskPos = desk
        ? new THREE.Vector3(desk.gx + chairOffset.x, 0.14, desk.gz + chairOffset.z)
        : new THREE.Vector3(-4 + (idx % 4) * 2, 0.14, 0);
      const deskLookTarget = desk
        ? new THREE.Vector3(desk.gx + monitorOffset.x, 0.14, desk.gz + monitorOffset.z)
        : new THREE.Vector3(deskPos.x, 0.14, deskPos.z - 1);

      let actor = this.chibiActors.get(emp.id);
      const effectiveGender = emp.gender || CHIBI_PRESETS[emp.chibiType % CHIBI_PRESETS.length]?.gender;
      if (!actor || actor.chibiType !== emp.chibiType || actor.gender !== effectiveGender) {
        if (actor) {
          this.scene.remove(actor.mesh);
          actor.nameEl.remove();
          actor.bubbleEl.remove();
        }
        const mesh = createChibiMesh(emp.chibiType, emp.gender || null);
        const hitbox = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 1.85, 0.95),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
        );
        hitbox.position.set(0, 0.9, 0);
        hitbox.userData = {
          interactiveType: "chibi",
          empId: emp.id,
          tooltip: `👆 ${emp.name} (Nhấp để tương tác)`
        };
        mesh.add(hitbox);
        this.scene.add(mesh);

        const nameEl = document.createElement("div");
        nameEl.className = "chibi-nameplate";
        this.labelsContainer.appendChild(nameEl);

        const bubbleEl = document.createElement("div");
        bubbleEl.className = "chibi-bubble hidden";
        this.labelsContainer.appendChild(bubbleEl);

        actor = {
          empId: emp.id,
          chibiType: emp.chibiType,
          gender: effectiveGender,
          mesh,
          nameEl,
          bubbleEl,
          animState: status === "early" || status === "ontime" || status === "late" ? "working" : status,
          animTime: 0,
          roadOffset: (idx * 3.7) % 18 - 9,
          roadDir: idx % 2 === 0 ? 1 : -1,
          deskPos,
          deskLookTarget,
          deskRotY: desk?.rotY || 0,
          hasCoffeeOnDesk: status === "early",
          hitbox,
          inSocialAnim: false
        };
        this.chibiActors.set(emp.id, actor);
      }
      if (actor.hitbox) {
        actor.hitbox.userData.tooltip = `👆 ${emp.name} (Nhấp để tương tác)`;
      }

      actor.deskPos = deskPos;
      actor.deskLookTarget = deskLookTarget;
      actor.deskRotY = desk?.rotY || 0;
      const acts = ["coffee", "vincom", "cinema"];
      actor.logoutActivity = emp.logoutActivity || acts[idx % acts.length];
      actor.empIndex = idx;
      actor.nameEl.className = `chibi-nameplate status-${status}`;

      // Show pending task + deadline directly under employee name
      const pendingTask = (state.tasks || []).find((t) => t.assignedTo === emp.id && t.status === "pending");
      let taskHtml = "";
      if (status === "offline" || status === "checked_out") {
        const actText =
          actor.logoutActivity === "vincom"
            ? "🛒 ĐANG ĐI WINMART+"
            : actor.logoutActivity === "cinema"
            ? "🎬 ĐANG ĐI XEM PHIM"
            : "☕ ĐANG ĐI CÀ PHÊ";
        const prefix = status === "offline" ? "⚫ OFFLINE" : `🏠 TAN LÀM (${store.getEmployeeEndTime(emp)})`;
        taskHtml = `<div class="nameplate-task">${prefix} • ${actText}</div>`;
      } else if (pendingTask) {
        const dl = pendingTask.deadline
          ? new Date(pendingTask.deadline).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) +
            " " +
            new Date(pendingTask.deadline).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })
          : "";
        taskHtml = `<div class="nameplate-task">📌 ${pendingTask.title}${dl ? ` • ⏰ ${dl}` : ""}</div>`;
      }

      actor.nameEl.innerHTML = `
        <div class="name-row">
          <span class="status-dot"></span>
          <span>${emp.name}${status === "early" ? " ☕" : ""}</span>
        </div>
        ${taskHtml}`;

      if (actor.animState !== "happy_run" && actor.animState !== "late_trip" && actor.animState !== "early_coffee") {
        actor.animState = status === "early" || status === "ontime" || status === "late" ? "working" : status;
      }
    });
    this.chibiHitboxes = Array.from(this.chibiActors.values())
      .map((a) => a.hitbox)
      .filter(Boolean);
  }

  triggerCheckInAnimation(empId, status) {
    const actor = this.chibiActors.get(empId);
    if (!actor) return;
    this.cityEnv?.triggerGuardWave();
    actor.animTime = 0;
    actor.mesh.userData.bodyPivot.rotation.set(0, 0, 0);
    if (status === "early") {
      actor.hasCoffeeOnDesk = true;
      actor.animState = "early_coffee";
    } else {
      actor.mesh.position.set(0, 0.12, 8.8);
      actor.mesh.userData.bike.visible = false;
      actor.animState = status === "late" ? "late_trip" : "happy_run";
    }
  }

  bindEvents() {
    window.addEventListener("resize", () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      const aspect = w / h;
      this.camera.left = -this.frustum * aspect;
      this.camera.right = this.frustum * aspect;
      this.camera.top = this.frustum;
      this.camera.bottom = -this.frustum;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
    });

    const dom = this.renderer.domElement;
    let downPos = { x: 0, y: 0 };

    dom.addEventListener("pointerdown", (e) => {
      downPos = { x: e.clientX, y: e.clientY };
      if (this.buildMode && this.callbacks.getBuildTool?.() === "move") {
        const rect = dom.getBoundingClientRect();
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);

        const dragTargets = [
          ...this.dynamicGroup.children,
          ...Array.from(this.officePropMap.values()),
          ...(this.cityEnv?.getRemovableCityRoots() || [])
        ];
        const hits = this.raycaster.intersectObjects(dragTargets, true);
        if (hits.length > 0) {
          let cur = hits[0].object;
          while (cur && !cur.userData?.dragMeta) cur = cur.parent;
          if (cur?.userData?.dragMeta) {
            const planeHits = this.raycaster.intersectObject(this.buildPlane);
            const p = planeHits.length > 0 ? planeHits[0].point : cur.position;
            this.controls.enabled = false;
            this.setSelectedHighlight(cur);
            this.draggingObject = {
              root: cur,
              meta: cur.userData.dragMeta,
              offsetX: cur.position.x - p.x,
              offsetZ: cur.position.z - p.z
            };
          } else {
            this.setSelectedHighlight(null);
          }
        } else {
          this.setSelectedHighlight(null);
        }
      }
    });

    dom.addEventListener("pointermove", (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);

      if (this.buildMode) {
        if (this.draggingDeptTag) return;
        const hits = this.raycaster.intersectObject(this.buildPlane);
        if (hits.length > 0) {
          const { gx, gz } = this.snapPointToGrid(hits[0].point);
          this.hoverMarker.position.set(gx, 0.18, gz);
          this.hoverMarker.visible = true;
        } else {
          this.hoverMarker.visible = false;
        }
        this.tooltipEl.classList.add("hidden");
        return;
      }

      const chibiHits = this.raycaster.intersectObjects(this.chibiHitboxes, false);
      const hits = chibiHits.length > 0 ? chibiHits : this.raycaster.intersectObjects(this.interactives, false);
      if (hits.length > 0) {
        const hit = hits[0].object;
        dom.style.cursor = "pointer";
        this.tooltipEl.textContent = hit.userData.tooltip;
        this.tooltipEl.style.left = `${e.clientX + 14}px`;
        this.tooltipEl.style.top = `${e.clientY + 14}px`;
        this.tooltipEl.classList.remove("hidden");
      } else {
        dom.style.cursor = "grab";
        this.tooltipEl.classList.add("hidden");
      }
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.buildMode) return;
      if (!this.draggingDeptTag && !this.draggingObject) return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObject(this.buildPlane);
      if (hits.length > 0) {
        const p = hits[0].point;
        if (this.draggingDeptTag) {
          this.draggingDeptTag.pos.set(p.x, 2.25, p.z);
        } else if (this.draggingObject) {
          this.draggingObject.root.position.x = p.x + this.draggingObject.offsetX;
          this.draggingObject.root.position.z = p.z + this.draggingObject.offsetZ;
          if (this.selectedHighlightBox) this.selectedHighlightBox.update();
        }
      }
    });

    window.addEventListener("pointerup", () => {
      if (this.draggingDeptTag) {
        const dragged = this.draggingDeptTag;
        this.draggingDeptTag = null;
        this.controls.enabled = true;
        this.callbacks.onMoveDeptTag?.(dragged.id, Number(dragged.pos.x.toFixed(2)), Number(dragged.pos.z.toFixed(2)));
        return;
      }
      if (this.draggingObject) {
        const drag = this.draggingObject;
        this.draggingObject = null;
        this.controls.enabled = true;
        let fx = Number(drag.root.position.x.toFixed(2));
        let fz = Number(drag.root.position.z.toFixed(2));
        if (drag.meta.kind === "floor") {
          fx = Number(((Math.floor(fx / GRID_STEP) + 0.5) * GRID_STEP).toFixed(2));
          fz = Number(((Math.floor(fz / GRID_STEP) + 0.5) * GRID_STEP).toFixed(2));
          drag.root.position.x = fx;
          drag.root.position.z = fz;
        }
        if (this.selectedHighlightBox) this.selectedHighlightBox.update();
        this.callbacks.onMoveAnyObject?.(drag.meta, fx, fz);
      }
    });

    dom.addEventListener("pointerup", (e) => {
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 6) return;

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);

      if (this.buildMode) {
        const hitInfo = { cityItemId: null, customCityItemId: null };
        const cityTargets = [
          ...(this.cityEnv?.getRemovableCityRoots() || []),
          ...this.dynamicGroup.children.filter((c) => c.userData?.customCityItemId)
        ];
        const cityHits = this.raycaster.intersectObjects(cityTargets, true);
        if (cityHits.length > 0) {
          let cur = cityHits[0].object;
          while (cur) {
            if (cur.userData?.customCityItemId) {
              hitInfo.customCityItemId = cur.userData.customCityItemId;
              break;
            }
            if (cur.userData?.cityItemId) {
              hitInfo.cityItemId = cur.userData.cityItemId;
              break;
            }
            cur = cur.parent;
          }
        }
        const hits = this.raycaster.intersectObject(this.buildPlane);
        if (hits.length > 0) {
          const { gx, gz } = this.snapPointToGrid(hits[0].point);
          this.callbacks.onBuildClick?.(gx, gz, hitInfo);
        } else if (hitInfo.cityItemId || hitInfo.customCityItemId) {
          this.callbacks.onBuildClick?.(0, 0, hitInfo);
        }
        return;
      }

      const chibiHits = this.raycaster.intersectObjects(this.chibiHitboxes, false);
      if (chibiHits.length > 0) {
        const hit = chibiHits[0].object;
        this.callbacks.onChibiClick?.(hit.userData.empId, e.clientX, e.clientY);
        return;
      }

      const hits = this.raycaster.intersectObjects(this.interactives, false);
      if (hits.length > 0) {
        this.callbacks.onInteract?.(hits[0].object.userData.interactiveType);
      }
    });
  }

  triggerSocialAction(initiatorId, targetId, actionType) {
    const initiator = this.chibiActors.get(initiatorId);
    const target = this.chibiActors.get(targetId);
    if (!initiator || !target) return;

    // Clean up any existing interaction involving these actors
    for (let i = this.activeInteractions.length - 1; i >= 0; i--) {
      const it = this.activeInteractions[i];
      if (it.initiator === initiator || it.target === initiator || it.initiator === target || it.target === target) {
        this.finishSocialInteraction(it);
        this.activeInteractions.splice(i, 1);
      }
    }

    const propsGroup = new THREE.Group();
    this.scene.add(propsGroup);

    let propA = null;
    let propB = null;
    const droplets = [];

    if (actionType === "kick_butt") {
      propA = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshStandardMaterial({ color: 0xff922b, emissive: 0xff6b6b, emissiveIntensity: 1.5 })
      );
      propA.visible = false;
      propsGroup.add(propA);
    } else if (actionType === "bonk") {
      propA = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xff4757, emissive: 0xff4757, emissiveIntensity: 0.6 })
      );
      propA.visible = false;
      propsGroup.add(propA);
    } else if (actionType === "spit") {
      const dropMat = new THREE.MeshStandardMaterial({
        color: 0x74c0fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.85
      });
      for (let d = 0; d < 6; d++) {
        const sp = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), dropMat);
        sp.visible = false;
        propsGroup.add(sp);
        droplets.push(sp);
      }
    } else if (actionType === "throw_stone") {
      propA = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.18, 0),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })
      );
      propA.castShadow = true;
      propA.visible = false;
      propsGroup.add(propA);
    } else if (actionType === "buy_milk_tea") {
      const cupGrp = new THREE.Group();
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.08, 0.28, 12),
        new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.25 })
      );
      const boba = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.08, 0.07, 12),
        new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.4 })
      );
      boba.position.y = -0.1;
      const lid = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.2 })
      );
      lid.position.y = 0.14;
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.22, 8),
        new THREE.MeshStandardMaterial({ color: 0x22c55e })
      );
      straw.position.set(0.02, 0.22, 0);
      straw.rotation.z = -0.15;
      cupGrp.add(cup, boba, lid, straw);
      cupGrp.visible = false;
      propsGroup.add(cupGrp);
      propA = cupGrp;

      propB = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.15, 0),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 1.4 })
      );
      propB.visible = false;
      propsGroup.add(propB);
    }

    initiator.inSocialAnim = true;
    target.inSocialAnim = true;

    const durations = {
      kick_butt: 5.4,
      bonk: 4.0,
      spit: 3.8,
      throw_stone: 3.6,
      buy_milk_tea: 4.8
    };

    this.activeInteractions.push({
      type: actionType,
      initiator,
      target,
      t: 0,
      duration: durations[actionType] || 4.0,
      initStartPos: initiator.mesh.position.clone(),
      targetStartPos: target.mesh.position.clone(),
      propsGroup,
      propA,
      propB,
      droplets
    });
  }

  finishSocialInteraction(inter) {
    const resetActor = (a, pos) => {
      a.inSocialAnim = false;
      a.mesh.position.copy(pos);
      a.mesh.scale.set(1, 1, 1);
      const ud = a.mesh.userData;
      ud.bodyPivot.rotation.set(0, 0, 0);
      ud.bodyPivot.position.y = 0;
      ud.leftArm.rotation.set(0, 0, 0);
      ud.rightArm.rotation.set(0, 0, 0);
      ud.leftLeg.rotation.set(0, 0, 0);
      ud.rightLeg.rotation.set(0, 0, 0);
      ud.dizzyRing.visible = false;
      a.bubbleEl.classList.add("hidden");
    };
    resetActor(inter.initiator, inter.initStartPos);
    resetActor(inter.target, inter.targetStartPos);
    if (inter.propsGroup) this.scene.remove(inter.propsGroup);
  }

  updateSocialInteractions(dt, elapsed) {
    for (let i = this.activeInteractions.length - 1; i >= 0; i--) {
      const inter = this.activeInteractions[i];
      inter.t += dt;
      const t = inter.t;
      const { initiator, target, initStartPos, targetStartPos, propA, propB, droplets } = inter;
      const iMesh = initiator.mesh;
      const tMesh = target.mesh;
      const iUD = iMesh.userData;
      const tUD = tMesh.userData;
      const sameActor = initiator === target;

      const setFace = (ud, tex) => {
        if (ud.faceMat && ud.faceMat.map !== tex) {
          ud.faceMat.map = tex;
          ud.faceMat.needsUpdate = true;
        }
      };

      const walkLimbs = (ud, speed = 18) => {
        ud.leftLeg.rotation.x = Math.sin(elapsed * speed) * 0.65;
        ud.rightLeg.rotation.x = -Math.sin(elapsed * speed) * 0.65;
        ud.leftArm.rotation.x = -Math.sin(elapsed * speed) * 0.5;
        ud.rightArm.rotation.x = Math.sin(elapsed * speed) * 0.5;
      };
      const zeroLimbs = (ud) => {
        ud.leftLeg.rotation.x = 0;
        ud.rightLeg.rotation.x = 0;
        ud.leftArm.rotation.x = 0;
        ud.rightArm.rotation.x = 0;
      };

      if (inter.type === "kick_butt") {
        // Position behind target
        const behindPos = targetStartPos.clone().add(new THREE.Vector3(-0.7, 0, -0.6));
        const flyOutPos = new THREE.Vector3(targetStartPos.x + 2.5, 0.12, 21.5);

        if (t < 1.1) {
          const k = t / 1.1;
          iMesh.position.lerpVectors(initStartPos, behindPos, k);
          iMesh.lookAt(targetStartPos.x, iMesh.position.y, targetStartPos.z);
          walkLimbs(iUD, 20);
          initiator.bubbleEl.textContent = "🦶 Đứng lại đó!";
          initiator.bubbleEl.classList.remove("hidden");
          target.bubbleEl.textContent = "❓ Ủa gì zợ?";
          target.bubbleEl.classList.remove("hidden");
        } else if (t < 1.5) {
          const k = (t - 1.1) / 0.4;
          iMesh.position.copy(behindPos);
          iMesh.lookAt(targetStartPos.x, iMesh.position.y, targetStartPos.z);
          zeroLimbs(iUD);
          iUD.rightLeg.rotation.x = -1.4 * Math.sin(k * Math.PI);
          if (propA) {
            propA.visible = true;
            propA.position.copy(targetStartPos).add(new THREE.Vector3(0, 0.6, 0));
            propA.rotation.y += dt * 12;
            propA.scale.setScalar(0.8 + k * 0.9);
          }
          initiator.bubbleEl.textContent = "💥 HÂY DA!! (ĐÁ ĐÍT)";
          target.bubbleEl.textContent = "😱 ÁAAA!!";
        } else if (t < 3.2) {
          if (propA) propA.visible = false;
          zeroLimbs(iUD);
          const k = (t - 1.5) / 1.7;
          tMesh.position.lerpVectors(targetStartPos, flyOutPos, k);
          tMesh.position.y += Math.sin(k * Math.PI) * 5.2;
          tUD.bodyPivot.rotation.x += dt * 11;
          tUD.dizzyRing.visible = true;
          tUD.dizzyRing.rotation.y = elapsed * 8;
          setFace(tUD, tUD.dizzyFaceTex);
          initiator.bubbleEl.textContent = "😂 Haha bay ra đường luôn!";
          target.bubbleEl.textContent = "💨 Bay ra ngoài công ty rồi!!";
        } else if (t < 5.4) {
          const k = (t - 3.2) / 2.2;
          if (!sameActor) {
            iMesh.position.lerpVectors(behindPos, initStartPos, Math.min(1, k * 1.4));
            iMesh.lookAt(initStartPos.x, iMesh.position.y, initStartPos.z);
            if (k < 0.7) walkLimbs(iUD, 14);
            else zeroLimbs(iUD);
          }
          tUD.bodyPivot.rotation.set(0, 0, 0);
          tUD.dizzyRing.visible = false;
          tMesh.position.lerpVectors(flyOutPos, targetStartPos, k);
          tMesh.lookAt(targetStartPos.x, tMesh.position.y, targetStartPos.z);
          walkLimbs(tUD, 22);
          initiator.bubbleEl.textContent = "😜 Đáng đời nha!";
          target.bubbleEl.textContent = "😭 Đau mông quá, chạy vô lại!!";
        }
      } else if (inter.type === "bonk") {
        const nearPos = targetStartPos.clone().add(new THREE.Vector3(0.75, 0, 0.55));
        if (t < 1.0) {
          const k = t / 1.0;
          iMesh.position.lerpVectors(initStartPos, nearPos, k);
          iMesh.lookAt(targetStartPos.x, iMesh.position.y, targetStartPos.z);
          walkLimbs(iUD, 18);
          initiator.bubbleEl.textContent = "👊 Lại đây biểu coi!";
          initiator.bubbleEl.classList.remove("hidden");
        } else if (t < 2.2) {
          iMesh.position.copy(nearPos);
          iMesh.lookAt(targetStartPos.x, iMesh.position.y, targetStartPos.z);
          zeroLimbs(iUD);
          const swing = Math.sin((t - 1.0) * 10);
          iUD.rightArm.rotation.x = -1.6 - swing * 0.9;
          iUD.bodyPivot.position.y = Math.max(0, swing * 0.25);
          tMesh.scale.set(1.12, 0.74 + Math.abs(swing) * 0.14, 1.12);
          tUD.dizzyRing.visible = true;
          tUD.dizzyRing.rotation.y = elapsed * 7;
          setFace(tUD, tUD.dizzyFaceTex);
          if (propA) {
            propA.visible = true;
            propA.position.copy(targetStartPos).add(new THREE.Vector3(0, 1.55, 0));
          }
          initiator.bubbleEl.textContent = "🔨 BỐP! BỐP! (KÍ ĐẦU)";
          target.bubbleEl.textContent = "💫 Ui da! Nổi cục u rồi!";
          target.bubbleEl.classList.remove("hidden");
        } else {
          const k = (t - 2.2) / 1.8;
          tMesh.scale.set(1, 1, 1);
          tUD.bodyPivot.rotation.z = Math.sin(elapsed * 10) * 0.15;
          if (!sameActor) {
            iMesh.position.lerpVectors(nearPos, initStartPos, k);
            iMesh.lookAt(initStartPos.x, iMesh.position.y, initStartPos.z);
            walkLimbs(iUD, 14);
          }
          initiator.bubbleEl.textContent = "😜 Chừa tật lười nha!";
          target.bubbleEl.textContent = "🤕 Đau đầu quá đi...";
        }
      } else if (inter.type === "spit") {
        const frontPos = targetStartPos.clone().add(new THREE.Vector3(0, 0, 1.3));
        if (t < 1.0) {
          iMesh.position.lerpVectors(initStartPos, frontPos, t / 1.0);
          iMesh.lookAt(targetStartPos.x, iMesh.position.y, targetStartPos.z);
          walkLimbs(iUD, 18);
          initiator.bubbleEl.textContent = "😤 Khà... khà...";
          initiator.bubbleEl.classList.remove("hidden");
        } else if (t < 2.1) {
          const k = (t - 1.0) / 1.1;
          iMesh.position.copy(frontPos);
          iMesh.lookAt(targetStartPos.x, iMesh.position.y, targetStartPos.z);
          zeroLimbs(iUD);
          iUD.bodyPivot.rotation.x = k < 0.3 ? -0.35 : 0.35;
          droplets.forEach((sp, idx) => {
            sp.visible = true;
            const dk = Math.min(1, Math.max(0, (k - idx * 0.06) * 1.4));
            sp.position.lerpVectors(
              frontPos.clone().add(new THREE.Vector3(0, 1.15, 0)),
              targetStartPos.clone().add(new THREE.Vector3((idx - 2.5) * 0.08, 1.1, 0)),
              dk
            );
            sp.position.y += Math.sin(dk * Math.PI) * 0.35;
          });
          setFace(tUD, tUD.dizzyFaceTex);
          initiator.bubbleEl.textContent = "💦 PHÙ!!";
          target.bubbleEl.textContent = "🤢 EO ÔI!! DƠ QUÁ!!";
          target.bubbleEl.classList.remove("hidden");
        } else {
          droplets.forEach((sp) => (sp.visible = false));
          iUD.bodyPivot.rotation.x = 0;
          tUD.leftArm.rotation.x = Math.sin(elapsed * 20) * 0.9 - 1.0;
          tUD.rightArm.rotation.x = -Math.sin(elapsed * 20) * 0.9 - 1.0;
          if (!sameActor) {
            iMesh.position.lerpVectors(frontPos, initStartPos, (t - 2.1) / 1.7);
            iMesh.lookAt(initStartPos.x, iMesh.position.y, initStartPos.z);
            walkLimbs(iUD, 20);
          }
          initiator.bubbleEl.textContent = "😝 Lêu lêu chạy lẹ!";
          target.bubbleEl.textContent = "🧼 Đi rửa mặt gấp!!";
        }
      } else if (inter.type === "throw_stone") {
        const throwPos = targetStartPos.clone().add(new THREE.Vector3(-2.6, 0, 1.8));
        if (t < 0.9) {
          iMesh.position.lerpVectors(initStartPos, throwPos, t / 0.9);
          iMesh.lookAt(targetStartPos.x, iMesh.position.y, targetStartPos.z);
          walkLimbs(iUD, 18);
          initiator.bubbleEl.textContent = "🪨 Để tui lụm cục đá...";
          initiator.bubbleEl.classList.remove("hidden");
        } else if (t < 1.8) {
          const k = (t - 0.9) / 0.9;
          iMesh.position.copy(throwPos);
          iMesh.lookAt(targetStartPos.x, iMesh.position.y, targetStartPos.z);
          zeroLimbs(iUD);
          iUD.rightArm.rotation.x = -2.0 + k * 2.4;
          if (propA) {
            propA.visible = true;
            propA.position.lerpVectors(
              throwPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
              targetStartPos.clone().add(new THREE.Vector3(0, 1.15, 0)),
              k
            );
            propA.position.y += Math.sin(k * Math.PI) * 1.6;
            propA.rotation.x += dt * 14;
            propA.rotation.y += dt * 10;
          }
          initiator.bubbleEl.textContent = "💥 NÈ ĂN ĐÁ NÈ!!";
        } else {
          if (propA) propA.visible = false;
          tUD.dizzyRing.visible = true;
          tUD.dizzyRing.rotation.y = elapsed * 8;
          tUD.bodyPivot.rotation.y += dt * 9;
          setFace(tUD, tUD.dizzyFaceTex);
          if (!sameActor) {
            iMesh.position.lerpVectors(throwPos, initStartPos, (t - 1.8) / 1.8);
            iMesh.lookAt(initStartPos.x, iMesh.position.y, initStartPos.z);
            walkLimbs(iUD, 20);
          }
          initiator.bubbleEl.textContent = "🏃 Ném xong chuồn lẹ!";
          target.bubbleEl.textContent = "😵 CỐP!! Ai ném đá tui?!";
          target.bubbleEl.classList.remove("hidden");
        }
      } else if (inter.type === "buy_milk_tea") {
        const cartPos = new THREE.Vector3(-4.4, 0.12, 10.2);
        const givePos = targetStartPos.clone().add(new THREE.Vector3(0.85, 0, 0.6));
        if (t < 1.3) {
          iMesh.position.lerpVectors(initStartPos, cartPos, t / 1.3);
          iMesh.lookAt(cartPos.x, iMesh.position.y, cartPos.z);
          walkLimbs(iUD, 18);
          initiator.bubbleEl.textContent = "🧋 Chạy đi mua trà sữa nè!";
          initiator.bubbleEl.classList.remove("hidden");
        } else if (t < 2.6) {
          const k = (t - 1.3) / 1.3;
          iMesh.position.lerpVectors(cartPos, givePos, k);
          iMesh.lookAt(givePos.x, iMesh.position.y, givePos.z);
          walkLimbs(iUD, 16);
          iUD.rightArm.rotation.x = -0.9;
          if (propA) {
            propA.visible = true;
            propA.position.copy(iMesh.position).add(new THREE.Vector3(0, 0.95, 0));
          }
          initiator.bubbleEl.textContent = "🏃 Ship trà sữa full topping tới đây!";
        } else if (t < 3.9) {
          iMesh.position.copy(givePos);
          iMesh.lookAt(targetStartPos.x, iMesh.position.y, targetStartPos.z);
          zeroLimbs(iUD);
          if (propA) {
            propA.visible = true;
            propA.position.copy(targetStartPos).add(new THREE.Vector3(0, 0.95, 0.35));
          }
          if (propB) {
            propB.visible = true;
            propB.position.copy(targetStartPos).add(new THREE.Vector3(0, 1.9 + Math.sin(elapsed * 8) * 0.15, 0));
            propB.rotation.y += dt * 4;
          }
          tUD.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 10)) * 0.16;
          initiator.bubbleEl.textContent = "💖 Mời bạn ly trà sữa nè!";
          target.bubbleEl.textContent = "🥰 Yêu quá đi! Cảm ơn nhìu!!";
          target.bubbleEl.classList.remove("hidden");
        } else {
          if (propA) propA.visible = false;
          if (propB) propB.visible = false;
          tUD.bodyPivot.position.y = 0;
          if (!sameActor) {
            iMesh.position.lerpVectors(givePos, initStartPos, (t - 3.9) / 0.9);
            iMesh.lookAt(initStartPos.x, iMesh.position.y, initStartPos.z);
            walkLimbs(iUD, 14);
          }
        }
      }

      if (t >= inter.duration) {
        this.finishSocialInteraction(inter);
        this.activeInteractions.splice(i, 1);
      }
    }
  }

  setLowQualityMode(enabled) {
    this.lowQualityMode = !!enabled;
    if (this.renderer) {
      this.renderer.setPixelRatio(enabled ? 1 : Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = !enabled;
    }
    if (this.sunLight) {
      this.sunLight.castShadow = !enabled;
    }
    for (const cl of this.clouds || []) {
      cl.grp.visible = !enabled;
    }
    this.cityEnv?.setLowQualityMode(enabled);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    this.controls.update();

    // Update real-time clock sun & cloud cover contrast
    this.updateSunByClock(elapsed);

    // Update Saigon Living City (2-way traffic, pedestrians, pigeons, waving guard)
    this.cityEnv?.update(dt, elapsed);

    // Update 2-character social interactions
    this.updateSocialInteractions(dt, elapsed);

    // Drift Cloud Shadow Gobo & Visible 3D Clouds across the sky
    if (this.cloudTex) {
      this.cloudTex.offset.x = (elapsed * 0.018) % 1;
      this.cloudTex.offset.y = (elapsed * 0.011) % 1;
    }
    for (const cl of this.clouds) {
      cl.grp.position.x += cl.speed * dt;
      if (cl.grp.position.x > 48) cl.grp.position.x = -48;
    }

    // Blinking Server Rack LEDs
    for (let i = 0; i < this.serverLeds.length; i++) {
      this.serverLeds[i].material.emissiveIntensity = Math.sin(elapsed * 6 + i * 1.7) > 0 ? 2.2 : 0.3;
    }

    for (const actor of this.chibiActors.values()) {
      if (actor.inSocialAnim) continue;
      const { mesh, animState, deskPos, deskRotY, bubbleEl } = actor;
      const {
        bodyPivot,
        bike,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        helmet,
        coffeeProp,
        faceMat,
        happyFaceTex,
        dizzyFaceTex,
        dizzyRing,
        glbMixer
      } = mesh.userData;

      actor.animTime += dt;
      if (glbMixer) glbMixer.update(dt);

      const setFace = (tex) => {
        if (faceMat.map !== tex) {
          faceMat.map = tex;
          faceMat.needsUpdate = true;
        }
      };

      setFace(happyFaceTex);
      dizzyRing.visible = false;
      helmet.visible = false;
      coffeeProp.visible = false;

      if (animState === "commuting") {
        bike.visible = true;
        helmet.visible = true;
        mesh.visible = true;
        bodyPivot.rotation.set(0, 0, 0);
        bodyPivot.position.y = 0.34 + Math.sin(elapsed * 12) * 0.02;
        actor.roadOffset += actor.roadDir * dt * 2.8;
        if (actor.roadOffset > 13.5) actor.roadDir = -1;
        if (actor.roadOffset < -13.5) actor.roadDir = 1;
        mesh.position.set(actor.roadOffset, 0.08, actor.roadDir > 0 ? 16.5 : 12.2);
        mesh.rotation.y = actor.roadDir > 0 ? Math.PI / 2 : -Math.PI / 2;

        if (bike.userData.wFront) {
          bike.userData.wFront.rotation.x += dt * 10;
          bike.userData.wBack.rotation.x += dt * 10;
        }
        bubbleEl.classList.add("hidden");
      } else if (animState === "early_coffee") {
        // 0..1.4s: ride scooter to parking shed -> 1.4..3.2s: walk to Take-away Coffee Cart ->
        // 3.2..5.5s: order coffee (♪ ♥) -> 5.5..8.5s: hold coffee & stroll through UP MEDIA door to desk!
        const t = actor.animTime;
        const parkPos = new THREE.Vector3(10.2, 0.1, 8.8);
        const cartPos = new THREE.Vector3(-4.4, 0.12, 10.2);
        const doorPos = new THREE.Vector3(0, 0.14, 7.2);

        if (t < 1.4) {
          bike.visible = true;
          helmet.visible = true;
          const k = t / 1.4;
          mesh.position.lerpVectors(new THREE.Vector3(0, 0.08, 12.2), parkPos, k);
          mesh.lookAt(parkPos);
          bubbleEl.textContent = "🛵 Tấp vào bãi gửi xe...";
          bubbleEl.classList.remove("hidden");
        } else if (t < 3.2) {
          bike.visible = false;
          helmet.visible = false;
          const k = (t - 1.4) / 1.8;
          mesh.position.lerpVectors(parkPos, cartPos, k);
          mesh.lookAt(cartPos);
          leftLeg.rotation.x = Math.sin(elapsed * 12) * 0.5;
          rightLeg.rotation.x = -Math.sin(elapsed * 12) * 0.5;
          bubbleEl.textContent = "☀️ Đi sớm ghé làm ly cà phê!";
          bubbleEl.classList.remove("hidden");
        } else if (t < 5.5) {
          bike.visible = false;
          mesh.position.copy(cartPos);
          mesh.lookAt(-4.4, 0.12, 9.4);
          leftLeg.rotation.x = 0;
          rightLeg.rotation.x = 0;
          bodyPivot.position.y = Math.abs(Math.sin(elapsed * 6)) * 0.06;
          bubbleEl.textContent = "♪ ♥ Cho 1 ly cà phê sữa đá!";
          bubbleEl.classList.remove("hidden");
        } else if (t < 6.8) {
          bike.visible = false;
          coffeeProp.visible = true;
          rightArm.rotation.x = -0.8;
          const k = (t - 5.5) / 1.3;
          mesh.position.lerpVectors(cartPos, doorPos, k);
          mesh.lookAt(doorPos);
          leftLeg.rotation.x = Math.sin(elapsed * 11) * 0.45;
          rightLeg.rotation.x = -Math.sin(elapsed * 11) * 0.45;
          bubbleEl.textContent = "☕ Ung dung vào văn phòng...";
          bubbleEl.classList.remove("hidden");
        } else if (t < 8.6) {
          bike.visible = false;
          coffeeProp.visible = true;
          rightArm.rotation.x = -0.8;
          const k = (t - 6.8) / 1.8;
          mesh.position.lerpVectors(doorPos, deskPos, k);
          mesh.lookAt(deskPos);
          leftLeg.rotation.x = Math.sin(elapsed * 11) * 0.45;
          rightLeg.rotation.x = -Math.sin(elapsed * 11) * 0.45;
          bubbleEl.textContent = "☕ Sẵn sàng làm việc!";
          bubbleEl.classList.remove("hidden");
        } else {
          actor.animState = "working";
          leftLeg.rotation.x = 0;
          rightLeg.rotation.x = 0;
          rightArm.rotation.x = 0;
          bubbleEl.classList.add("hidden");
        }
      } else if (animState === "offline" || animState === "checked_out") {
        bike.visible = false;
        mesh.visible = true; // Never disappear! Walk & hang out at city stores/cafes!
        bodyPivot.rotation.set(0, 0, 0);
        bodyPivot.position.y = 0;
        const idxOffset = (actor.empIndex || 0) * 1.4;
        const act = actor.logoutActivity || "coffee";
        let cx = -16.5;
        let cz = 8.4;
        let walkAmp = 2.4;
        if (act === "vincom") {
          cx = 0;
          cz = 39.2;
          walkAmp = 5.2;
        } else if (act === "cinema") {
          cx = -38.5;
          cz = 39.2;
          walkAmp = 3.2;
        } else if ((actor.empIndex || 0) % 2 === 1) {
          cx = 16.5;
          cz = 8.4;
        }
        const phase = elapsed * 0.45 + idxOffset;
        const px = cx + Math.sin(phase) * walkAmp;
        const dir = Math.cos(phase) >= 0 ? 1 : -1;
        mesh.position.set(px, 0.1, cz);
        mesh.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        leftLeg.rotation.x = Math.sin(elapsed * 7) * 0.4;
        rightLeg.rotation.x = -Math.sin(elapsed * 7) * 0.4;
        coffeeProp.visible = act === "coffee";
        bubbleEl.classList.add("hidden");
      } else if (animState === "absent") {
        bike.visible = false;
        mesh.visible = true;
        bodyPivot.rotation.set(0, 0, 0);
        bodyPivot.position.y = 0;
        mesh.position.set(-13.8, 0.08, 9.5);
        mesh.rotation.y = 0;
        bubbleEl.textContent = "💤 Vắng mặt";
        bubbleEl.classList.remove("hidden");
      } else if (animState === "happy_run") {
        bike.visible = false;
        mesh.visible = true;
        const duration = 2.6;
        const t = Math.min(actor.animTime / duration, 1);
        const start = new THREE.Vector3(0, 0.14, 8.8);
        mesh.position.lerpVectors(start, deskPos, t);
        mesh.position.y += Math.abs(Math.sin(t * Math.PI * 8)) * 0.22;
        mesh.lookAt(deskPos.x, mesh.position.y, deskPos.z);

        leftLeg.rotation.x = Math.sin(elapsed * 16) * 0.65;
        rightLeg.rotation.x = -Math.sin(elapsed * 16) * 0.65;
        leftArm.rotation.x = -Math.sin(elapsed * 16) * 0.55;
        rightArm.rotation.x = Math.sin(elapsed * 16) * 0.55;

        bubbleEl.textContent = "✨ Tung tăng đi làm!";
        bubbleEl.classList.remove("hidden");
        if (t >= 1) {
          actor.animState = "working";
          leftLeg.rotation.x = 0;
          rightLeg.rotation.x = 0;
          leftArm.rotation.x = 0;
          rightArm.rotation.x = 0;
        }
      } else if (animState === "late_trip") {
        // 0..1.0s: run hurriedly -> 1.0..2.6s: trip & fall flat -> 2.6..4.0s: crawl to Timekeeping Machine (1.9, 7.2) ->
        // 4.0..5.0s: scan face at machine -> 5.0..6.8s: sulk to desk!
        bike.visible = false;
        mesh.visible = true;
        setFace(dizzyFaceTex);
        const t = actor.animTime;
        const gatePos = new THREE.Vector3(0, 0.14, 8.8);
        const tripPos = new THREE.Vector3(0, 0.14, 7.4);
        const scannerPos = new THREE.Vector3(1.9, 0.14, 7.3);

        if (t < 1.0) {
          mesh.position.lerpVectors(gatePos, tripPos, t / 1.0);
          mesh.lookAt(tripPos);
          leftLeg.rotation.x = Math.sin(elapsed * 22) * 0.8;
          rightLeg.rotation.x = -Math.sin(elapsed * 22) * 0.8;
          leftArm.rotation.x = -Math.sin(elapsed * 22) * 0.7;
          rightArm.rotation.x = Math.sin(elapsed * 22) * 0.7;
          bubbleEl.textContent = "💦 Chết rồi trễ giờ!";
          bubbleEl.classList.remove("hidden");
        } else if (t < 2.6) {
          mesh.position.copy(tripPos);
          bodyPivot.rotation.x = Math.PI / 2;
          bodyPivot.position.y = 0.25;
          dizzyRing.visible = true;
          dizzyRing.rotation.y = elapsed * 5.5;
          dizzyRing.position.set(0, 0.75, 0.8);
          bubbleEl.textContent = "💫💦 Á đau quá! (Vấp té)";
          bubbleEl.classList.remove("hidden");
        } else if (t < 4.0) {
          const k = (t - 2.6) / 1.4;
          bodyPivot.rotation.x = 0.55; // crawling/limping posture
          bodyPivot.position.y = 0.08;
          mesh.position.lerpVectors(tripPos, scannerPos, k);
          mesh.lookAt(scannerPos);
          dizzyRing.visible = true;
          dizzyRing.rotation.y = elapsed * 4;
          dizzyRing.position.set(0, 1.75, 0);
          bubbleEl.textContent = "🤕 Bò vào máy chấm công...";
          bubbleEl.classList.remove("hidden");
        } else if (t < 5.0) {
          bodyPivot.rotation.set(0, 0, 0);
          bodyPivot.position.y = 0;
          mesh.position.copy(scannerPos);
          mesh.lookAt(1.9, 0.14, 7.1);
          bubbleEl.textContent = "📸 Quẹt máy chấm công (Đi trễ)!";
          bubbleEl.classList.remove("hidden");
        } else if (t < 6.8) {
          bodyPivot.rotation.set(0, 0, 0);
          bodyPivot.position.y = 0;
          const k = (t - 5.0) / 1.8;
          mesh.position.lerpVectors(scannerPos, deskPos, k);
          mesh.lookAt(deskPos.x, mesh.position.y, deskPos.z);
          leftLeg.rotation.x = Math.sin(elapsed * 8) * 0.35;
          rightLeg.rotation.x = -Math.sin(elapsed * 8) * 0.35;
          bubbleEl.textContent = "😓 Lủi thủi về bàn...";
          bubbleEl.classList.remove("hidden");
        } else {
          actor.animState = "working";
          leftLeg.rotation.x = 0;
          rightLeg.rotation.x = 0;
          bubbleEl.classList.add("hidden");
        }
      } else {
        bike.visible = false;
        mesh.visible = true;
        bodyPivot.rotation.set(0, 0, 0);
        bodyPivot.position.y = Math.sin(elapsed * 4 + actor.roadOffset) * 0.03;
        mesh.position.copy(deskPos);
        if (actor.deskLookTarget) {
          mesh.lookAt(actor.deskLookTarget.x, mesh.position.y, actor.deskLookTarget.z);
        } else {
          mesh.rotation.y = deskRotY + Math.PI;
        }
        leftArm.rotation.x = -0.65 + Math.sin(elapsed * 11) * 0.14;
        rightArm.rotation.x = -0.65 - Math.sin(elapsed * 11) * 0.14;
        bubbleEl.classList.add("hidden");
      }

      const headWorld = mesh.position.clone().add(new THREE.Vector3(0, 1.9, 0));
      headWorld.project(this.camera);
      const sx = (headWorld.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-headWorld.y * 0.5 + 0.5) * window.innerHeight;
      actor.nameEl.style.left = `${sx}px`;
      actor.nameEl.style.top = `${sy}px`;
      actor.bubbleEl.style.left = `${sx}px`;
      actor.bubbleEl.style.top = `${sy - 24}px`;
    }

    const zoom = this.camera.zoom;
    this.cityEnv?.setZoomHideOuter(zoom > 1.85);

    const hideTaskDetails = this.chibiActors.size > 15 && zoom < 1.1;
    for (const [, actor] of this.chibiActors) {
      const taskEl = actor.nameEl?.querySelector(".nameplate-task");
      if (taskEl) taskEl.style.display = hideTaskDetails ? "none" : "";
    }

    for (const rl of this.roomLabels) {
      const p = rl.pos.clone().project(this.camera);
      rl.el.style.left = `${(p.x * 0.5 + 0.5) * window.innerWidth}px`;
      rl.el.style.top = `${(-p.y * 0.5 + 0.5) * window.innerHeight}px`;
      if (zoom < 0.78) {
        rl.el.style.opacity = "0";
        rl.el.style.transform = "translate(-50%, -50%) scale(0.75)";
      } else {
        rl.el.style.opacity = "1";
        rl.el.style.transform = `translate(-50%, -50%) scale(${Math.min(1, zoom)})`;
      }
    }

    if (this.lowQualityMode) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }
}
