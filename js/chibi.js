import * as THREE from "three";
import { CHIBI_PRESETS } from "./store.js?v=20261209_6";
import { createContactShadow } from "./materials.js";
import { createHairStrandPBR, getNendoroidFaceTexture } from "./TextureFactory.js?v=3";
import { assetLoader } from "./assetLoader.js";

function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.48,
    metalness: opts.metalness ?? 0.05,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0
  });
}

function createDizzyStarsRing() {
  const ring = new THREE.Group();
  ring.position.set(0, 1.88, 0);
  ring.visible = false;

  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffd43b,
    emissive: 0xffd43b,
    emissiveIntensity: 1.8,
    roughness: 0.2
  });

  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), starMat);
    star.position.set(Math.cos(angle) * 0.36, 0, Math.sin(angle) * 0.36);
    ring.add(star);
  }
  return ring;
}

/**
 * Builds a Japanese Nendoroid Anime Style Chibi Figure (1:2 head-to-body ratio)
 */
export function createChibiMesh(chibiType = 0, genderOverride = null) {
  const preset = CHIBI_PRESETS[chibiType % CHIBI_PRESETS.length];
  const effectiveGender = genderOverride || preset.gender;
  const root = new THREE.Group();

  const contactShadow = createContactShadow(0.95, 0.95, 0.8);
  root.add(contactShadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = makeMat(0xffe5d4, { roughness: 0.45 });
  const hairPBR = createHairStrandPBR(preset.hairColor);
  const hairMat = new THREE.MeshStandardMaterial({
    map: hairPBR.map,
    roughnessMap: hairPBR.roughnessMap,
    bumpMap: hairPBR.bumpMap,
    bumpScale: 0.025,
    roughness: 0.36,
    metalness: 0.06
  });
  const outfitMat = makeMat(preset.outfitColor, { roughness: 0.5 });
  const pantsMat = makeMat(effectiveGender === "female" && preset.hairStyle !== "long" ? 0x2d3436 : 0x34495e, { roughness: 0.6 });
  const shoeMat = makeMat(preset.hairStyle === "neat" ? 0x2d3436 : 0xffffff, { roughness: 0.3 });
  const chromeMat = makeMat(0xdfe6e9, { metalness: 0.85, roughness: 0.2 });

  // Compact Nendoroid Legs (~0.32m)
  const legGeo = new THREE.CapsuleGeometry(0.095, 0.16, 6, 12);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.12, 0.28, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.position.y = -0.1;
  leftLegMesh.castShadow = true;
  const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.22), shoeMat);
  leftShoe.position.set(0, -0.23, 0.04);
  leftShoe.castShadow = true;
  leftLeg.add(leftLegMesh, leftShoe);
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.12, 0.28, 0);
  rightLeg.add(leftLegMesh.clone(), leftShoe.clone());
  bodyPivot.add(rightLeg);

  // Compact Nendoroid Torso (~0.42m) + Sculpted Outfit Details
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.42, 16), outfitMat);
  torso.position.set(0, 0.53, 0);
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Belt & Chrome Buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.248, 0.05, 16), makeMat(0x212529));
  belt.position.set(0, 0.36, 0);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.03), chromeMat);
  buckle.position.set(0, 0.36, 0.24);
  bodyPivot.add(belt, buckle);

  // Pleated Skirt for Female Styles (except blazer)
  if (effectiveGender === "female" && preset.hairStyle !== "long") {
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.31, 0.22, 16),
      makeMat(0x2d3436, { roughness: 0.6 })
    );
    skirt.position.set(0, 0.28, 0);
    skirt.castShadow = true;
    bodyPivot.add(skirt);
  }

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 8, 16), makeMat(0xffffff));
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.73, 0.02);
  bodyPivot.add(collar);

  if (preset.hairStyle === "long" || preset.hairStyle === "neat") {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.21, 0.03), makeMat(0xe84393));
    tie.position.set(0, 0.58, 0.22);
    bodyPivot.add(tie);
    // Blazer/Shirt Buttons
    for (let b = 0; b < 2; b++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), makeMat(0xfcc419, { metalness: 0.7 }));
      btn.position.set(0.08, 0.54 - b * 0.1, 0.22);
      bodyPivot.add(btn);
    }
  } else if (preset.hairStyle === "hoodie") {
    // Hoodie kangaroo pocket & drawstrings
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.04), outfitMat);
    pocket.position.set(0, 0.43, 0.23);
    for (const dx of [-0.04, 0.04]) {
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.14, 6), makeMat(0xffffff));
      string.position.set(dx, 0.66, 0.21);
      bodyPivot.add(string);
    }
    bodyPivot.add(pocket);
  }

  // Arms with Cuffed Sleeves & Sculpted Hands
  const armGeo = new THREE.CapsuleGeometry(0.07, 0.18, 6, 12);
  const cuffGeo = new THREE.CylinderGeometry(0.076, 0.076, 0.04, 12);
  const handGeo = new THREE.SphereGeometry(0.065, 10, 10);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.26, 0.68, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, outfitMat);
  leftArmMesh.position.y = -0.12;
  leftArmMesh.castShadow = true;
  const leftCuff = new THREE.Mesh(cuffGeo, makeMat(0xffffff));
  leftCuff.position.y = -0.2;
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.y = -0.24;
  leftArm.add(leftArmMesh, leftCuff, leftHand);
  leftArm.rotation.z = 0.2;
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.26, 0.68, 0);
  rightArm.add(leftArmMesh.clone(), leftCuff.clone(), leftHand.clone());
  rightArm.rotation.z = -0.2;
  bodyPivot.add(rightArm);

  // Nendoroid Big Porcelain Anime Head (1:2 proportion -> r = 0.43!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.15, 0);
  bodyPivot.add(headGroup);

  const happyFaceTex = getNendoroidFaceTexture("happy");
  const dizzyFaceTex = getNendoroidFaceTexture("dizzy");
  const faceMat = new THREE.MeshStandardMaterial({
    map: happyFaceTex,
    roughness: 0.35,
    metalness: 0.02
  });

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.43, 32, 32), faceMat);
  headMesh.rotation.y = -Math.PI / 2; // Align UV center (u=0.5) to +Z front
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Delicate Sculpted 3D Nose + Cute 3D Cheek Highlights
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.036, 0.065, 12),
    makeMat(0xfac8b4, { roughness: 0.42 })
  );
  nose.rotation.x = Math.PI / 2 - 0.15;
  nose.position.set(0, -0.042, 0.432);
  headGroup.add(nose);

  // Detailed Multi-Layered Anime Hair Cap + Sculpted Strand Locks (Clear Individual Strands!)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.452, 32, 26, 0, Math.PI * 2, 0, Math.PI * 0.57),
    hairMat
  );
  hairCap.rotation.x = -0.22;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  // Crown hair parting & sculpted curved ahoge strand
  const ahoge = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.18, 8), hairMat);
  ahoge.position.set(0.03, 0.51, -0.02);
  ahoge.rotation.z = -0.35;
  ahoge.rotation.x = 0.18;
  headGroup.add(ahoge);

  // 11 Fine Tapered Curved Bangs Strands across forehead
  for (let b = -5; b <= 5; b++) {
    const t = b / 5;
    const len = 0.25 + (1 - Math.abs(t)) * 0.08 + (b % 2 === 0 ? 0.03 : 0);
    const rad = 0.042 - Math.abs(t) * 0.008;
    const strand = new THREE.Mesh(new THREE.ConeGeometry(rad, len, 8), hairMat);
    strand.rotation.x = Math.PI - 0.22;
    strand.rotation.z = t * 0.26;
    strand.position.set(t * 0.32, 0.25 - Math.abs(t) * 0.04, 0.405 - Math.abs(t) * 0.06);
    strand.castShadow = true;
    headGroup.add(strand);
  }

  // 6 Layered Side Temple Hair Locks (3 per side)
  for (const side of [-1, 1]) {
    for (let s = 0; s < 3; s++) {
      const sideLock = new THREE.Mesh(
        new THREE.ConeGeometry(0.058 - s * 0.01, 0.44 - s * 0.06, 8),
        hairMat
      );
      sideLock.rotation.x = Math.PI + 0.06;
      sideLock.rotation.z = side * (0.12 + s * 0.07);
      sideLock.position.set(side * (0.37 - s * 0.03), -0.06 + s * 0.04, 0.21 - s * 0.09);
      sideLock.castShadow = true;
      headGroup.add(sideLock);
    }
  }

  // Back layered hair strands
  for (let bk = -3; bk <= 3; bk++) {
    const backStrand = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.36, 8), hairMat);
    backStrand.rotation.x = Math.PI + 0.14;
    backStrand.rotation.z = bk * 0.11;
    backStrand.position.set(bk * 0.095, -0.02, -0.39 + Math.abs(bk) * 0.025);
    backStrand.castShadow = true;
    headGroup.add(backStrand);
  }

  // Distinct 10 Hairstyles (5 Female, 5 Male) with multi-strand silhouettes
  if (preset.hairStyle === "bun") {
    for (const bx of [-0.26, 0.26]) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), hairMat);
      bun.position.set(bx, 0.41, -0.06);
      headGroup.add(bun);
      const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 16), makeMat(0xff6b9d));
      ribbon.rotation.x = Math.PI / 2;
      ribbon.position.set(bx, 0.34, -0.06);
      headGroup.add(ribbon);
    }
  } else if (preset.hairStyle === "braids") {
    for (const bx of [-0.14, 0.14]) {
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.58, 10), hairMat);
      tail.rotation.x = Math.PI - 0.35;
      tail.rotation.z = bx * 0.6;
      tail.position.set(bx, -0.1, -0.45);
      headGroup.add(tail);
    }
  } else if (preset.hairStyle === "long" || preset.hairStyle === "bob") {
    const isLong = preset.hairStyle === "long";
    for (let i = -3; i <= 3; i++) {
      const lock = new THREE.Mesh(
        new THREE.ConeGeometry(0.095, isLong ? 0.68 : 0.38, 8),
        hairMat
      );
      lock.rotation.x = Math.PI + 0.08;
      lock.rotation.z = i * 0.07;
      lock.position.set(i * 0.095, isLong ? -0.22 : -0.08, -0.35 + Math.abs(i) * 0.03);
      lock.castShadow = true;
      headGroup.add(lock);
    }
  } else if (preset.hairStyle === "spiky") {
    for (let i = -3; i <= 3; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 8), hairMat);
      spike.position.set(i * 0.1, 0.46 - Math.abs(i) * 0.02, 0.06);
      spike.rotation.x = 0.28;
      spike.rotation.z = -i * 0.12;
      headGroup.add(spike);
    }
  } else if (preset.hairStyle === "hoodie") {
    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.465, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
      makeMat(0xff4757)
    );
    const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.3), makeMat(0xff6b81));
    capVisor.position.set(0, 0.14, -0.42);
    capVisor.rotation.x = 0.15;
    headGroup.add(capCrown, capVisor);
  }

  // Glasses
  if (preset.glasses) {
    const frameMat = makeMat(0x2d3436, { metalness: 0.7, roughness: 0.2 });
    const g1 = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.015, 8, 18), frameMat);
    g1.position.set(-0.15, -0.01, 0.43);
    const g2 = g1.clone();
    g2.position.x = 0.15;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.018, 0.018), frameMat);
    bridge.position.set(0, 0, 0.43);
    headGroup.add(g1, g2, bridge);
  }

  // Studio Headphones
  if (preset.headphones) {
    const hpMat = makeMat(0xff4757, { roughness: 0.25, metalness: 0.35 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.036, 8, 20, Math.PI), hpMat);
    band.position.set(0, 0.08, 0);
    const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 14), hpMat);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(-0.46, 0, 0);
    const cupR = cupL.clone();
    cupR.position.x = 0.46;
    headGroup.add(band, cupL, cupR);
  }

  // Removable Commuter Helmet (visible when riding scooter)
  const helmet = new THREE.Group();
  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.49, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    makeMat(preset.outfitColor, { roughness: 0.2, metalness: 0.15 })
  );
  const helmetVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.48, 0.12, 16, 1, true, -0.7, 1.4),
    new THREE.MeshPhysicalMaterial({ color: 0x111111, transparent: true, opacity: 0.55, roughness: 0.1 })
  );
  helmetVisor.position.y = 0.04;
  helmet.add(helmetShell, helmetVisor);
  helmet.visible = false;
  headGroup.add(helmet);

  // Iced Milk Coffee Cup with Straw (held in right hand when arriving early!)
  const coffeeProp = new THREE.Group();
  coffeeProp.position.set(0, -0.26, 0.11);
  const cupBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.042, 0.14, 12),
    makeMat(0xd4a373, { roughness: 0.35 })
  );
  const domeLid = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, roughness: 0.1 })
  );
  domeLid.position.y = 0.07;
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6),
    makeMat(0x20c997)
  );
  straw.position.set(0.015, 0.12, 0);
  straw.rotation.z = -0.2;
  coffeeProp.add(cupBody, domeLid, straw);
  coffeeProp.visible = false;
  rightArm.add(coffeeProp);

  const dizzyRing = createDizzyStarsRing();
  root.add(dizzyRing);

  const scooterColors = ["#991b1b", "#f8fafc", "#64748b"]; // Honda Vision Red, SH 125i White, Vespa/Nispa Slate Gray
  const bike = createDetailedScooterMesh(scooterColors[chibiType % 3]);
  bike.visible = false;
  root.add(bike);

  root.userData = {
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    helmet,
    coffeeProp,
    faceMat,
    happyFaceTex,
    dizzyFaceTex,
    dizzyRing,
    bike,
    contactShadow,
    glbMixer: null
  };

  assetLoader.attachIfAvailable(chibiType, root, (glbModel, mixer) => {
    bodyPivot.visible = false;
    root.add(glbModel);
    root.userData.glbMixer = mixer;
  });

  return root;
}

function makeScooterPaintTex(accentColor) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 256, 256);
  // White racing stripe + metallic sheen
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.fillRect(108, 0, 40, 256);
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.fillRect(0, 210, 256, 46);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Detailed Commuting Scooter (Textured body, mudguards, suspension forks, brake caliper/disc, license plate, taillight, speedometer)
 */
export function createDetailedScooterMesh(accentColor = "#ff6b9d") {
  const bike = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: makeScooterPaintTex(accentColor),
    roughness: 0.2,
    metalness: 0.22,
    clearcoat: 0.8
  });
  const leatherMat = makeMat(0x5d4037, { roughness: 0.7 });
  const tireMat = makeMat(0x1a1d24, { roughness: 0.85 });
  const chromeMat = makeMat(0xe9ecef, { metalness: 0.9, roughness: 0.15 });

  bike.add(createContactShadow(0.95, 1.65, 0.75));

  // Rear body + leather seat + rear grab rail
  const rearBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.46, 8, 14), bodyMat);
  rearBody.rotation.x = Math.PI / 2;
  rearBody.position.set(0, 0.35, -0.22);
  rearBody.castShadow = true;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.46), leatherMat);
  seat.position.set(0, 0.56, -0.14);
  seat.castShadow = true;
  const grabRail = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 6, 12, Math.PI), chromeMat);
  grabRail.rotation.x = Math.PI / 2;
  grabRail.position.set(0, 0.56, -0.4);

  // Floorboard & Front Apron & Front Mudguard
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.55), tireMat);
  board.position.set(0, 0.2, 0.08);
  const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.6, 14), bodyMat);
  apron.position.set(0, 0.48, 0.42);
  apron.rotation.x = -0.22;
  apron.castShadow = true;
  const frontFender = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.16, 12, 1, true, -0.8, 1.6),
    bodyMat
  );
  frontFender.rotation.z = Math.PI / 2;
  frontFender.position.set(0, 0.28, 0.48);

  // Front Suspension Forks & Rear Shock Spring
  for (const fx of [-0.09, 0.09]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 8), chromeMat);
    fork.position.set(fx, 0.34, 0.46);
    fork.rotation.x = -0.2;
    bike.add(fork);
  }
  const rearShock = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 8), makeMat(0xff4757));
  rearShock.position.set(-0.14, 0.28, -0.38);
  rearShock.rotation.x = 0.25;

  // Chrome Exhaust Pipe + Heat Shield
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.52, 10), chromeMat);
  exhaust.rotation.x = Math.PI / 2 + 0.1;
  exhaust.position.set(0.22, 0.22, -0.34);
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.28), makeMat(0x212529));
  shield.position.set(0.26, 0.22, -0.34);

  // Handlebars + Speedometer Dial + Rearview Mirrors + Glowing LED Headlight
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.66, 10), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.84, 0.36);
  const speedo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.03, 12),
    makeMat(0x111111, { emissive: 0x339af0, emissiveIntensity: 0.9 })
  );
  speedo.rotation.x = -0.4;
  speedo.position.set(0, 0.88, 0.34);

  for (const mx of [-0.28, 0.28]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), chromeMat);
    stem.position.set(mx, 0.92, 0.36);
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 12), chromeMat);
    mirror.rotation.x = Math.PI / 2;
    mirror.position.set(mx, 1.0, 0.36);
    bike.add(stem, mirror);
  }

  const headlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 12, 12),
    makeMat(0xffffff, { emissive: 0xffe066, emissiveIntensity: 2.2 })
  );
  headlight.position.set(0, 0.78, 0.48);

  // Rear Taillight + Turn Signals + License Plate
  const taillight = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.06, 0.04),
    makeMat(0xff4757, { emissive: 0xff4757, emissiveIntensity: 1.8 })
  );
  taillight.position.set(0, 0.42, -0.56);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.02), makeMat(0xffffff));
  plate.position.set(0, 0.31, -0.56);

  // Wheels + Brake Disc & Caliper
  const makeWheel = (zPos, hasBrake = false) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(0, 0.18, zPos);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.055, 10, 18), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12), chromeMat);
    rim.rotation.z = Math.PI / 2;
    wGroup.add(tire, rim);
    if (hasBrake) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.015, 14), chromeMat);
      disc.rotation.z = Math.PI / 2;
      disc.position.x = -0.05;
      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.04), makeMat(0xe03131));
      caliper.position.set(-0.055, 0.05, -0.05);
      wGroup.add(disc, caliper);
    }
    return wGroup;
  };

  const wFront = makeWheel(0.48, true);
  const wBack = makeWheel(-0.42, false);

  bike.add(
    rearBody, seat, grabRail, board, apron, frontFender,
    rearShock, exhaust, shield, bar, speedo, headlight, taillight, plate,
    wFront, wBack
  );
  bike.userData = { wFront, wBack };
  return bike;
}
