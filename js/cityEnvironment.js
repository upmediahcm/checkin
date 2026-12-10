import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { createContactShadow, getSoftGlowTexture, getSoftHeadlightPoolTexture } from "./materials.js";
import { createChibiMesh, createDetailedScooterMesh } from "./chibi.js?v=20261209_9";

/**
 * Normalizes any loaded .glb model using Box3 to targetHeight,
 * places its bottom flush at position.y, rotates by rotationY,
 * and enables castShadow + receiveShadow on all meshes.
 */
export function normalizeAndPlaceModel(gltf, targetHeight, position, rotationY = 0) {
  const model = gltf.scene.clone(true);
  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = targetHeight / Math.max(0.01, size.y);
  model.scale.setScalar(scale);

  // Recompute bounding box after scaling so bottom sits flush on ground/sidewalk
  model.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);

  model.position.set(
    position.x - center.x,
    position.y - scaledBox.min.y,
    position.z - center.z
  );
  model.rotation.y = rotationY;
  return model;
}

function makeBannerTex(bg, fg, line1, line2 = "", accent = null) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 320;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 320);
  if (accent) {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 1004, 300);
  }
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 84px Nunito, sans-serif";
  ctx.fillText(line1, 512, line2 ? 115 : 160);
  if (line2) {
    ctx.font = "800 42px Nunito, sans-serif";
    ctx.fillText(line2, 512, 228);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeRoundLogoTex(bg, fg, line1, line2 = "") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(256, 256, 226, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 58px Nunito, sans-serif";
  ctx.fillText(line1, 256, line2 ? 215 : 256);
  if (line2) {
    ctx.font = "800 42px Nunito, sans-serif";
    ctx.fillText(line2, 256, 295);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class SaigonCityEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.outerBuildingsGroup = new THREE.Group();
    this.root.add(this.outerBuildingsGroup);

    this.vehicles = [];
    this.vehicleLights = [];
    this.pedestrians = [];
    this.pigeons = [];
    this.securityGuard = null;
    this.guardWaveTimer = 0;

    this.buildExtendedSidewalksAndInfrastructure();
    this.buildSurroundingCityBlocks();
    this.buildUpMediaExteriorAndParking();
    this.buildHighlandsCoffee();
    this.buildTrungNguyenLegend();
    this.buildMBBank();
    this.buildPetrolimexStation();
    this.buildTousLesJours();
    this.buildGS25Stores();
    this.buildWinMartPlus();
    this.buildFashionBoutique();
    this.buildBookstore();
    this.buildEntertainmentZone();
    this.buildBanhMiCart();
    this.buildTakeAwayCoffeeCart();
    this.buildInstancedStreetProps();
    this.buildTrafficAndAmbientNPCs();
    this.buildCommercialAirliner();
    this.cityItemMap = new Map();
    this._lastRemovedCityIds = [];
    let builtIdx = 0;
    for (const child of this.outerBuildingsGroup.children) {
      if (child.userData?.isMetroViaduct) continue;
      const cid = `built_${builtIdx++}`;
      child.userData.cityItemId = cid;
      child.userData.dragMeta = { kind: "built_city", id: cid };
      child.userData._origPos = child.position.clone();
      this.cityItemMap.set(cid, child);
    }
    this.loadRealGLBCityAssets();
  }

  getRemovableCityRoots() {
    return Array.from(this.cityItemMap.values()).filter((obj) => obj.visible);
  }

  applyRemovedCityIds(removedIds = []) {
    this._lastRemovedCityIds = removedIds;
    const set = new Set(removedIds);
    for (const [id, obj] of this.cityItemMap.entries()) {
      obj.visible = !set.has(id);
    }
  }

  applyMovedCityPositions(movedMap = {}) {
    this._lastMovedCityPositions = movedMap;
    for (const [id, obj] of this.cityItemMap.entries()) {
      const m = movedMap[id];
      if (m) {
        obj.position.x = m.x;
        obj.position.z = m.z;
      } else if (obj.userData._origPos) {
        obj.position.x = obj.userData._origPos.x;
        obj.position.z = obj.userData._origPos.z;
      }
    }
  }

  buildCommercialAirliner() {
    const plane = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.25 });
    const grayBellyMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.3 });
    const tailGrayMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.35 });
    const engineMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.6 });
    const cockpitMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.8 });

    // Sleek cylindrical fuselage + tapered nose & tail cone
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 4.6, 18), whiteMat);
    body.rotation.z = Math.PI / 2;
    plane.add(body);

    const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 4.4, 16, 1, false, Math.PI * 0.65, Math.PI * 0.7), grayBellyMat);
    belly.rotation.z = Math.PI / 2;
    plane.add(belly);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), whiteMat);
    nose.scale.set(1.9, 1, 1);
    nose.position.set(2.3, 0, 0);
    plane.add(nose);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.46), cockpitMat);
    cockpit.position.set(2.58, 0.14, 0);
    cockpit.rotation.z = -0.25;
    plane.add(cockpit);

    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 16), whiteMat);
    tailCone.rotation.z = Math.PI / 2;
    tailCone.position.set(-3.0, 0.05, 0);
    plane.add(tailCone);

    // Swept main wings + twin under-wing turbofan engines
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 3.1), grayBellyMat);
      wing.position.set(-0.2, -0.08, side * 1.75);
      wing.rotation.y = side * -0.34;
      plane.add(wing);

      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.75, 12), engineMat);
      engine.rotation.z = Math.PI / 2;
      engine.position.set(0.15, -0.25, side * 1.25);
      plane.add(engine);

      const hStab = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 1.15), grayBellyMat);
      hStab.position.set(-3.15, 0.12, side * 0.62);
      hStab.rotation.y = side * -0.32;
      plane.add(hStab);
    }

    // Vertical tail fin
    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.08), tailGrayMat);
    vFin.position.set(-3.05, 0.62, 0);
    vFin.rotation.z = 0.28;
    plane.add(vFin);

    // Cabin windows strip
    const winMat = new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0xe2e8f0, emissiveIntensity: 0.35 });
    for (const side of [-1, 1]) {
      const winStrip = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.08, 0.02), winMat);
      winStrip.position.set(0.2, 0.1, side * 0.425);
      plane.add(winStrip);
    }

    // Navigation strobe beacon
    this.planeStrobeMat = new THREE.MeshStandardMaterial({ color: 0xff4757, emissive: 0xff4757, emissiveIntensity: 2.0 });
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), this.planeStrobeMat);
    strobe.position.set(-3.1, 1.16, 0);
    plane.add(strobe);

    plane.scale.setScalar(1.35);
    plane.position.set(-75, 22, -6);
    plane.rotation.y = -0.14;
    this.root.add(plane);
    this.airplane = plane;
    this.airplaneTimer = 4; // First flyby starts after 4s, then repeats every 26s
  }

  async loadRealGLBCityAssets() {
    const loader = new GLTFLoader();
    const loadGLB = (file) =>
      new Promise((resolve) => {
        loader.load(
          `./assets/models/${file}`,
          (gltf) => resolve(gltf),
          undefined,
          () => resolve(null)
        );
      });

    const placements = [
      // Real .glb trees & plaza fountain only (non-store residential/garage .glb buildings removed)
      { file: "grass-trees-tall.glb", h: 3.6, pos: new THREE.Vector3(-14.5, 0.08, 39.5), rot: 0 },
      { file: "grass-trees.glb", h: 3.0, pos: new THREE.Vector3(15.0, 0.08, 39.5), rot: 0.5 },
      { file: "pavement-fountain.glb", h: 2.2, pos: new THREE.Vector3(-20.0, 0.08, 8.2), rot: 0 }
    ];

    const uniqueFiles = [...new Set(placements.map((p) => p.file))];
    const loadedMap = new Map();
    await Promise.all(
      uniqueFiles.map(async (f) => {
        const gltf = await loadGLB(f);
        if (gltf) loadedMap.set(f, gltf);
      })
    );

    let glbIdx = 0;
    for (const item of placements) {
      const gltf = loadedMap.get(item.file);
      if (gltf) {
        const obj = normalizeAndPlaceModel(gltf, item.h, item.pos, item.rot);
        const gid = `built_glb_${glbIdx++}`;
        obj.userData.cityItemId = gid;
        obj.userData.dragMeta = { kind: "built_city", id: gid };
        obj.userData._origPos = obj.position.clone();
        this.cityItemMap.set(gid, obj);
        if (this._lastRemovedCityIds?.includes(gid)) obj.visible = false;
        if (this._lastMovedCityPositions?.[gid]) {
          obj.position.x = this._lastMovedCityPositions[gid].x;
          obj.position.z = this._lastMovedCityPositions[gid].z;
        }
        this.outerBuildingsGroup.add(obj);
      }
    }
  }

  setZoomHideOuter(hideOuter) {
    if (this.outerBuildingsGroup) {
      this.outerBuildingsGroup.visible = !hideOuter;
    }
  }

  triggerGuardWave() {
    this.guardWaveTimer = 3.2;
  }

  buildExtendedSidewalksAndInfrastructure() {
    // Opposite sidewalk across the 28m grand boulevard split cleanly at cross-roads (x = -32..-22, +22..+32)
    const oppSidewalkMat = new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.72 });
    for (const [sx, sw] of [[-44, 24], [0, 44], [44, 24]]) {
      const oppWalk = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.14, 3.6), oppSidewalkMat);
      oppWalk.position.set(sx, 0.03, 39.8);
      oppWalk.receiveShadow = true;
      this.root.add(oppWalk);
    }

    // Striped Black-and-White Beveled Curbs (InstancedMesh) avoiding cross-roads
    const curbGeo = new THREE.BoxGeometry(1.15, 0.16, 0.24);
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.7 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.7 });
    const whiteCurbs = new THREE.InstancedMesh(curbGeo, whiteMat, 60);
    const blackCurbs = new THREE.InstancedMesh(curbGeo, blackMat, 60);
    const dummy = new THREE.Object3D();
    let wi = 0;
    let bi = 0;

    for (const cz of [10.05, 38.05]) {
      for (let i = 0; i < 42; i++) {
        const cx = -20.4 + i * 1.0;
        if (Math.abs(Math.abs(cx) - 27) < 5.3) continue;
        dummy.position.set(cx, 0.08, cz);
        dummy.updateMatrix();
        if (i % 2 === 0 && wi < 60) whiteCurbs.setMatrixAt(wi++, dummy.matrix);
        else if (bi < 60) blackCurbs.setMatrixAt(bi++, dummy.matrix);
      }
    }
    whiteCurbs.count = wi;
    blackCurbs.count = bi;
    this.root.add(whiteCurbs, blackCurbs);

    // Manhole covers & drainage grates
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x343a40, metalness: 0.65, roughness: 0.5 });
    for (const mx of [-9.5, -1.5, 6.5]) {
      const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 14), ironMat);
      manhole.position.set(mx, 0.09, 10.6);
      const grate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.02, 0.32), ironMat);
      grate.position.set(mx + 1.4, 0.085, 10.25);
      this.root.add(manhole, grate);
    }

    // Tactile yellow pedestrian guide strip on UP MEDIA sidewalk
    const tactile = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.015, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xfcc419, roughness: 0.65 })
    );
    tactile.position.set(0, 0.11, 9.5);
    this.root.add(tactile);

    // Concrete Utility Poles with black telecom cable coils + Electrical Cabinets + Traffic Signs + Hydrants
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xadb5bd, roughness: 0.85 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.7 });
    for (const px of [-10.5, 0.5, 10.5]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.4, 10), concreteMat);
      pole.position.set(px, 2.2, 38.8);
      pole.castShadow = true;
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 14), cableMat);
      coil.position.set(px, 3.6, 38.68);
      this.root.add(pole, coil);
    }

    // Electrical Utility Box + Red Fire Hydrant + Vietnamese Traffic Sign
    const elecBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.15, 0.38), concreteMat);
    elecBox.position.set(-10.8, 0.65, 9.6);
    elecBox.castShadow = true;
    const hydrant = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, 0.55, 10),
      new THREE.MeshStandardMaterial({ color: 0xe03131, roughness: 0.35 })
    );
    hydrant.position.set(8.6, 0.35, 9.6);
    const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 8), concreteMat);
    signPole.position.set(-7.6, 1.1, 9.6);
    const signDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.04, 18),
      new THREE.MeshStandardMaterial({ color: 0x1971c2, roughness: 0.3 })
    );
    signDisc.rotation.x = Math.PI / 2;
    signDisc.position.set(-7.6, 2.05, 9.6);
    this.root.add(elecBox, hydrant, signPole, signDisc);

    // Bus Stop Shelter across the street
    const busStop = new THREE.Group();
    busStop.position.set(6.5, 0.1, 38.9);
    const bsMat = new THREE.MeshStandardMaterial({ color: 0x1971c2, metalness: 0.5, roughness: 0.35 });
    const bsRoof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 1.1), bsMat);
    bsRoof.position.y = 2.0;
    bsRoof.castShadow = true;
    for (const bx of [-1.2, 1.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.0, 8), bsMat);
      post.position.set(bx, 1.0, -0.4);
      busStop.add(post);
    }
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.45), bsMat);
    bench.position.set(0, 0.48, -0.2);
    busStop.add(bsRoof, bench);
    this.root.add(busStop);
  }

  buildSurroundingCityBlocks() {
    // Vibrant Multi-Colored Apartments & Shophouses with Sharp 512x512 Architectural PBR Facades
    const palette = [
      { wallHex: "#ff8787", wall: 0xff8787, trim: 0xffe3e3, awning: 0xe03131, accent: "#c92a2a" },
      { wallHex: "#74c0fc", wall: 0x74c0fc, trim: 0xe7f5ff, awning: 0x1971c2, accent: "#1864ab" },
      { wallHex: "#ffd43b", wall: 0xffd43b, trim: 0xfff9db, awning: 0xf08c00, accent: "#e67700" },
      { wallHex: "#63e6be", wall: 0x63e6be, trim: 0xe6fcf5, awning: 0x099268, accent: "#087f5b" },
      { wallHex: "#b197fc", wall: 0xb197fc, trim: 0xf3f0ff, awning: 0x6741d9, accent: "#5f3dc4" },
      { wallHex: "#ffa94d", wall: 0xffa94d, trim: 0xfff4e6, awning: 0xd9480f, accent: "#d9480f" },
      { wallHex: "#f8f9fa", wall: 0xf8f9fa, trim: 0xdee2e6, awning: 0x334155, accent: "#475569" }
    ];

    const makeFacadeTexture = (style) => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");

      ctx.fillStyle = style.wallHex;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)";
        ctx.fillRect((i * 73) % 512, (i * 137) % 512, 6, 3);
      }

      const rows = 4;
      const cols = 4;
      const cellW = 512 / cols;
      const cellH = 512 / rows;
      for (let r = 0; r < rows; r++) {
        const y0 = r * cellH;
        ctx.fillStyle = "rgba(0,0,0,0.14)";
        ctx.fillRect(0, y0, 512, 6);
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fillRect(0, y0 + 6, 512, 4);

        for (let col = 0; col < cols; col++) {
          const x0 = col * cellW;
          const wx = x0 + 18;
          const wy = y0 + 20;
          const ww = cellW - 36;
          const wh = cellH - 38;

          ctx.fillStyle = "#1e293b";
          ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

          const lit = (r * 3 + col) % 3 !== 0;
          const grad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
          if (lit) {
            grad.addColorStop(0, "#fff3bf");
            grad.addColorStop(0.55, "#ffd43b");
            grad.addColorStop(1, "#74c0fc");
          } else {
            grad.addColorStop(0, "#38bdf8");
            grad.addColorStop(0.6, "#1e3a5f");
            grad.addColorStop(1, "#0f172a");
          }
          ctx.fillStyle = grad;
          ctx.fillRect(wx, wy, ww, wh);

          ctx.fillStyle = "#e2e8f0";
          ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
          ctx.fillRect(wx, wy + wh * 0.45, ww, 3);

          ctx.fillStyle = style.accent;
          ctx.fillRect(wx - 6, wy + wh + 2, ww + 12, 6);
        }
      }

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      return tex;
    };

    const facadeMats = palette.map((st) => {
      const map = makeFacadeTexture(st);
      return new THREE.MeshStandardMaterial({
        map,
        roughness: 0.42,
        metalness: 0.12
      });
    });

    const glassLobbyMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.55,
      roughness: 0.08,
      clearcoat: 1.0
    });
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.25 });

    const addVibrantBuilding = (x, z, w, h, d, styleIdx) => {
      const style = palette[styleIdx % palette.length];
      const fMat = facadeMats[styleIdx % facadeMats.length].clone();
      fMat.map = fMat.map.clone();
      fMat.map.needsUpdate = true;
      fMat.map.repeat.set(Math.max(1, Math.round(w / 5)), Math.max(1, Math.round(h / 7)));

      const grp = new THREE.Group();
      grp.position.set(x, 0, z);

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fMat);
      body.position.y = h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      grp.add(body);

      const lobby = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 2.0, d + 0.12), glassLobbyMat);
      lobby.position.y = 1.05;
      grp.add(lobby);

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.88, 0.16, 0.85),
        new THREE.MeshStandardMaterial({ color: style.awning, roughness: 0.45 })
      );
      awning.position.set(0, 2.2, d / 2 + 0.35);
      awning.rotation.x = 0.2;
      grp.add(awning);

      const floors = Math.max(2, Math.floor(h / 2.6));
      const trimMat = new THREE.MeshStandardMaterial({ color: style.trim, roughness: 0.5 });
      for (let f = 1; f < floors; f++) {
        if (f % 2 === 1) {
          const balc = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.14, d + 0.42), trimMat);
          balc.position.y = f * 2.55;
          balc.castShadow = true;
          grp.add(balc);
        }
      }

      const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.32, d + 0.35), trimMat);
      roof.position.y = h + 0.16;
      grp.add(roof);

      const penthouse = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.35, 1.1, d * 0.35),
        new THREE.MeshStandardMaterial({ color: style.wall, roughness: 0.6 })
      );
      penthouse.position.set(-w * 0.18, h + 0.7, -d * 0.15);
      grp.add(penthouse);

      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 12), tankMat);
      tank.rotation.z = Math.PI / 2;
      tank.position.set(w * 0.22, h + 0.75, d * 0.15);
      grp.add(tank);

      this.outerBuildingsGroup.add(grp);
      return grp;
    };
    this._addVibrantBuilding = addVibrantBuilding;

    // Restored Near-Company & Mid-City Buildings — ALL strictly on grass/sidewalk blocks, NEVER on roads!
    const blocks = [
      // Near-company backdrop right behind UP MEDIA (z = -17..-30, x = [-19..19])
      [-16.5, -17.5, 7.5, 10.5, 6.5, 4],
      [-5.5, -18.5, 8.5, 14.5, 7.0, 1],
      [6.5, -18.5, 8.5, 12.0, 7.0, 3],
      [17.0, -17.0, 7.0, 9.5, 6.5, 5],
      [-12.0, -29.0, 9.0, 16.5, 7.5, 0],
      [2.0, -30.0, 10.5, 19.0, 8.0, 6],
      [15.5, -28.5, 8.5, 13.5, 7.5, 2],

      // West grass block (x <= -36, safely west of -32 cross-road)
      [-54.5, 4.4, 7.2, 11.0, 6.8, 2],
      [-50.5, -10.5, 7.5, 13.5, 7.0, 1],
      [-39.0, -22.5, 8.0, 12.0, 7.0, 5],
      [-51.0, -23.0, 8.5, 16.0, 7.5, 4],
      [-50.5, 43.2, 8.0, 14.0, 7.5, 0],
      [-39.5, 55.5, 8.5, 15.5, 7.5, 3],
      [-52.0, 56.0, 9.0, 18.0, 8.0, 1],

      // East grass block (x >= +36, safely east of +32 cross-road)
      [55.0, 4.4, 7.2, 11.5, 6.8, 0],
      [39.0, -10.0, 7.5, 10.0, 6.8, 3],
      [49.5, -11.5, 8.0, 14.5, 7.2, 6],
      [40.0, -23.5, 8.0, 13.0, 7.0, 2],
      [52.0, -24.0, 8.5, 17.0, 7.5, 4],
      [47.5, 43.2, 8.0, 13.5, 7.5, 5],
      [39.0, 55.5, 8.5, 16.0, 7.5, 1],
      [51.5, 56.0, 9.0, 19.0, 8.0, 6],

      // South grass block behind Vincom / Fashion / Bookstore (z = 56..66, x = [-19..19])
      [-15.5, 56.5, 8.5, 14.0, 7.5, 5],
      [0.0, 59.5, 11.5, 19.5, 8.5, 1],
      [15.5, 56.5, 8.5, 13.5, 7.5, 0]
    ];
    for (const [bx, bz, bw, bh, bd, stIdx] of blocks) {
      addVibrantBuilding(bx, bz, bw, bh, bd, stIdx);
    }

    // Distant Avenue Trees (InstancedMesh)
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.25, 1.5, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 });
    const crownGeo = new THREE.DodecahedronGeometry(0.95, 1);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x2f9e44, roughness: 0.78 });
    const aveTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 16);
    const aveCrowns = new THREE.InstancedMesh(crownGeo, crownMat, 16);
    const dummy = new THREE.Object3D();
    const treeCoords = [
      [-16, 9.5], [-34, 9.5], [-42, 9.5], [16, 9.5], [34, 9.5], [42, 9.5],
      [-16, 39.2], [-34, 39.2], [16, 39.2], [34, 39.2],
      [-18.5, -13], [-15, -16], [15, -16], [18.5, -13], [-33, 2], [33, 2]
    ];
    treeCoords.forEach(([tx, tz], idx) => {
      dummy.position.set(tx, 0.75, tz);
      dummy.updateMatrix();
      aveTrunks.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(tx, 2.0, tz);
      dummy.updateMatrix();
      aveCrowns.setMatrixAt(idx, dummy.matrix);
    });
    this.root.add(aveTrunks, aveCrowns);
    this.buildElevatedOverpass();
  }

  buildDistantSkyline() {
    // Solid Opaque Pastel Blocks with Soft Blurry Window Frames — NEVER placed on roads!
    const softWinTex = (() => {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 512;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 256, 512);

      // Soft blurred pastel-friendly window frames
      ctx.filter = "blur(3px)";
      for (let y = 16; y < 500; y += 28) {
        for (let x = 14; x < 244; x += 28) {
          const lit = ((x * 7 + y * 11) % 5) === 0;
          ctx.fillStyle = lit ? "rgba(255, 250, 210, 0.72)" : "rgba(100, 116, 139, 0.24)";
          ctx.fillRect(x, y, 16, 16);
        }
      }
      ctx.filter = "none";
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2, 3);
      return t;
    })();

    const pastelColors = [
      0xfbcfe8, // Pastel Pink
      0xbae6fd, // Baby Blue
      0xa7f3d0, // Pastel Mint
      0xddd6fe, // Soft Lavender
      0xfef08a, // Butter Yellow
      0xfed7aa, // Pastel Peach
      0xfecdd3, // Soft Coral
      0xa5f3fc  // Pastel Aqua
    ];

    const positions = [];
    const totalCandidates = 104;
    for (let i = 0; i < totalCandidates; i++) {
      const angle = (i / totalCandidates) * Math.PI * 2;
      const dist = 78 + (i % 4) * 10.5;
      const bx = Math.cos(angle) * dist;
      const bz = Math.sin(angle) * dist + 14;
      const bw = 6.5 + (i % 3) * 2.2;
      const bh = 16 + ((i * 7) % 22);
      const bd = 6.5 + ((i + 1) % 3) * 2.0;

      // Strictly exclude all road corridors (main boulevard z=[5..43], cross-roads x=[-36..-18] & x=[18..36])
      const onMainRoad = bz + bd / 2 > 5 && bz - bd / 2 < 43;
      const onCrossLeft = Math.abs(bx - -27) < 8.5 + bw / 2;
      const onCrossRight = Math.abs(bx - 27) < 8.5 + bw / 2;
      if (onMainRoad || onCrossLeft || onCrossRight) continue;

      positions.push({ bx, bz, bw, bh, bd, i });
    }

    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    const solidPastelMat = new THREE.MeshStandardMaterial({
      map: softWinTex,
      emissive: 0xffffff,
      emissiveMap: softWinTex,
      emissiveIntensity: 0.16,
      roughness: 0.72,
      metalness: 0.05
    });
    const skyline = new THREE.InstancedMesh(towerGeo, solidPastelMat, positions.length);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    positions.forEach((p, idx) => {
      dummy.position.set(p.bx, p.bh / 2, p.bz);
      dummy.scale.set(p.bw, p.bh, p.bd);
      dummy.rotation.y = (p.i % 5) * 0.12;
      dummy.updateMatrix();
      skyline.setMatrixAt(idx, dummy.matrix);
      color.setHex(pastelColors[p.i % pastelColors.length]);
      skyline.setColorAt(idx, color);
    });
    skyline.instanceMatrix.needsUpdate = true;
    if (skyline.instanceColor) skyline.instanceColor.needsUpdate = true;
    this.outerBuildingsGroup.add(skyline);
  }

  buildElevatedOverpass() {
    // Saigon Elevated Metro Line (Viaduct + Steel Rails + Overhead Gantries + Detailed 3-Car Metro Train)
    const concMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.78 });
    const darkConcMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
    const overGroup = new THREE.Group();
    overGroup.userData.isMetroViaduct = true;

    // Box-girder concrete viaduct deck at z = 35.5, y = 4.6 (extended 360m to horizon)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(360, 0.65, 5.2), concMat);
    deck.position.set(0, 4.55, 35.5);
    deck.castShadow = true;
    deck.receiveShadow = true;
    overGroup.add(deck);

    // Ballast bed + twin steel rail tracks + safety parapets
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(360, 0.14, 2.8), darkConcMat);
    ballast.position.set(0, 4.92, 35.5);
    overGroup.add(ballast);

    for (const rz of [34.85, 36.15]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(360, 0.12, 0.12), railMat);
      rail.position.set(0, 5.04, rz);
      overGroup.add(rail);
    }
    for (const bz of [33.05, 37.95]) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(360, 0.65, 0.26), concMat);
      parapet.position.set(0, 5.15, bz);
      overGroup.add(parapet);
    }

    // Concrete piers + Overhead Catenary Power Gantries
    for (let px = -144; px <= 144; px += 12) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 4.5, 12), concMat);
      pier.position.set(px, 2.25, 35.5);
      pier.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 4.2), concMat);
      cap.position.set(px, 4.15, 35.5);
      overGroup.add(pier, cap);

      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.5, 0.14), steelMat);
      mast.position.set(px, 6.25, 33.2);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.0), steelMat);
      arm.position.set(px, 7.45, 34.6);
      overGroup.add(mast, arm);
    }

    // Overhead contact wire
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 360, 6), steelMat);
    wire.rotation.z = Math.PI / 2;
    wire.position.set(0, 7.35, 35.5);
    overGroup.add(wire);

    // Detailed 3-Car Saigon Metro Train Texture (1024x256)
    const trainSideTex = (() => {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 256;
      const ctx = c.getContext("2d");

      // Brushed silver-white metallic body
      const bodyGrad = ctx.createLinearGradient(0, 0, 0, 256);
      bodyGrad.addColorStop(0, "#f8fafc");
      bodyGrad.addColorStop(0.55, "#e2e8f0");
      bodyGrad.addColorStop(1, "#cbd5e1");
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(0, 0, 1024, 256);

      // Signature Saigon Metro Cobalt-Blue & Sky-Cyan Stripes
      ctx.fillStyle = "#1d4ed8";
      ctx.fillRect(0, 168, 1024, 34);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(0, 202, 1024, 14);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 224, 1024, 32);

      // Dark window band + glowing warm cabin windows + sliding double doors
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(18, 42, 988, 96);

      for (let i = 0; i < 8; i++) {
        const x = 36 + i * 122;
        if (i === 1 || i === 4 || i === 6) {
          // Metallic double passenger doors with yellow safety line
          ctx.fillStyle = "#cbd5e1";
          ctx.fillRect(x, 38, 92, 184);
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 3;
          ctx.strokeRect(x, 38, 46, 184);
          ctx.strokeRect(x + 46, 38, 46, 184);
          ctx.fillStyle = "#1e293b";
          ctx.fillRect(x + 8, 52, 30, 68);
          ctx.fillRect(x + 54, 52, 30, 68);
          ctx.fillStyle = "#facc15";
          ctx.fillRect(x, 214, 92, 8);
        } else {
          // Wide passenger window with warm lit interior
          const winGrad = ctx.createLinearGradient(x, 52, x, 128);
          winGrad.addColorStop(0, "#38bdf8");
          winGrad.addColorStop(0.45, "#fef3c7");
          winGrad.addColorStop(1, "#fde68a");
          ctx.fillStyle = winGrad;
          ctx.fillRect(x, 52, 98, 74);
        }
      }

      // Metro Line 1 badge
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 18px Arial, sans-serif";
      ctx.fillText("METRO LINE 1 • HCMC", 40, 190);

      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    })();

    const trainGroup = new THREE.Group();
    trainGroup.position.set(-40, 5.1, 35.5);

    const carSideMat = new THREE.MeshStandardMaterial({ map: trainSideTex, roughness: 0.25, metalness: 0.45 });
    const carRoofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.35 });
    const bogieMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.5 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.25, metalness: 0.4 });
    const headLightMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 2.0 });
    const tailLightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 });

    // Build 3 articulated metro cars (-11.2, 0, +11.2)
    for (let cIdx = -1; cIdx <= 1; cIdx++) {
      const car = new THREE.Group();
      car.position.x = cIdx * 10.6;

      const body = new THREE.Mesh(new THREE.BoxGeometry(10.0, 2.25, 2.15), [
        carRoofMat, carRoofMat, carRoofMat, bogieMat, carSideMat, carSideMat
      ]);
      body.position.y = 1.38;
      body.castShadow = true;
      car.add(body);

      // Rooftop AC units & pantograph on center car
      for (const acx of [-2.4, 2.4]) {
        const ac = new THREE.Mesh(new RoundedBoxGeometry(2.1, 0.28, 1.35, 2, 0.06), carRoofMat);
        ac.position.set(acx, 2.64, 0);
        car.add(ac);
      }
      if (cIdx === 0) {
        const panto = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.8), steelMat);
        panto.position.set(0, 2.8, 0);
        car.add(panto);
      }

      // Underbody bogies & wheels
      for (const bx of [-3.2, 3.2]) {
        const bogie = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.35, 1.85), bogieMat);
        bogie.position.set(bx, 0.22, 0);
        car.add(bogie);
      }

      // Aerodynamic front & rear driver cabs
      if (cIdx === 1) {
        const nose = new THREE.Mesh(new RoundedBoxGeometry(1.4, 1.95, 2.12, 3, 0.35), noseMat);
        nose.position.set(5.15, 1.25, 0);
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 1.7), bogieMat);
        windshield.position.set(5.78, 1.55, 0);
        windshield.rotation.z = -0.25;
        car.add(nose, windshield);
        for (const lz of [-0.68, 0.68]) {
          const hl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), headLightMat);
          hl.position.set(5.85, 0.72, lz);
          car.add(hl);
        }
      } else if (cIdx === -1) {
        const tail = new THREE.Mesh(new RoundedBoxGeometry(1.4, 1.95, 2.12, 3, 0.35), noseMat);
        tail.position.set(-5.15, 1.25, 0);
        car.add(tail);
        for (const lz of [-0.68, 0.68]) {
          const tl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), tailLightMat);
          tl.position.set(-5.85, 0.72, lz);
          car.add(tl);
        }
      }

      // Accordion rubber gangway between cars
      if (cIdx < 1) {
        const gangway = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.95, 1.75), bogieMat);
        gangway.position.set(5.3, 1.32, 0);
        car.add(gangway);
      }

      trainGroup.add(car);
    }

    overGroup.add(trainGroup);
    this.metroTrain = trainGroup;
    this.metroX = -55;
    this.outerBuildingsGroup.add(overGroup);
  }

  buildUpMediaExteriorAndParking() {
    // Modern Steel & Glass Entrance Canopy overhanging UP MEDIA door
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e2229, metalness: 0.85, roughness: 0.25 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xeef7ff,
      transparent: true,
      opacity: 0.35,
      roughness: 0.08,
      clearcoat: 1.0,
      depthWrite: false
    });
    const canopyFrame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 1.7), steelMat);
    canopyFrame.position.set(0, 2.35, 7.65);
    const canopyGlass = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.05, 1.5), glassMat);
    canopyGlass.position.set(0, 2.38, 7.65);
    this.root.add(canopyFrame, canopyGlass);

    // Covered Polycarbonate Motorbike Parking Shed (right side: x=11.6, z=8.2)
    const shed = new THREE.Group();
    shed.position.set(11.6, 0.08, 8.2);
    const polyRoof = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.08, 3.6),
      new THREE.MeshPhysicalMaterial({ color: 0xd0ebff, transparent: true, opacity: 0.48, roughness: 0.15, depthWrite: false })
    );
    polyRoof.position.y = 2.15;
    polyRoof.rotation.x = 0.08;
    shed.add(polyRoof);
    for (const sx of [-2.4, 2.4]) {
      for (const sz of [-1.6, 1.6]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.15, 8), steelMat);
        post.position.set(sx, 1.08, sz);
        shed.add(post);
      }
    }
    this.root.add(shed);

    // Mini Security Booth + Barrier Gate (Barie) + Blue-Uniformed Waving Guard
    const booth = new THREE.Group();
    booth.position.set(3.8, 0.1, 8.8);
    const bBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.75, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x1971c2, roughness: 0.45 })
    );
    bBody.position.y = 0.88;
    bBody.castShadow = true;
    const bRoof = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 1.15), steelMat);
    bRoof.position.y = 1.82;
    const barie = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.08, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xff4757, roughness: 0.4 })
    );
    barie.position.set(-1.3, 0.92, 0.4);
    booth.add(bBody, bRoof, barie);
    this.root.add(booth);

    // Waving Chibi Security Guard (preset 9 = blue shirt)
    this.securityGuard = createChibiMesh(9);
    this.securityGuard.position.set(3.1, 0.1, 9.1);
    this.securityGuard.rotation.y = -0.35;
    this.root.add(this.securityGuard);
  }

  buildHighlandsCoffee() {
    const grp = new THREE.Group();
    // Placed on left grass/sidewalk block next to UP MEDIA (safely east of -22 cross-road)
    grp.position.set(-16.5, 0.1, 4.4);
    grp.rotation.y = Math.PI;

    const burgundyMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.42, metalness: 0.25 });
    const darkCharcoal = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.6 });
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xffd43b, emissive: 0xffb703, emissiveIntensity: 0.8 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xfff5e6, transparent: true, opacity: 0.32, roughness: 0.08, depthWrite: false });

    // Ground floor dark frame + glass storefront (smooth rounded edges)
    const baseBody = new THREE.Mesh(new RoundedBoxGeometry(7.6, 2.1, 4.4, 3, 0.35), darkCharcoal);
    baseBody.position.y = 1.05;
    baseBody.castShadow = true;
    grp.add(baseBody);

    const windowGlass = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.55, 0.1), glassMat);
    windowGlass.position.set(0, 0.95, -2.22);
    grp.add(windowGlass);

    // Upper burgundy perforated-metal wave facade with smooth rounded corner (matching Photo 1)
    const upperFacade = new THREE.Mesh(new RoundedBoxGeometry(7.8, 2.9, 4.5, 4, 0.65), burgundyMat);
    upperFacade.position.y = 3.55;
    upperFacade.castShadow = true;
    grp.add(upperFacade);

    // Golden LED horizontal wave trim strips
    for (const ty of [2.15, 3.35, 4.95]) {
      const trim = new THREE.Mesh(new RoundedBoxGeometry(7.9, 0.06, 4.6, 3, 0.03), goldTrimMat);
      trim.position.y = ty;
      grp.add(trim);
    }

    // Round white HIGHLANDS COFFEE medallion with crisp logo texture on upper corner
    const hlLogoTex = makeRoundLogoTex("#7f1d1d", "#FFFFFF", "HIGHLANDS", "COFFEE");
    const medallion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 0.14, 28),
      [
        new THREE.MeshStandardMaterial({ color: 0xffffff }),
        new THREE.MeshStandardMaterial({ map: hlLogoTex, emissive: 0xffffff, emissiveMap: hlLogoTex, emissiveIntensity: 0.45 }),
        new THREE.MeshStandardMaterial({ map: hlLogoTex, emissive: 0xffffff, emissiveMap: hlLogoTex, emissiveIntensity: 0.45 })
      ]
    );
    medallion.rotation.x = Math.PI / 2;
    medallion.position.set(2.1, 4.1, -2.35);
    grp.add(medallion);

    // Large sharp HIGHLANDS COFFEE ground-floor lightbox sign
    const signTex = makeBannerTex("#7f1d1d", "#FFFFFF", "HIGHLANDS COFFEE", "☕ PHIN SỮA ĐÁ • COLD BREW ĐÀO", "#ffd43b");
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.05, 0.22),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.65 })
    );
    sign.position.set(0, 2.3, -2.32);
    grp.add(sign);

    // Blue pop-up promo tent & Cold Brew standee (matching Photo 1)
    const blueTent = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 0.42, 4),
      new THREE.MeshStandardMaterial({ color: 0x1971c2, roughness: 0.5 })
    );
    blueTent.rotation.y = Math.PI / 4;
    blueTent.position.set(-2.9, 2.0, -3.2);
    grp.add(blueTent);

    // Red vertical feather flags & burgundy patio umbrellas + blue pop-up tent
    for (const fx of [-3.6, 3.6]) {
      const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 6), darkCharcoal);
      fPole.position.set(fx, 1.25, -3.5);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.5, 0.04), new THREE.MeshStandardMaterial({ color: 0xe03131 }));
      flag.position.set(fx, 1.75, -3.5);
      grp.add(fPole, flag);
    }

    for (const ux of [-2.0, 1.8]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.1, 8), darkCharcoal);
      pole.position.set(ux, 1.05, -3.2);
      const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.48, 8), burgundyMat);
      umbrella.position.set(ux, 2.12, -3.2);
      umbrella.castShadow = true;
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 14), darkCharcoal);
      table.position.set(ux, 0.65, -3.2);
      const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.65, 8), darkCharcoal);
      tLeg.position.set(ux, 0.32, -3.2);
      grp.add(pole, umbrella, table, tLeg);

      const cust = createChibiMesh(ux < 0 ? 3 : 8);
      cust.position.set(ux - 0.55, 0.02, -3.2);
      cust.rotation.y = Math.PI / 2;
      grp.add(cust);
    }

    this.outerBuildingsGroup.add(grp);
  }

  buildTrungNguyenLegend() {
    const grp = new THREE.Group();
    // Placed on right grass/sidewalk block next to UP MEDIA (safely west of +22 cross-road)
    grp.position.set(16.5, 0.1, 4.4);
    grp.rotation.y = Math.PI;

    // 512x512 Classical European Cream Stone & Molding Texture
    const stoneTex = (() => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#efe6d8";
      ctx.fillRect(0, 0, 512, 512);
      const rows = 8;
      const cols = 4;
      const rh = 512 / rows;
      const cw = 512 / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let col = -1; col <= cols; col++) {
          const shade = 232 + ((r * 7 + col * 11) % 14) - 7;
          ctx.fillStyle = `rgb(${shade},${shade - 8},${shade - 20})`;
          ctx.fillRect(col * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
          ctx.strokeStyle = "#d5c7b2";
          ctx.lineWidth = 3;
          ctx.strokeRect(col * cw + off, r * rh, cw, rh);
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2, 2);
      return t;
    })();

    const blackMat = new THREE.MeshStandardMaterial({ color: 0x141519, roughness: 0.35, metalness: 0.55 });
    const creamStone = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.6 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf0c419, metalness: 0.85, roughness: 0.25 });
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.2 });
    const umbrellaMat = new THREE.MeshStandardMaterial({ color: 0xf5ebe0, roughness: 0.65 });
    const warmGlass = new THREE.MeshPhysicalMaterial({
      color: 0xfff3bf,
      transparent: true,
      opacity: 0.32,
      emissive: 0xffd43b,
      emissiveIntensity: 0.32,
      depthWrite: false
    });

    // Cream stone 2-story building with classical cornice molding
    const upperBody = new THREE.Mesh(new RoundedBoxGeometry(7.6, 3.2, 4.4, 3, 0.2), creamStone);
    upperBody.position.y = 3.8;
    upperBody.castShadow = true;
    const lowerBody = new THREE.Mesh(new RoundedBoxGeometry(7.6, 2.2, 4.4, 3, 0.2), creamStone);
    lowerBody.position.y = 1.1;
    lowerBody.castShadow = true;
    const cornice = new THREE.Mesh(new RoundedBoxGeometry(7.9, 0.24, 4.7, 2, 0.08), creamStone);
    cornice.position.y = 5.45;
    grp.add(upperBody, lowerBody, cornice);

    // Multi-pane Black-Framed Glass Doors & Storefront Mullions
    const glassDoor = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.85, 0.08), warmGlass);
    glassDoor.position.set(0, 0.95, -2.22);
    grp.add(glassDoor);
    for (let mx = -3.2; mx <= 3.2; mx += 1.06) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.9, 0.14), blackMat);
      mullion.position.set(mx, 0.95, -2.23);
      grp.add(mullion);
    }
    const midTransom = new THREE.Mesh(new THREE.BoxGeometry(6.48, 0.07, 0.14), blackMat);
    midTransom.position.set(0, 1.45, -2.23);
    grp.add(midTransom);

    // Sleek black fascia sign + large crisp TRUNG NGUYÊN LEGEND sign + circular gold Legend medallion
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.2, 0.24), blackMat);
    fascia.position.set(0, 2.4, -2.26);
    const signTex = makeBannerTex("#111111", "#FFD43B", "TRUNG NGUYÊN LEGEND", "THE No.1 COFFEE! • ENERGY COFFEE", "#F0C419");
    const signFace = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 1.0, 0.26),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffe066, emissiveMap: signTex, emissiveIntensity: 0.7 })
    );
    signFace.position.set(0.75, 2.4, -2.28);
    const tnLogoTex = makeRoundLogoTex("#111111", "#FFD43B", "Legend", "No.1");
    const goldDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 0.28, 24),
      [
        goldMat,
        new THREE.MeshStandardMaterial({ map: tnLogoTex, emissive: 0xffd43b, emissiveMap: tnLogoTex, emissiveIntensity: 0.6 }),
        new THREE.MeshStandardMaterial({ map: tnLogoTex, emissive: 0xffd43b, emissiveMap: tnLogoTex, emissiveIntensity: 0.6 })
      ]
    );
    goldDisc.rotation.x = Math.PI / 2;
    goldDisc.position.set(-2.9, 2.4, -2.28);
    grp.add(fascia, signFace, goldDisc);

    // Framed Upper French Windows + Ornate Black Wrought-Iron Balconies
    for (const bx of [-1.8, 1.8]) {
      const balcBase = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 0.55), creamStone);
      balcBase.position.set(bx, 2.98, -2.42);
      const balcRail = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 0.45), blackMat);
      balcRail.position.set(bx, 3.55, -2.42);
      for (let rx = -1.2; rx <= 1.2; rx += 0.3) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 6), blackMat);
        bar.position.set(bx + rx, 3.28, -2.6);
        grp.add(bar);
      }
      const win2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.45, 0.08), warmGlass);
      win2.position.set(bx, 3.9, -2.22);
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.48, 0.14), blackMat);
      winFrame.position.set(bx, 3.9, -2.23);
      grp.add(balcBase, balcRail, win2, winFrame);
    }

    // European Sidewalk Bistro Patio (Round marble bistro tables, cast-iron pedestals, curved chairs, cream umbrellas, espresso cups)
    for (const tx of [-2.4, 0, 2.4]) {
      const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 18), marbleMat);
      tableTop.position.set(tx, 0.72, -3.45);
      tableTop.castShadow = true;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.18, 0.7, 10), blackMat);
      ped.position.set(tx, 0.35, -3.45);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.08, 10), marbleMat);
      cup.position.set(tx + 0.12, 0.78, -3.45);
      grp.add(tableTop, ped, cup);

      // Curved European bistro chairs on left & right of each table
      for (const side of [-0.68, 0.68]) {
        const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12), blackMat);
        seat.position.set(tx + side, 0.44, -3.45);
        const back = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 12, Math.PI), blackMat);
        back.position.set(tx + side + (side > 0 ? 0.14 : -0.14), 0.7, -3.45);
        back.rotation.y = Math.PI / 2;
        grp.add(seat, back);
      }

      if (tx !== 0) {
        const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.15, 8), blackMat);
        uPole.position.set(tx, 1.1, -3.45);
        const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.42, 10), umbrellaMat);
        umbrella.position.set(tx, 2.18, -3.45);
        umbrella.castShadow = true;
        grp.add(uPole, umbrella);
      }
    }

    const cust = createChibiMesh(5);
    cust.position.set(-0.68, 0.02, -3.45);
    cust.rotation.y = Math.PI / 2;
    grp.add(cust);

    this.outerBuildingsGroup.add(grp);
  }

  // 1. PETROLIMEX GAS STATION (matching Photo 1: white/blue/orange canopy, flags, pump islands, truck)
  buildPetrolimexStation() {
    const grp = new THREE.Group();
    // Placed on West grass block behind GS25/MB Bank, completely off cross-roads
    grp.position.set(-41.0, 0.1, -10.5);

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd8dee6, roughness: 0.85 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x0b5ed7, roughness: 0.3 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf76707, roughness: 0.35 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.45, roughness: 0.08 });

    // Concrete forecourt pad
    const pad = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.12, 8.6), concreteMat);
    pad.position.y = 0.06;
    pad.receiveShadow = true;
    grp.add(pad);

    // Rear service office with glass windows
    const office = new THREE.Mesh(new RoundedBoxGeometry(9.6, 3.0, 2.2, 2, 0.08), whiteMat);
    office.position.set(0, 1.5, -2.9);
    office.castShadow = true;
    const officeGlass = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.6, 0.1), glassMat);
    officeGlass.position.set(0, 1.4, -1.78);
    grp.add(office, officeGlass);

    // Wide Petrolimex Canopy + Blue & Orange Fascia Bands
    const canopy = new THREE.Mesh(new RoundedBoxGeometry(10.8, 0.95, 6.2, 2, 0.08), whiteMat);
    canopy.position.set(0, 4.3, 0.6);
    canopy.castShadow = true;
    const orangeBand = new THREE.Mesh(new THREE.BoxGeometry(10.9, 0.22, 6.3), orangeMat);
    orangeBand.position.set(0, 3.92, 0.6);
    const blueBand = new THREE.Mesh(new THREE.BoxGeometry(10.9, 0.28, 6.3), blueMat);
    blueBand.position.set(0, 4.55, 0.6);
    grp.add(canopy, orangeBand, blueBand);

    // Crisp PETROLIMEX Front Signboard
    const signTex = makeBannerTex("#ffffff", "#0b5ed7", "P PETROLIMEX", "CỬA HÀNG XĂNG DẦU 136 • PHỤC VỤ 24/7", "#f76707");
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.78, 0.18),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.55 })
    );
    sign.position.set(0, 4.3, 3.72);
    grp.add(sign);

    // Colorful Rooftop Flags
    const flagColors = [0xff4757, 0xf76707, 0x1971c2, 0x2f9e44, 0xfcc419, 0xe64980];
    for (let i = 0; i < 6; i++) {
      const fx = -4.2 + i * 1.68;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), whiteMat);
      pole.position.set(fx, 5.2, 3.4);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.03), new THREE.MeshStandardMaterial({ color: flagColors[i] }));
      flag.position.set(fx + 0.22, 5.48, 3.4);
      grp.add(pole, flag);
    }

    // Blue/White Support Pillars + "KÍNH CHÀO QUÝ KHÁCH !" Banner + 4 Fuel Pump Islands
    const welcomeTex = makeBannerTex("#0b5ed7", "#ffffff", "KÍNH CHÀO QUÝ KHÁCH !", "PETROLIMEX - XĂNG RON95 & DẦU DO", "#f76707");
    const welcomeSign = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.48, 0.14),
      new THREE.MeshStandardMaterial({ map: welcomeTex, emissive: 0xffffff, emissiveMap: welcomeTex, emissiveIntensity: 0.45 })
    );
    welcomeSign.position.set(0, 3.25, 1.4);
    grp.add(welcomeSign);

    for (const px of [-3.4, 0, 3.4]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.8, 0.42), blueMat);
      pillar.position.set(px, 1.9, 1.4);
      pillar.castShadow = true;
      const pump = new THREE.Mesh(new RoundedBoxGeometry(0.65, 1.45, 0.46, 2, 0.05), whiteMat);
      pump.position.set(px + 0.65, 0.85, 1.4);
      const pumpBadge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.48), orangeMat);
      pumpBadge.position.set(px + 0.65, 0.65, 1.4);
      grp.add(pillar, pump, pumpBadge);
    }

    // Parked White Hino Cargo Truck refueling
    const truck = new THREE.Group();
    truck.position.set(-1.6, 0.12, 0.2);
    const cab = new THREE.Mesh(new RoundedBoxGeometry(1.15, 1.45, 1.15, 2, 0.12), whiteMat);
    cab.position.set(-1.1, 0.85, 0);
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.65, 1.2), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }));
    cargo.position.set(0.65, 1.0, 0);
    truck.add(cab, cargo);
    grp.add(truck);

    this.outerBuildingsGroup.add(grp);
  }

  // 2. TOUS les JOURS BAKERY & CAFE (matching Photo 2: forest-green fascia, gold trim, glass interior)
  buildTousLesJours() {
    const grp = new THREE.Group();
    // Placed on East grass block across the +27 cross-road (safely east of +32)
    grp.position.set(37.5, 0.1, 4.4);
    grp.rotation.y = Math.PI;

    const greenMat = new THREE.MeshStandardMaterial({ color: 0x1f473e, roughness: 0.45 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, metalness: 0.6, roughness: 0.3 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf8f3eb, roughness: 0.5 });
    const woodDoorMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.4 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xfff8eb, transparent: true, opacity: 0.34, roughness: 0.06, clearcoat: 1.0 });

    // Granite entrance steps
    for (let s = 0; s < 2; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(8.2 - s * 0.3, 0.16, 4.8 - s * 0.2), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.6 }));
      step.position.set(0, 0.08 + s * 0.16, 0);
      grp.add(step);
    }

    // Forest-green side pillars + recessed warm glass bakery interior
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.8, 3.6), creamMat);
    backWall.position.set(0, 2.1, 0.3);
    backWall.castShadow = true;
    grp.add(backWall);

    for (const sx of [-3.15, 3.15]) {
      const col = new THREE.Mesh(new RoundedBoxGeometry(1.4, 3.4, 1.0, 2, 0.06), greenMat);
      col.position.set(sx, 1.9, -1.85);
      col.castShadow = true;
      const poster = new THREE.Mesh(
        new THREE.BoxGeometry(0.82, 1.25, 0.06),
        new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.25 })
      );
      poster.position.set(sx, 1.85, -2.36);
      grp.add(col, poster);
    }

    // Floor-to-ceiling black-framed glass windows & orange-wood entrance door
    const glassFront = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.7, 0.08), glassMat);
    glassFront.position.set(0, 1.65, -1.55);
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.55, 0.12), woodDoorMat);
    doorFrame.position.set(0.7, 1.58, -1.62);
    const bakeryLight = new THREE.PointLight(0xffedd5, 2.2, 8, 1.6);
    bakeryLight.position.set(0, 2.4, -1.0);
    grp.add(glassFront, doorFrame, bakeryLight);

    // Upper Forest-Green Fascia with Gold Trim & TOUS les JOURS Café Sign
    const fascia = new THREE.Mesh(new RoundedBoxGeometry(8.2, 1.5, 4.4, 2, 0.1), greenMat);
    fascia.position.set(0, 4.15, -0.2);
    fascia.castShadow = true;
    const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(8.25, 0.08, 4.45), goldMat);
    goldTrim.position.set(0, 3.42, -0.2);
    const signTex = makeBannerTex("#1f473e", "#ffffff", "TOUS les JOURS", "CJ FOODVILLE • BAKERY & CAFÉ", "#f59e0b");
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 1.15, 0.2),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.6 })
    );
    sign.position.set(0, 4.15, -2.42);
    grp.add(fascia, goldTrim, sign);

    this.outerBuildingsGroup.add(grp);
  }

  // 3. MB BANK (Detailed Architectural Cladding Walls + Curtain Glass + Diagonal V-Fins + Lobby & ATM)
  buildMBBank(customPos = null, customRotY = null, targetGroup = null) {
    const grp = new THREE.Group();
    if (customPos) {
      grp.position.copy(customPos);
      grp.rotation.y = customRotY ?? Math.PI;
    } else {
      grp.position.set(-46.0, 0.1, 4.4);
      grp.rotation.y = Math.PI;
    }

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.1 });
    const darkWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.25 });
    const whiteTrussMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.3 });
    const alumMullionMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.75 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.38,
      roughness: 0.05,
      metalness: 0.15,
      clearcoat: 1.0
    });
    const mbBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.25 });
    const starRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.5 });

    // Granite plinth base + entrance steps
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.28, 5.2), darkWallMat);
    plinth.position.y = 0.14;
    plinth.receiveShadow = true;
    grp.add(plinth);

    // Solid Architectural Cladding Side & Back Walls (Left, Right, Back, Floor Slab, Roof)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.4, 6.2, 0.35), wallMat);
    backWall.position.set(0, 3.25, 2.15);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 4.7), wallMat);
    leftWall.position.set(-4.0, 3.25, -0.05);
    leftWall.castShadow = true;
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 4.7), wallMat);
    rightWall.position.set(4.0, 3.25, -0.05);
    rightWall.castShadow = true;
    const floor2Slab = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.24, 3.8), darkWallMat);
    floor2Slab.position.set(0, 3.1, 0.2);
    const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(8.7, 0.42, 4.9), whiteTrussMat);
    roofParapet.position.set(0, 6.45, -0.05);
    roofParapet.castShadow = true;
    grp.add(backWall, leftWall, rightWall, floor2Slab, roofParapet);

    // Side-wall architectural horizontal aluminum reveal grooves & upper windows
    for (const sx of [-4.24, 4.24]) {
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.8, 2.4), glassMat);
      sideWin.position.set(sx, 4.5, 0);
      grp.add(sideWin);
    }

    // Recessed 2-story Curtain Glass Front + Dark Aluminum Mullions
    const glassCurtain = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.8, 0.1), glassMat);
    glassCurtain.position.set(0, 3.2, -2.08);
    grp.add(glassCurtain);

    for (const mx of [-3.6, -1.8, 0, 1.8, 3.6]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 5.9, 0.14), alumMullionMat);
      mullion.position.set(mx, 3.2, -2.08);
      grp.add(mullion);
    }
    for (const my of [1.8, 3.2, 4.7]) {
      const transom = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.08, 0.14), alumMullionMat);
      transom.position.set(0, my, -2.08);
      grp.add(transom);
    }

    // Glass Double Entrance Doors with Chrome Handles
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.45, 0.16), alumMullionMat);
    doorFrame.position.set(0, 1.45, -2.14);
    grp.add(doorFrame);

    // Warm lit bank interior: teller counter, chairs, indoor plants, rate board
    const innerGlow = new THREE.Mesh(
      new THREE.BoxGeometry(7.4, 5.5, 3.6),
      new THREE.MeshStandardMaterial({ color: 0xf0f9ff, emissive: 0xe0f2fe, emissiveIntensity: 0.22, roughness: 0.8 })
    );
    innerGlow.position.set(0, 3.1, 0.15);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.05, 0.9), whiteTrussMat);
    counter.position.set(0, 0.8, 0.65);
    const counterBlueTop = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.12, 0.96), mbBlueMat);
    counterBlueTop.position.set(0, 1.36, 0.65);
    const bankLight = new THREE.PointLight(0xe0f2fe, 2.5, 10, 1.5);
    bankLight.position.set(0, 2.7, -0.6);
    grp.add(innerGlow, counter, counterBlueTop, bankLight);

    // Signature Diagonal White Structural V-Fins across front glass (matching Photo)
    const diagSpecs = [
      [-2.7, 3.25, 0.34],
      [-1.1, 3.25, -0.34],
      [1.1, 3.25, 0.34],
      [2.7, 3.25, -0.34]
    ];
    for (const [dx, dy, rz] of diagSpecs) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 6.6, 0.42), whiteTrussMat);
      beam.position.set(dx, dy, -2.26);
      beam.rotation.z = rz;
      beam.castShadow = true;
      grp.add(beam);
    }

    // Cobalt-Blue Rounded Entrance Canopy + MB Logo + ATM 24/7 Kiosk on Front Right
    const canopy = new THREE.Mesh(new RoundedBoxGeometry(4.5, 1.0, 1.25, 3, 0.32), mbBlueMat);
    canopy.position.set(0, 2.95, -2.65);
    const canopyTex = makeBannerTex("#1d4ed8", "#ffffff", "✳ MB BANK", "NGÂN HÀNG QUÂN ĐỘI • ATM 24/7", "#ef4444");
    const canopySign = new THREE.Mesh(
      new THREE.BoxGeometry(4.15, 0.82, 0.12),
      new THREE.MeshStandardMaterial({ map: canopyTex, emissive: 0xffffff, emissiveMap: canopyTex, emissiveIntensity: 0.65 })
    );
    canopySign.position.set(0, 2.95, -3.3);

    // ATM Kiosk beside entrance
    const atmBody = new THREE.Mesh(new RoundedBoxGeometry(0.75, 1.7, 0.55, 2, 0.06), mbBlueMat);
    atmBody.position.set(-2.9, 1.1, -2.45);
    const atmScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.38, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.9 })
    );
    atmScreen.position.set(-2.9, 1.35, -2.74);
    grp.add(canopy, canopySign, atmBody, atmScreen);

    // Upper Red Star + Bold MB Sign
    const upperSignTex = makeBannerTex("#ffffff", "#1d4ed8", "✳ MB", "MB BANK", "#ef4444");
    const upperSign = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 1.15, 0.22),
      new THREE.MeshStandardMaterial({ map: upperSignTex, emissive: 0xffffff, emissiveMap: upperSignTex, emissiveIntensity: 0.55 })
    );
    upperSign.position.set(1.5, 5.1, -2.42);
    const starDot = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), starRedMat);
    starDot.position.set(-0.2, 5.1, -2.5);
    grp.add(upperSign, starDot);

    (targetGroup || this.outerBuildingsGroup).add(grp);
    return grp;
  }

  // 4. GS25 CONVENIENCE STORES ON EVERY STREET (matching Photos 4, 5, 6)
  buildGS25Stores() {
    const gsBlueMat = new THREE.MeshStandardMaterial({ color: 0x0066cc, roughness: 0.3 });
    const gsCyanMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.35 });
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.6 });
    const blackFrameMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, metalness: 0.7, roughness: 0.3 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.35, roughness: 0.06, clearcoat: 1.0 });

    const createGS25Base = (x, z, rotY, variant) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0.1, z);
      grp.rotation.y = rotY;

      // Ground-floor glowing shelves interior
      const inner = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, 2.7, 3.6),
        new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef3c7, emissiveIntensity: 0.35 })
      );
      inner.position.set(0, 1.45, 0.2);
      grp.add(inner);

      // Sleek Glass Storefront + Frame (matching Photos 4, 5, 6)
      const wallMat = variant === "A" ? slateMat : blackFrameMat;
      const shell = new THREE.Mesh(new RoundedBoxGeometry(6.4, variant === "B" ? 5.6 : 4.8, 4.2, 2, 0.08), wallMat);
      shell.position.y = variant === "B" ? 2.8 : 2.4;
      shell.castShadow = true;
      grp.add(shell);

      const glassFront = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.5, 0.1), glassMat);
      glassFront.position.set(0, 1.4, -2.12);
      grp.add(glassFront);

      // Bright Blue GS25 | Lifestyle Platform Fascia
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.95, 4.4), gsBlueMat);
      fascia.position.y = 3.1;
      const gsTex = makeBannerTex("#0066cc", "#ffffff", "GS25", "LIFESTYLE PLATFORM • 24/7", "#22d3ee");
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(6.1, 0.82, 0.18),
        new THREE.MeshStandardMaterial({ map: gsTex, emissive: 0xffffff, emissiveMap: gsTex, emissiveIntensity: 0.7 })
      );
      sign.position.set(0, 3.1, -2.25);
      grp.add(fascia, sign);

      if (variant === "B") {
        // Photo 5: 2nd-floor panoramic glass Photobooth + "K-STREET FOOD" Top Banner!
        const floor2Glass = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.4, 0.1), glassMat);
        floor2Glass.position.set(0, 4.35, -2.12);
        const kFoodTex = makeBannerTex("#f1f5f9", "#1d4ed8", "K-STREET FOOD", "TRẢI NGHIỆM TRÊN LẦU 1 • PHOTOMONG", "#f472b6");
        const kFoodSign = new THREE.Mesh(
          new THREE.BoxGeometry(6.4, 1.45, 0.2),
          new THREE.MeshStandardMaterial({ map: kFoodTex, emissive: 0xffffff, emissiveMap: kFoodTex, emissiveIntensity: 0.4 })
        );
        kFoodSign.position.set(0, 5.85, -2.2);
        grp.add(floor2Glass, kFoodSign);
      } else if (variant === "C") {
        // Photo 6: Corner wrap-around glass + cyan lower glass decal strip
        const lowerDecal = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.65, 0.12), gsCyanMat);
        lowerDecal.position.set(0, 0.42, -2.15);
        grp.add(lowerDecal);
      } else {
        // Photo 4: 2nd-floor glass windows with blue awnings
        const f2Glass = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.2, 0.1), glassMat);
        f2Glass.position.set(0, 4.2, -2.12);
        const awning = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 0.7), gsBlueMat);
        awning.position.set(0, 4.85, -2.4);
        awning.rotation.x = 0.25;
        grp.add(f2Glass, awning);
      }

      this.outerBuildingsGroup.add(grp);
      return grp;
    };

    // One GS25 on each grass/sidewalk block around UP MEDIA (never on roads!)
    createGS25Base(-36.5, 4.4, Math.PI, "A");    // West street corner (Photo 4)
    createGS25Base(46.5, 4.4, Math.PI, "B");     // East street corner (Photo 5)
    createGS25Base(37.5, 43.2, 0, "C");          // Opposite East boulevard corner (Photo 6)
  }

  // 5. WINMART+ SUPERMARKET (Opposite UP MEDIA across the boulevard, matching Photo)
  buildWinMartPlus() {
    const grp = new THREE.Group();
    grp.position.set(0, 0.1, 44.5);

    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.05,
      clearcoat: 1.0
    });

    // Main store shell (11.5m wide x 6.4m tall x 5.8m deep)
    const body = new THREE.Mesh(new RoundedBoxGeometry(11.5, 6.2, 5.8, 2, 0.12), whiteMat);
    body.position.y = 3.1;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    // Bright lit interior supermarket shelves + coolers visible through front glass
    const innerGlow = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 3.6, 4.2),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef9c3, emissiveIntensity: 0.38 })
    );
    innerGlow.position.set(0, 1.9, 0.2);
    grp.add(innerGlow);

    const shelfColors = [0xef4444, 0xfacc15, 0x22c55e, 0x3b82f6];
    for (let s = 0; s < 4; s++) {
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 2.2, 0.5),
        new THREE.MeshStandardMaterial({ color: shelfColors[s], roughness: 0.5 })
      );
      shelf.position.set(-3.1 + s * 2.05, 1.25, -1.35);
      grp.add(shelf);
    }

    // Clear glass storefront + red side pillars
    const glassFront = new THREE.Mesh(new THREE.BoxGeometry(9.4, 3.6, 0.08), glassMat);
    glassFront.position.set(0, 1.9, -2.92);
    grp.add(glassFront);

    for (const px of [-5.25, 5.25]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.05, 3.8, 0.6), redMat);
      pillar.position.set(px, 1.9, -2.75);
      pillar.castShadow = true;
      grp.add(pillar);
    }

    // Iconic Yellow & Red WinMart+ Upper Fascia Signboard (CanvasTexture matching Photo)
    const wmTex = (() => {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 384;
      const ctx = c.getContext("2d");

      // Bright yellow outer frame
      ctx.fillStyle = "#facc15";
      ctx.fillRect(0, 0, 1024, 384);

      // Slanted bright red inner banner
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.moveTo(130, 26);
      ctx.lineTo(996, 26);
      ctx.lineTo(996, 305);
      ctx.lineTo(52, 305);
      ctx.closePath();
      ctx.fill();

      // Bold white "WinMart+" logo
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 156px 'Nunito', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("WinMart", 500, 148);
      ctx.font = "900 105px 'Nunito', Arial, sans-serif";
      ctx.fillText("+", 845, 102);

      // Subtitle "TƯƠI NGON THƯỢNG HẠNG!"
      ctx.font = "800 38px 'Nunito', Arial, sans-serif";
      ctx.fillText("TƯƠI NGON THƯỢNG HẠNG!", 560, 245);

      // Bottom yellow address strip
      ctx.fillStyle = "#111827";
      ctx.font = "800 28px 'Nunito', Arial, sans-serif";
      ctx.fillText("SIÊU THỊ MINI • TƯƠI NGON THƯỢNG HẠNG • MỞ CỬA 24/7", 512, 345);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    })();

    const fasciaBox = new THREE.Mesh(new THREE.BoxGeometry(11.8, 2.75, 0.55), yellowMat);
    fasciaBox.position.set(0, 5.05, -2.85);
    const fasciaFace = new THREE.Mesh(
      new THREE.PlaneGeometry(11.6, 2.65),
      new THREE.MeshStandardMaterial({ map: wmTex, emissive: 0xffffff, emissiveMap: wmTex, emissiveIntensity: 0.45 })
    );
    fasciaFace.position.set(0, 5.05, -3.14);
    fasciaFace.rotation.y = Math.PI;
    grp.add(fasciaBox, fasciaFace);

    // Promo banner strip above glass door + outdoor yellow snack rack + red side banners
    const promoTex = makeBannerTex("#ffffff", "#dc2626", "WinMart+ KHUYẾN MÃI", "GIÁ SỐC • MUA 1 TẶNG 1 • TƯƠI NGON MỖI NGÀY", "#facc15");
    const promoStrip = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 0.72, 0.1),
      new THREE.MeshStandardMaterial({ map: promoTex, emissive: 0xffffff, emissiveMap: promoTex, emissiveIntensity: 0.35 })
    );
    promoStrip.position.set(0, 3.32, -2.96);

    const snackRack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, 0.55), yellowMat);
    snackRack.position.set(-3.9, 0.85, -3.25);
    const sideStandeeL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.75, 0.08), redMat);
    sideStandeeL.position.set(-5.25, 1.55, -3.12);
    const sideStandeeR = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.75, 0.08), redMat);
    sideStandeeR.position.set(5.25, 1.55, -3.12);

    const storeLight = new THREE.PointLight(0xfffbeb, 2.4, 11, 1.5);
    storeLight.position.set(0, 2.8, -1.8);
    grp.add(promoStrip, snackRack, sideStandeeL, sideStandeeR, storeLight);

    this.outerBuildingsGroup.add(grp);
  }

  // 6. THẾ GIỚI DI ĐỘNG (thegioididong.com Showroom matching Photo 2)
  buildFashionBoutique() {
    const grp = new THREE.Group();
    grp.position.set(-16.0, 0.1, 43.2);

    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35, metalness: 0.35 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.32, roughness: 0.05, clearcoat: 1.0 });

    // Main 2-story orange building shell
    const core = new THREE.Mesh(new THREE.BoxGeometry(9.8, 6.4, 5.4), orangeMat);
    core.position.y = 3.2;
    core.castShadow = true;
    core.receiveShadow = true;
    grp.add(core);

    // Brightly lit ground & 2nd floor glass showroom front
    const glassFront = new THREE.Mesh(new THREE.BoxGeometry(9.0, 4.3, 0.1), glassMat);
    glassFront.position.set(0, 2.25, -2.72);
    const innerGlow = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 4.1, 3.8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 0.35 })
    );
    innerGlow.position.set(0, 2.15, -0.3);
    grp.add(glassFront, innerGlow);

    // Orange structural vertical pillars
    for (const px of [-4.6, -2.3, 0, 2.3, 4.6]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.6, 0.32), orangeMat);
      col.position.set(px, 2.3, -2.75);
      grp.add(col);
    }

    // Upper Charcoal-Black Fascia with Signature "thegioididong.com" Pixel Runner Logo
    const tgddTex = (() => {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 256;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(0, 0, 1024, 256);
      ctx.fillStyle = "#18181b";
      ctx.fillRect(14, 14, 996, 228);

      // Orange circular pixel-runner badge
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(170, 128, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#18181b";
      for (const [rx, ry] of [[155, 86], [176, 86], [166, 108], [146, 126], [186, 122], [164, 144], [142, 162], [188, 162]]) {
        ctx.fillRect(rx, ry, 16, 16);
      }

      ctx.fillStyle = "#e5e7eb";
      ctx.font = "700 22px Arial, sans-serif";
      ctx.fillText("CHI NHÁNH CÔNG TY CỔ PHẦN THẾ GIỚI DI ĐỘNG", 275, 52);

      ctx.fillStyle = "#fbbf24";
      ctx.font = "900 84px 'Nunito', Arial, sans-serif";
      ctx.fillText("thegioididong", 270, 148);
      ctx.font = "800 32px Arial, sans-serif";
      ctx.fillText(".com", 845, 178);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    })();

    const upperFascia = new THREE.Mesh(
      new THREE.BoxGeometry(10.2, 2.0, 0.3),
      new THREE.MeshStandardMaterial({ map: tgddTex, emissive: 0xffffff, emissiveMap: tgddTex, emissiveIntensity: 0.42 })
    );
    upperFascia.position.set(0, 5.45, -2.8);
    grp.add(upperFascia);

    // 2nd floor tech brand strip (Apple, ASUS, hp, Lenovo, acer, DELL)
    const brandTex = makeBannerTex("#f8fafc", "#111827", "Apple • ASUS • hp • Lenovo • acer • DELL", "LAPTOP CHÍNH HÃNG • TRẢ GÓP 0%", "#f59e0b");
    const brandStrip = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 0.56, 0.14),
      new THREE.MeshStandardMaterial({ map: brandTex, emissive: 0xffffff, emissiveMap: brandTex, emissiveIntensity: 0.3 })
    );
    brandStrip.position.set(0, 4.1, -2.78);
    grp.add(brandStrip);

    // Ground floor orange canopy: "TRUNG TÂM LAPTOP CHÍNH HÃNG" + red promo banner
    const canopyTex = makeBannerTex("#f59e0b", "#111827", "TRUNG TÂM LAPTOP CHÍNH HÃNG", "MÁY IN • MÀN HÌNH • PHỤ KIỆN MÁY TÍNH", "#18181b");
    const canopyBand = new THREE.Mesh(
      new THREE.BoxGeometry(10.0, 0.85, 0.5),
      new THREE.MeshStandardMaterial({ map: canopyTex, emissive: 0xf59e0b, emissiveIntensity: 0.15 })
    );
    canopyBand.position.set(0, 2.65, -2.92);

    const promoTex = makeBannerTex("#dc2626", "#fef08a", "Tết HỘI AI • GIẢM SỐC", "LAPTOP GAMING CHỈ TỪ 16.990.000đ", "#ffffff");
    const promoBanner = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.55, 0.08),
      new THREE.MeshStandardMaterial({ map: promoTex, emissive: 0xffffff, emissiveMap: promoTex, emissiveIntensity: 0.3 })
    );
    promoBanner.position.set(0, 1.95, -3.02);

    // Rooftop spotlights
    for (let sx = -4.0; sx <= 4.0; sx += 2.0) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.7), blackMat);
      arm.position.set(sx, 6.6, -3.05);
      arm.rotation.x = 0.35;
      grp.add(arm);
    }

    grp.add(canopyBand, promoBanner);
    this.outerBuildingsGroup.add(grp);
  }

  // 7. NHÀ SÁCH FAHASA TÂN ĐỊNH (matching Photo 1: Red Portal Gate + Curtain Glass Tower + Glass Elevator)
  buildBookstore() {
    const grp = new THREE.Group();
    grp.position.set(16.0, 0.1, 43.2);

    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x291711, roughness: 0.65 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const tealGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.52,
      roughness: 0.06,
      metalness: 0.2,
      clearcoat: 1.0
    });
    const mullionMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 });

    // Tall 4-story Teal Curtain-Glass Tower behind the red archway (matching Photo 1)
    const towerCore = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, 10.6, 4.6),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
    );
    towerCore.position.set(0, 5.3, 1.1);
    towerCore.castShadow = true;
    grp.add(towerCore);

    const curtainGlass = new THREE.Mesh(new THREE.BoxGeometry(7.6, 9.4, 0.12), tealGlassMat);
    curtainGlass.position.set(-0.4, 5.4, -1.25);
    grp.add(curtainGlass);

    for (const mx of [-3.6, -2.2, -0.8, 0.6, 2.0, 3.2]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 9.4, 0.16), mullionMat);
      m.position.set(mx, 5.4, -1.25);
      grp.add(m);
    }
    for (let fy = 2.6; fy <= 9.6; fy += 1.6) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.08, 0.16), mullionMat);
      t.position.set(-0.4, fy, -1.25);
      grp.add(t);
    }

    // Signature Tall Cylindrical Glass Elevator Shaft on the right side
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 11.0, 16), tealGlassMat);
    shaft.position.set(3.45, 5.5, -1.35);
    const shaftCap = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.28, 16), whiteMat);
    shaftCap.position.set(3.45, 11.1, -1.35);
    grp.add(shaft, shaftCap);

    // Rooftop awning + greenery
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.32, 5.0), whiteMat);
    roofSlab.position.set(0, 10.7, 1.0);
    const roofPlant = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.85, 1),
      new THREE.MeshStandardMaterial({ color: 0x2f9e44, roughness: 0.75 })
    );
    roofPlant.position.set(-2.5, 11.3, 0.5);
    grp.add(roofSlab, roofPlant);

    // "FAHASA TÂN ĐỊNH" sign on glass facade + vertical "F A H" sign on right
    const glassSignTex = makeBannerTex("#0e7490", "#fca5a5", "FAHASA", "TÂN ĐỊNH", "#ffffff");
    const glassSign = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 1.15, 0.12),
      new THREE.MeshStandardMaterial({ map: glassSignTex, emissive: 0xffffff, emissiveMap: glassSignTex, emissiveIntensity: 0.35 })
    );
    glassSign.position.set(-0.4, 4.3, -1.35);
    grp.add(glassSign);

    // Foreground Iconic Bold Red Portal Archway Gate ("NHÀ SÁCH FAHASA TÂN ĐỊNH")
    for (const px of [-4.2, 4.2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.8, 1.1), redMat);
      leg.position.set(px, 1.9, -3.2);
      leg.castShadow = true;
      grp.add(leg);
    }
    const headerFrame = new THREE.Mesh(new THREE.BoxGeometry(9.25, 1.65, 1.15), redMat);
    headerFrame.position.set(0, 4.2, -3.2);
    headerFrame.castShadow = true;
    grp.add(headerFrame);

    // Dark vertical wooden-slat signboard face with bold white "NHÀ SÁCH FAHASA TÂN ĐỊNH"
    const fahasaTex = (() => {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 256;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#291711";
      ctx.fillRect(0, 0, 1024, 256);
      // Vertical wooden slat lines
      ctx.fillStyle = "#7c2d12";
      for (let x = 0; x < 1024; x += 18) {
        ctx.fillRect(x, 0, 5, 256);
      }
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 72px 'Nunito', Arial, sans-serif";
      ctx.fillText("NHÀ SÁCH", 512, 82);
      ctx.font = "900 84px 'Nunito', Arial, sans-serif";
      ctx.fillText("FAHASA TÂN ĐỊNH", 512, 178);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    })();

    const portalSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.7, 1.32),
      new THREE.MeshStandardMaterial({ map: fahasaTex, emissive: 0xffffff, emissiveMap: fahasaTex, emissiveIntensity: 0.45 })
    );
    portalSign.position.set(0, 4.2, -3.79);
    portalSign.rotation.y = Math.PI;
    grp.add(portalSign);

    // Open entrance courtyard steps + warm inner bookstore entrance
    const innerEntrance = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 2.8, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.45 })
    );
    innerEntrance.position.set(0, 1.5, -1.25);
    const courtyardFloor = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.14, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75 })
    );
    courtyardFloor.position.set(0, 0.07, -2.2);
    grp.add(innerEntrance, courtyardFloor);

    this.outerBuildingsGroup.add(grp);
  }

  // 8. ENTERTAINMENT & CINEMA ZONE (KHU VUI CHƠI GIẢI TRÍ)
  buildEntertainmentZone() {
    const grp = new THREE.Group();
    grp.position.set(-38.5, 0.1, 43.2);

    const darkNeonMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.35, metalness: 0.4 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xe9d5ff, transparent: true, opacity: 0.38, roughness: 0.06, clearcoat: 1.0 });
    const neonPinkMat = new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xec4899, emissiveIntensity: 1.4 });
    const neonCyanMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1.4 });

    const body = new THREE.Mesh(new RoundedBoxGeometry(9.6, 6.4, 5.4, 2, 0.2), darkNeonMat);
    body.position.y = 3.2;
    body.castShadow = true;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(8.6, 4.6, 0.1), glassMat);
    glass.position.set(0, 2.5, -2.72);
    grp.add(body, glass);

    // Glowing Arcade Cabinets visible inside
    for (let i = 0; i < 4; i++) {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.8), i % 2 === 0 ? neonPinkMat : neonCyanMat);
      cab.position.set(-2.7 + i * 1.8, 1.0, -1.4);
      grp.add(cab);
    }

    const signTex = makeBannerTex("#312e81", "#ffffff", "🎮 KHU VUI CHƠI & CINEMA", "GAME CENTER • RẠP CHIẾU PHIM 4D", "#f472b6");
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(9.0, 1.35, 0.24),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.75 })
    );
    sign.position.set(0, 5.6, -2.78);
    grp.add(sign);

    this.outerBuildingsGroup.add(grp);
  }

  buildBanhMiCart() {
    const cart = new THREE.Group();
    cart.position.set(4.8, 0.1, 9.4);
    cart.add(createContactShadow(1.6, 1.0, 0.7));

    const inox = new THREE.MeshStandardMaterial({ color: 0xe9ecef, metalness: 0.9, roughness: 0.18 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf76707, roughness: 0.45 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.08, depthWrite: false });

    // Lower orange & inox cabinet (matching Photo 4)
    const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.88, 0.72), inox);
    baseFrame.position.y = 0.52;
    baseFrame.castShadow = true;
    const lowerBannerTex = makeBannerTex("#f76707", "#FFFFFF", "BÁNH MỲ NGON", "BAMI BREAD SHOP", "#FFFFFF");
    const lowerPanel = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.78, 0.74),
      new THREE.MeshStandardMaterial({ map: lowerBannerTex })
    );
    lowerPanel.position.y = 0.52;

    // 2-tier glass display case + fold-out side prep tray
    const glassCase = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.72, 0.68), glass);
    glassCase.position.y = 1.32;
    const midShelf = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.03, 0.62), inox);
    midShelf.position.y = 1.3;
    const sideTray = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.58), inox);
    sideTray.position.set(0.9, 0.92, 0);

    // Top orange sign + white canopy roof
    const signTex = makeBannerTex("#f76707", "#FFFFFF", "Bánh mỳ ngon", "SÀI GÒN • 15K - 25K", null);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.36, 0.72),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xff922b, emissiveMap: signTex, emissiveIntensity: 0.4 })
    );
    sign.position.set(0, 1.86, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.12, 0.32, 4), whiteMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 2.2, 0);
    roof.castShadow = true;

    // Crispy Golden Baguettes (InstancedMesh) inside glass case
    const breadGeo = new THREE.CapsuleGeometry(0.055, 0.18, 4, 8);
    const breadMat = new THREE.MeshStandardMaterial({ color: 0xe69f38, roughness: 0.65 });
    const breads = new THREE.InstancedMesh(breadGeo, breadMat, 8);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 8; i++) {
      dummy.position.set(-0.42 + (i % 4) * 0.28, 1.08 + Math.floor(i / 4) * 0.3, 0);
      dummy.rotation.set(0, 0.3, Math.PI / 2);
      dummy.updateMatrix();
      breads.setMatrixAt(i, dummy.matrix);
    }

    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
    for (const wx of [-0.55, 0.55]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.09, 0.3);
      cart.add(w);
    }

    const vendor = createChibiMesh(2);
    vendor.position.set(0, 0.02, -0.58);
    const buyer = createChibiMesh(7);
    buyer.position.set(-0.85, 0.02, 0.4);
    buyer.rotation.y = Math.PI / 2;

    cart.add(baseFrame, lowerPanel, glassCase, midShelf, sideTray, sign, roof, breads, vendor, buyer);
    this.root.add(cart);
  }

  buildTakeAwayCoffeeCart() {
    const cart = new THREE.Group();
    cart.position.set(-4.4, 0.1, 9.4);
    cart.add(createContactShadow(1.6, 1.0, 0.7));

    // White steel cart + wooden countertop + spoked bicycle wheel (matching Photo 3 "THE YEN")
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.3 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xd9a870, roughness: 0.5 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x1e2229, metalness: 0.6, roughness: 0.35 });

    const bodyTex = makeBannerTex("#ffffff", "#1e2229", "THE YEN", "COFFEE & TEA", null);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.82, 0.68),
      new THREE.MeshStandardMaterial({ map: bodyTex, roughness: 0.35 })
    );
    body.position.y = 0.48;
    body.castShadow = true;

    const woodTop = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 0.84), woodMat);
    woodTop.position.y = 0.92;
    woodTop.castShadow = true;

    // White metal overhead frame + "Bữa nào rảnh cà phê!" banner
    for (const px of [-0.62, 0.62]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.15, 0.05), whiteMat);
      post.position.set(px, 1.5, 0.25);
      cart.add(post);
    }
    const topBannerTex = makeBannerTex("#ffffff", "#212529", "Bữa nào rảnh cà phê!", "☕ TAKE AWAY • CÀ PHÊ SỮA ĐÁ", "#e9ecef");
    const topBanner = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.36, 0.08),
      new THREE.MeshStandardMaterial({ map: topBannerTex, emissive: 0xffffff, emissiveMap: topBannerTex, emissiveIntensity: 0.35 })
    );
    topBanner.position.set(0, 1.98, 0.25);

    // Large spoked bicycle wheel on the right side
    const bikeWheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 18), blackMat);
    bikeWheel.position.set(0.38, 0.34, 0.37);
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.015, 6, 16), whiteMat);
    wheelRim.position.set(0.38, 0.34, 0.37);
    cart.add(bikeWheel, wheelRim);

    // Mini espresso machine + white flower vase on wooden counter
    const espresso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.26), blackMat);
    espresso.position.set(-0.32, 1.1, 0);
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.18, 10), whiteMat);
    vase.position.set(0.45, 1.04, 0.12);
    const flowers = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 1), whiteMat);
    flowers.position.set(0.45, 1.2, 0.12);

    const cooler = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.36, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xe03131, roughness: 0.4 })
    );
    cooler.position.set(0.95, 0.18, 0);

    // Green/Red plastic stools (InstancedMesh)
    const stoolGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.34, 10);
    const stoolMat = new THREE.MeshStandardMaterial({ color: 0x1971c2, roughness: 0.4 });
    const stools = new THREE.InstancedMesh(stoolGeo, stoolMat, 3);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 3; i++) {
      dummy.position.set(-0.4 + i * 0.45, 0.17, 0.68);
      dummy.updateMatrix();
      stools.setMatrixAt(i, dummy.matrix);
    }

    const barista = createChibiMesh(0);
    barista.position.set(0, 0.02, -0.58);

    cart.add(body, woodTop, topBanner, espresso, vase, flowers, cooler, stools, barista);
    this.root.add(cart);
  }

  buildInstancedStreetProps() {
    // 1. Parked employee motorbikes in covered parking shed (InstancedMesh)
    const bikeGeo = new THREE.BoxGeometry(0.42, 0.65, 1.25);
    const bikeMat = new THREE.MeshStandardMaterial({ color: 0x339af0, roughness: 0.35, metalness: 0.2 });
    const parkedBikes = new THREE.InstancedMesh(bikeGeo, bikeMat, 4);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 4; i++) {
      dummy.position.set(9.8 + i * 1.15, 0.42, 8.2);
      dummy.rotation.y = 0;
      dummy.updateMatrix();
      parkedBikes.setMatrixAt(i, dummy.matrix);
    }
    this.root.add(parkedBikes);

    // 2. Fallen leaves & tree pits + colorful flower bushes (InstancedMesh)
    const leafGeo = new THREE.CircleGeometry(0.065, 5);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xfcc419, side: THREE.DoubleSide, roughness: 0.8 });
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, 45);
    for (let i = 0; i < 45; i++) {
      dummy.position.set(-12 + (i * 0.55) % 24, 0.115, 8.6 + Math.sin(i * 2.1) * 0.9);
      dummy.rotation.set(-Math.PI / 2, 0, i * 0.7);
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
    }
    this.root.add(leaves);

    // 3. Green/Orange 2-bin public trash cans
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x2f9e44, roughness: 0.5 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf76707, roughness: 0.5 });
    for (const tx of [-6.4, 6.4]) {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.28), greenMat);
      b1.position.set(tx, 0.35, 9.6);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.28), orangeMat);
      b2.position.set(tx + 0.32, 0.35, 9.6);
      this.root.add(b1, b2);
    }
  }

  buildTrafficAndAmbientNPCs() {
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.08, metalness: 0.25, clearcoat: 1.0 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe9ecef, metalness: 0.9, roughness: 0.15 });
    const bumperMat = new THREE.MeshStandardMaterial({ color: 0x212529, roughness: 0.6 });

    const makeVehicleTex = (hexColor, isBus, isVan) => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext("2d");
      const hex = `#${hexColor.toString(16).padStart(6, "0")}`;

      // Metallic gradient paint
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, hex);
      grad.addColorStop(0.5, "#ffffff44");
      grad.addColorStop(1, hex);
      ctx.fillStyle = hex;
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(0, 40, 512, 48);

      // Door seams, handles & fuel cap
      ctx.strokeStyle = "rgba(0,0,0,0.4)";
      ctx.lineWidth = 4;
      ctx.strokeRect(130, 28, 120, 190);
      ctx.strokeRect(256, 28, 120, 190);
      ctx.fillStyle = "#212529";
      ctx.fillRect(218, 95, 22, 8);
      ctx.fillRect(344, 95, 22, 8);
      ctx.beginPath();
      ctx.arc(90, 90, 10, 0, Math.PI * 2);
      ctx.stroke();

      // Side livery stripe & label
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillRect(0, 126, 512, 18);
      ctx.fillStyle = "#111111";
      ctx.font = "900 22px Nunito, sans-serif";
      ctx.textAlign = "center";
      if (isBus) ctx.fillText("VINBUS • 03 ĐIỆN", 256, 175);
      else if (isVan) ctx.fillText("UP MEDIA STUDIO VAN", 256, 175);
      else if (hexColor === 0xb91c1c) ctx.fillText("VF3 ELECTRIC", 256, 175);
      else if (hexColor === 0xf8f9fa) ctx.fillText("VINFAST VF8", 256, 175);
      else if (hexColor === 0x374151) ctx.fillText("VINFAST VF6", 256, 175);

      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };

    const createSculptedBodyGeo = (w, h, d, isBus, isVan, isBoxyVF3) => {
      const shape = new THREE.Shape();
      const hw = w / 2;
      if (isBus) {
        shape.moveTo(-hw, 0);
        shape.lineTo(hw - 0.15, 0);
        shape.quadraticCurveTo(hw, 0.05, hw, 0.35);
        shape.lineTo(hw - 0.12, h + 0.4);
        shape.quadraticCurveTo(hw - 0.25, h + 0.55, hw - 0.6, h + 0.55);
        shape.lineTo(-hw + 0.25, h + 0.55);
        shape.quadraticCurveTo(-hw, h + 0.5, -hw, h + 0.2);
        shape.lineTo(-hw, 0);
      } else if (isVan) {
        shape.moveTo(-hw, 0);
        shape.lineTo(hw - 0.1, 0);
        shape.lineTo(hw, 0.52);
        shape.lineTo(hw - 0.45, h + 0.35);
        shape.lineTo(-hw + 0.15, h + 0.35);
        shape.lineTo(-hw, 0.15);
      } else if (isBoxyVF3) {
        // Boxy compact SUV (VinFast VF3)
        shape.moveTo(-hw, 0);
        shape.lineTo(hw - 0.08, 0);
        shape.lineTo(hw, 0.52);
        shape.lineTo(hw - 0.38, 0.62);
        shape.lineTo(hw - 0.58, h + 0.48);
        shape.lineTo(-hw + 0.15, h + 0.48);
        shape.lineTo(-hw, 0.18);
      } else {
        // Sleek sculpted SUV (VinFast VF6 / VF8)
        shape.moveTo(-hw, 0);
        shape.lineTo(hw - 0.1, 0);
        shape.quadraticCurveTo(hw + 0.04, 0.3, hw - 0.06, 0.52);
        shape.lineTo(hw - 0.68, 0.68);
        shape.lineTo(hw - 1.12, h + 0.48);
        shape.lineTo(-hw + 0.52, h + 0.48);
        shape.lineTo(-hw + 0.08, 0.64);
        shape.lineTo(-hw, 0.22);
      }

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: d - 0.08,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 3
      });
      geo.translate(0, 0, -(d - 0.08) / 2);
      return geo;
    };

    const createCar = (color, isBus = false, isVan = false, isBoxyVF3 = false) => {
      const v = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        map: makeVehicleTex(color, isBus, isVan),
        roughness: 0.18,
        metalness: 0.38,
        clearcoat: 0.8
      });
      const w = isBus ? 4.9 : isVan ? 2.85 : isBoxyVF3 ? 2.05 : 2.6;
      const h = isBus ? 1.55 : isVan ? 1.15 : isBoxyVF3 ? 0.78 : 0.64;
      const d = isBus ? 1.38 : isBoxyVF3 ? 1.16 : 1.2;

      // Smooth beveled sculpted body!
      const sculptedBody = new THREE.Mesh(createSculptedBodyGeo(w, h, d, isBus, isVan, isBoxyVF3), bodyMat);
      sculptedBody.position.y = 0.22;
      sculptedBody.castShadow = true;
      v.add(sculptedBody);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 0.12, d + 0.05), bumperMat);
      skirt.position.y = 0.22;
      const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, d + 0.06), bumperMat);
      frontBumper.position.set(w / 2 + 0.02, 0.27, 0);
      const rearBumper = frontBumper.clone();
      rearBumper.position.x = -w / 2 - 0.02;
      const plateFront = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.36), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      plateFront.position.set(w / 2 + 0.1, 0.27, 0);
      const plateRear = plateFront.clone();
      plateRear.position.x = -w / 2 - 0.1;
      v.add(skirt, frontBumper, rearBumper, plateFront, plateRear);

      // Signature VinFast V-Wing LED Daytime Running Light Bar on Front!
      const vLedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.9 });
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, d * 0.36), vLedMat);
        wing.position.set(w / 2 + 0.03, isBus ? 0.65 : 0.62, side * d * 0.22);
        wing.rotation.x = side * 0.25;
        v.add(wing);
      }

      if (isBus) {
        const blackBand = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.82, d + 0.03), bumperMat);
        blackBand.position.set(-0.05, 1.38, 0);
        const cyanStripe = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.9, 0.06, d + 0.04),
          new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x06b6d4, emissiveIntensity: 0.7 })
        );
        cyanStripe.position.set(-0.05, 0.94, 0);
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.85, d * 0.9), glassMat);
        windshield.position.set(w / 2 - 0.04, 1.38, 0);
        const acUnit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.78), new THREE.MeshStandardMaterial({ color: 0x84cc16 }));
        acUnit.position.set(0, h + 0.75, 0);
        v.add(blackBand, cyanStripe, windshield, acUnit);
      } else if (isVan) {
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, d * 0.88), glassMat);
        windshield.position.set(w / 2 - 0.22, 1.25, 0);
        windshield.rotation.z = 0.38;
        const rack = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.88), bumperMat);
        rack.position.set(-0.2, h + 0.6, 0);
        v.add(windshield, rack);
      } else {
        // Tinted side windows & sloped front/rear windshields fitting the sculpted SUV profile
        const winBand = new THREE.Mesh(new THREE.BoxGeometry(isBoxyVF3 ? 1.1 : 1.15, 0.34, d + 0.02), glassMat);
        winBand.position.set(-0.18, h + 0.42, 0);
        const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, d * 0.84), glassMat);
        frontGlass.position.set(isBoxyVF3 ? 0.52 : 0.42, h + 0.42, 0);
        frontGlass.rotation.z = isBoxyVF3 ? 0.35 : 0.65;
        v.add(winBand, frontGlass);

        for (const mz of [-d / 2 - 0.06, d / 2 + 0.06]) {
          const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.12), bumperMat);
          mirror.position.set(0.42, h + 0.24, mz);
          v.add(mirror);
        }
      }

      // Headlights & Taillights + Soft Additive Ground Light Pools & Glow Halos (PC-game soft lighting!)
      const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3bf, emissiveIntensity: 0.6 });
      const tailMat = new THREE.MeshStandardMaterial({ color: 0xff4757, emissive: 0xff4757, emissiveIntensity: 0.6 });
      const poolMat = new THREE.MeshBasicMaterial({
        map: getSoftHeadlightPoolTexture(),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const haloMat = new THREE.SpriteMaterial({
        map: getSoftGlowTexture(),
        color: 0xfff3bf,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const beams = [];
      for (const lz of [-d * 0.34, d * 0.34]) {
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.2), headMat);
        head.position.set(w / 2 + 0.01, 0.48, lz);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.2), tailMat);
        tail.position.set(-w / 2 - 0.01, 0.48, lz);

        // Soft glowing headlight halo sprite
        const halo = new THREE.Sprite(haloMat);
        halo.scale.set(0.95, 0.95, 1);
        halo.position.set(w / 2 + 0.08, 0.48, lz);
        halo.visible = false;
        beams.push(halo);

        v.add(head, tail, halo);
      }
      // Single wide soft fan light pool on the asphalt ahead of the car
      const lightPool = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), poolMat);
      lightPool.rotation.x = -Math.PI / 2;
      lightPool.position.set(w / 2 + 2.1, 0.04, 0);
      lightPool.visible = false;
      beams.push(lightPool);
      v.add(lightPool);

      this.vehicleLights.push({ headMat, tailMat, beams });

      // Wheel Arches + Detailed 5-Spoke Alloy Wheels + Red Brake Calipers
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.85 });
      const wheels = [];
      for (const wx of [-w * 0.32, w * 0.32]) {
        for (const wz of [-d / 2, d / 2]) {
          const flare = new THREE.Mesh(
            new THREE.TorusGeometry(0.25, 0.04, 6, 12, Math.PI),
            bumperMat
          );
          flare.position.set(wx, 0.24, wz + (wz > 0 ? 0.02 : -0.02));
          v.add(flare);

          const whGrp = new THREE.Group();
          whGrp.position.set(wx, 0.22, wz);
          const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.15, 16), wheelMat);
          tire.rotation.x = Math.PI / 2;
          const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.16, 12), chromeMat);
          rim.rotation.x = Math.PI / 2;
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.17, 8), bumperMat);
          hub.rotation.x = Math.PI / 2;
          whGrp.add(tire, rim, hub);
          v.add(whGrp);
          wheels.push(whGrp);
        }
      }
      v.userData = { wheels };
      return v;
    };

    // Helper: Cluster of 2-3 Detailed Scooters with Chibi Riders
    const createScooterCluster = (count = 2) => {
      const grp = new THREE.Group();
      const colors = ["#991b1b", "#f8fafc", "#64748b", "#0284c7"];
      for (let i = 0; i < count; i++) {
        const sc = createDetailedScooterMesh(colors[i % colors.length]);
        sc.rotation.y = Math.PI / 2;
        const rider = createChibiMesh((i * 3 + 1) % 10);
        rider.scale.setScalar(0.86);
        rider.position.set(0, 0.36, -0.08);
        sc.add(rider);
        sc.position.set((i - 0.5) * 1.45, 0, (i % 2 === 0 ? -0.55 : 0.55));
        grp.add(sc);
      }
      grp.userData = { wheels: [] };
      return grp;
    };

    // High-density Traffic:
    // - 9 scooter clusters (2-3 scooters each, passing every ~2s)
    // - 12 cars (2-3 cars passing every 3-4s)
    // - 6 VinBus electric buses (passing every 3-5s)
    const specs = [
      // VinBus Electric Buses (staggered every ~18m at speed ~4.2 => ~4.2s interval!)
      { mesh: createCar(0x84cc16, true, false), axis: "x", dir: 1, y: 0.08, z: 30.0, x: -50, speed: 4.2 },
      { mesh: createCar(0x84cc16, true, false), axis: "x", dir: 1, y: 0.08, z: 30.0, x: -14, speed: 4.2 },
      { mesh: createCar(0x84cc16, true, false), axis: "x", dir: 1, y: 0.08, z: 30.0, x: 22, speed: 4.2 },
      { mesh: createCar(0x84cc16, true, false), axis: "x", dir: -1, y: 0.08, z: 18.8, x: 40, speed: 4.0 },
      { mesh: createCar(0x84cc16, true, false), axis: "x", dir: -1, y: 0.08, z: 18.8, x: 4, speed: 4.0 },
      { mesh: createCar(0x84cc16, true, false), axis: "x", dir: -1, y: 0.08, z: 18.8, x: -32, speed: 4.0 },

      // Cars (2-3 cars every 3-4s across boulevard + overpass + cross-streets)
      { mesh: createCar(0xb91c1c, false, false, true), axis: "x", dir: -1, y: 0.08, z: 12.2, x: 48, speed: 5.5 },
      { mesh: createCar(0xf8f9fa, false, false, false), axis: "x", dir: -1, y: 0.08, z: 15.2, x: 26, speed: 5.8 },
      { mesh: createCar(0x374151, false, false, false), axis: "x", dir: -1, y: 0.08, z: 12.2, x: 2, speed: 5.4 },
      { mesh: createCar(0x339af0, false, true), axis: "x", dir: -1, y: 0.08, z: 15.2, x: -20, speed: 5.2 },
      { mesh: createCar(0xf8f9fa, false, false, false), axis: "x", dir: 1, y: 0.08, z: 26.5, x: -46, speed: 5.6 },
      { mesh: createCar(0xb91c1c, false, false, true), axis: "x", dir: 1, y: 0.08, z: 23.2, x: -24, speed: 5.9 },
      { mesh: createCar(0x374151, false, false, false), axis: "x", dir: 1, y: 0.08, z: 26.5, x: 0, speed: 5.4 },
      { mesh: createCar(0x339af0, false, true), axis: "x", dir: 1, y: 0.08, z: 23.2, x: 24, speed: 5.7 },
      // Cross-street traffic along Z (x = -29 and x = +29)
      { mesh: createCar(0xf8f9fa, false, false, false), axis: "z", dir: 1, y: 0.08, x: -29.0, z: -20, speed: 4.8 },
      { mesh: createCar(0x374151, false, false, false), axis: "z", dir: -1, y: 0.08, x: 29.0, z: 35, speed: 4.8 },

      // 9 Scooter Clusters (2-3 motorbikes per cluster, passing every ~2s!)
      { mesh: createScooterCluster(3), axis: "x", dir: 1, y: 0.08, z: 21.2, x: -50, speed: 7.0 },
      { mesh: createScooterCluster(2), axis: "x", dir: 1, y: 0.08, z: 21.2, x: -35, speed: 7.2 },
      { mesh: createScooterCluster(3), axis: "x", dir: 1, y: 0.08, z: 21.2, x: -20, speed: 6.8 },
      { mesh: createScooterCluster(2), axis: "x", dir: 1, y: 0.08, z: 21.2, x: -5, speed: 7.1 },
      { mesh: createScooterCluster(3), axis: "x", dir: 1, y: 0.08, z: 21.2, x: 10, speed: 6.9 },
      { mesh: createScooterCluster(2), axis: "x", dir: -1, y: 0.08, z: 13.8, x: 45, speed: 7.0 },
      { mesh: createScooterCluster(3), axis: "x", dir: -1, y: 0.08, z: 13.8, x: 20, speed: 6.8 },
      { mesh: createScooterCluster(2), axis: "x", dir: -1, y: 0.08, z: 13.8, x: -10, speed: 7.2 },
      { mesh: createScooterCluster(2), axis: "z", dir: 1, y: 0.08, x: -26.5, z: 0, speed: 6.5 }
    ];

    for (const sp of specs) {
      sp.mesh.position.set(sp.x, sp.y ?? 0.08, sp.z);
      if (sp.axis === "x") {
        if (sp.dir < 0) sp.mesh.rotation.y = Math.PI;
      } else {
        sp.mesh.rotation.y = sp.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      }
      this.root.add(sp.mesh);
      this.vehicles.push(sp);
    }

    // 16 Lively Shopping, Coffee & Strolling Chibi NPCs along sidewalks & storefronts
    const npcSpots = [
      // Sidewalk near UP MEDIA, Highlands, Trung Nguyên, GS25, TOUS les JOURS, MB Bank
      { x: -12, z: 9.2, dir: 1, minX: -38, maxX: 38, speed: 1.2 },
      { x: -4, z: 9.4, dir: -1, minX: -24, maxX: 16, speed: 1.1 },
      { x: 6, z: 9.2, dir: 1, minX: -14, maxX: 38, speed: 1.3 },
      { x: 24, z: 9.3, dir: -1, minX: 10, maxX: 40, speed: 1.15 },
      { x: -28, z: 9.3, dir: 1, minX: -40, maxX: -12, speed: 1.25 },
      // Opposite sidewalk shopping at Vincom Center, Fashion Boutique, Bookstore, Entertainment, GS25
      { x: -8, z: 39.6, dir: 1, minX: -38, maxX: 38, speed: 1.2 },
      { x: 4, z: 39.4, dir: -1, minX: -20, maxX: 22, speed: 1.35 },
      { x: 18, z: 39.6, dir: 1, minX: -4, maxX: 38, speed: 1.1 },
      { x: -22, z: 39.5, dir: -1, minX: -38, maxX: 6, speed: 1.25 },
      { x: 30, z: 39.5, dir: -1, minX: 12, maxX: 40, speed: 1.15 }
    ];
    npcSpots.forEach((sp, i) => {
      const npc = createChibiMesh((i * 3 + 1) % 10);
      npc.position.set(sp.x, 0.1, sp.z);
      this.root.add(npc);
      this.pedestrians.push({ mesh: npc, ...sp });
    });

    // Stationary Shoppers & Coffee Drinkers at Storefronts (Highlands, TOUS les JOURS, Vincom, Fashion, Bookstore, GS25)
    const stationaryShoppers = [
      [-15.8, 7.6, 0.4, 2],
      [-23.5, 7.6, 0.0, 4],
      [35.2, 7.6, -0.3, 1],
      [-1.5, 41.2, Math.PI, 3],
      [1.8, 41.2, Math.PI, 7],
      [-18.0, 41.0, Math.PI, 0],
      [18.0, 41.0, Math.PI, 8],
      [-36.5, 41.0, Math.PI, 5]
    ];
    for (const [sx, sz, rot, chibiIdx] of stationaryShoppers) {
      const shopper = createChibiMesh(chibiIdx);
      shopper.position.set(sx, 0.1, sz);
      shopper.rotation.y = rot;
      this.root.add(shopper);
    }

    // Ambient Pigeons on Sidewalk that fly up when vehicles pass
    const pigeonMat = new THREE.MeshStandardMaterial({ color: 0x868e96, roughness: 0.7 });
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), pigeonMat);
      p.scale.set(1, 0.85, 1.4);
      const bx = -2 + i * 0.65;
      const bz = 9.75 + (i % 2) * 0.2;
      p.position.set(bx, 0.18, bz);
      this.root.add(p);
      this.pigeons.push({ mesh: p, baseX: bx, baseZ: bz, flyTimer: 0 });
    }
  }

  setLowQualityMode(enabled) {
    this.lowQualityMode = !!enabled;
    this.vehicles.forEach((v, idx) => {
      v.mesh.visible = !enabled || idx < 4;
    });
    this.pigeons.forEach((p) => {
      p.mesh.visible = !enabled;
    });
    if (this.airplane && enabled) {
      this.airplane.visible = false;
    }
  }

  setNightMode(isNight) {
    for (const vl of this.vehicleLights) {
      vl.headMat.emissiveIntensity = isNight ? 2.8 : 0.45;
      vl.tailMat.emissiveIntensity = isNight ? 2.4 : 0.45;
      for (const b of vl.beams) b.visible = isNight;
    }
  }

  update(dt, elapsed) {
    // 1. Update 2-way Boulevard & Far Cross-Street Traffic
    if (this.metroTrain) {
      this.metroX += dt * 11.5;
      if (this.metroX > 72) this.metroX = -72;
      this.metroTrain.position.x = this.metroX;
    }

    for (const v of this.vehicles) {
      if (v.axis === "z") {
        v.z += v.dir * v.speed * dt;
        if (v.z > 55) v.z = -35;
        if (v.z < -35) v.z = 55;
        v.mesh.position.z = v.z;
      } else {
        v.x += v.dir * v.speed * dt;
        if (v.x > 55) v.x = -55;
        if (v.x < -55) v.x = 55;
        v.mesh.position.x = v.x;
      }
      for (const wh of v.mesh.userData.wheels) {
        wh.rotation.z -= dt * v.speed * 3;
      }
    }

    // 2. Update Pedestrians (strolling across sidewalks & shopping zones)
    for (const p of this.pedestrians) {
      p.x += p.dir * dt * (p.speed || 1.1);
      if (p.x > (p.maxX ?? 10)) p.dir = -1;
      if (p.x < (p.minX ?? -10)) p.dir = 1;
      p.mesh.position.x = p.x;
      p.mesh.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      p.mesh.userData.leftLeg.rotation.x = Math.sin(elapsed * 8) * 0.45;
      p.mesh.userData.rightLeg.rotation.x = -Math.sin(elapsed * 8) * 0.45;
    }

    // 3. Pigeons scatter/fly up when a vehicle passes nearby
    for (const pg of this.pigeons) {
      const carNear = this.vehicles.some((v) => Math.abs(v.x - pg.baseX) < 2.2);
      if (carNear && pg.flyTimer <= 0) pg.flyTimer = 1.6;
      if (pg.flyTimer > 0) {
        pg.flyTimer -= dt;
        const arc = Math.sin((pg.flyTimer / 1.6) * Math.PI);
        pg.mesh.position.y = 0.18 + arc * 1.35;
      } else {
        pg.mesh.position.y = 0.18 + Math.abs(Math.sin(elapsed * 5 + pg.baseX)) * 0.02;
      }
    }

    // 4. Security Guard waving when someone checks in
    if (this.securityGuard) {
      if (this.guardWaveTimer > 0) {
        this.guardWaveTimer -= dt;
        this.securityGuard.userData.rightArm.rotation.z = -2.4 + Math.sin(elapsed * 14) * 0.35;
      } else {
        this.securityGuard.userData.rightArm.rotation.z = -0.2;
      }
    }

    // 5. Commercial Airliner periodic sky flyby
    if (this.airplane && !this.lowQualityMode) {
      this.airplaneTimer = (this.airplaneTimer + dt) % 26;
      if (this.airplaneTimer < 14) {
        this.airplane.visible = true;
        const p = this.airplaneTimer / 14;
        this.airplane.position.set(-72 + p * 144, 21.5 + Math.sin(p * Math.PI) * 1.6, -8 + p * 14);
        if (this.planeStrobeMat) {
          this.planeStrobeMat.emissiveIntensity = Math.sin(elapsed * 10) > 0.3 ? 3.2 : 0.2;
        }
      } else {
        this.airplane.visible = false;
      }
    }
  }

  /**
   * Builds a user-placed city architecture item (tree, fountain, building, or store)
   * reusing the exact existing 3D models in the map.
   */
  createCustomCityItem(type, gx, gz, rotY = 0) {
    const pos = new THREE.Vector3(gx, 0.08, gz);

    if (type === "tree_lush") {
      const grp = new THREE.Group();
      grp.position.copy(pos);
      grp.rotation.y = rotY;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.24, 1.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 })
      );
      trunk.position.y = 0.7;
      trunk.castShadow = true;
      grp.add(trunk);
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f9e44, roughness: 0.78 });
      for (const [lx, ly, lz, r] of [[0, 2.0, 0, 1.0], [-0.45, 1.75, 0.3, 0.72], [0.45, 1.8, -0.25, 0.74]]) {
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
        crown.position.set(lx, ly, lz);
        crown.castShadow = true;
        grp.add(crown);
      }
      return grp;
    }

    if (type === "tree_palm") {
      const grp = new THREE.Group();
      grp.position.copy(pos);
      grp.rotation.y = rotY;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.2, 2.8, 8),
        new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9 })
      );
      trunk.position.y = 1.4;
      trunk.castShadow = true;
      grp.add(trunk);
      const frondMat = new THREE.MeshStandardMaterial({ color: 0x40c057, roughness: 0.7 });
      for (let i = 0; i < 6; i++) {
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 1.35), frondMat);
        const a = (i / 6) * Math.PI * 2;
        frond.position.set(Math.sin(a) * 0.65, 2.8, Math.cos(a) * 0.65);
        frond.rotation.y = a;
        frond.rotation.x = 0.35;
        frond.castShadow = true;
        grp.add(frond);
      }
      return grp;
    }

    if (type === "fountain") {
      const grp = new THREE.Group();
      grp.position.copy(pos);
      grp.rotation.y = rotY;
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
      const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8, roughness: 0.1 });
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.65, 0.45, 20), stoneMat);
      basin.position.y = 0.22;
      const water = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 0.36, 20), waterMat);
      water.position.y = 0.25;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 1.25, 12), stoneMat);
      pillar.position.y = 0.72;
      const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.2, 0.25, 16), stoneMat);
      topBowl.position.y = 1.35;
      grp.add(basin, water, pillar, topBowl);
      return grp;
    }

    const bldgMap = {
      bldg_coral: [7.5, 11.5, 6.8, 0],
      bldg_blue: [8.0, 14.5, 7.0, 1],
      bldg_yellow: [7.2, 9.0, 6.5, 2],
      bldg_mint: [8.0, 14.0, 7.0, 3],
      bldg_glass_large: [11.5, 22.0, 9.5, 1]
    };
    if (bldgMap[type] && this._addVibrantBuilding) {
      const [bw, bh, bd, stIdx] = bldgMap[type];
      const grp = this._addVibrantBuilding(gx, gz, bw, bh, bd, stIdx);
      this.outerBuildingsGroup.remove(grp);
      grp.rotation.y = rotY;
      return grp;
    }

    if (type === "bldg_twin_h" && this._addVibrantBuilding) {
      // Twin Blue-Glass Towers connected by a central skybridge (H-shape)
      const grp = new THREE.Group();
      grp.position.set(gx, 0, gz);
      grp.rotation.y = rotY;

      const leftTower = this._addVibrantBuilding(-5.6, 0, 6.2, 21.5, 12.0, 1);
      const rightTower = this._addVibrantBuilding(5.6, 0, 6.2, 21.5, 12.0, 1);
      const bridge = this._addVibrantBuilding(0, 0, 5.4, 14.5, 5.2, 1);
      this.outerBuildingsGroup.remove(leftTower);
      this.outerBuildingsGroup.remove(rightTower);
      this.outerBuildingsGroup.remove(bridge);
      bridge.position.y = 4.5;
      grp.add(leftTower, rightTower, bridge);
      return grp;
    }

    if (type === "bldg_slab_i" && this._addVibrantBuilding) {
      // Grand I-Shaped Blue-Glass Apartment Complex
      const grp = new THREE.Group();
      grp.position.set(gx, 0, gz);
      grp.rotation.y = rotY;

      const spine = this._addVibrantBuilding(0, 0, 16.5, 20.0, 6.8, 1);
      const capL = this._addVibrantBuilding(-6.4, 0, 4.4, 20.0, 10.0, 1);
      const capR = this._addVibrantBuilding(6.4, 0, 4.4, 20.0, 10.0, 1);
      this.outerBuildingsGroup.remove(spine);
      this.outerBuildingsGroup.remove(capL);
      this.outerBuildingsGroup.remove(capR);
      grp.add(spine, capL, capR);
      return grp;
    }

    const beforeCount = this.outerBuildingsGroup.children.length;
    if (type === "store_highlands") this.buildHighlandsCoffee();
    else if (type === "store_trungnguyen") this.buildTrungNguyenLegend();
    else if (type === "store_tlj") this.buildTousLesJours();
    else if (type === "store_mbbank") this.buildMBBank();
    else if (type === "store_fashion") this.buildFashionBoutique();
    else if (type === "store_bookstore") this.buildBookstore();
    else if (type === "store_winmart") this.buildWinMartPlus();
    else if (type === "store_gs25") {
      // buildGS25Stores adds 3; remove extra 2 and keep 1
      this.buildGS25Stores();
      while (this.outerBuildingsGroup.children.length > beforeCount + 1) {
        this.outerBuildingsGroup.children.pop();
      }
    }

    if (this.outerBuildingsGroup.children.length > beforeCount) {
      const grp = this.outerBuildingsGroup.children.pop();
      grp.position.set(gx, 0.1, gz);
      grp.rotation.y = rotY + Math.PI;
      return grp;
    }
    return null;
  }
}
