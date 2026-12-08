import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { createContactShadow } from "./materials.js";
import { createDaVinciTimelineTexture, createWalnutWoodPBR } from "./TextureFactory.js";

const blackSteel = () => new THREE.MeshStandardMaterial({ color: 0x1e2229, metalness: 0.78, roughness: 0.3 });
const chromeMat = () => new THREE.MeshStandardMaterial({ color: 0xe9ecef, metalness: 0.92, roughness: 0.14 });
const glassCaseMat = () =>
  new THREE.MeshPhysicalMaterial({
    color: 0xdff6ff,
    transmission: 0.85,
    ior: 1.5,
    thickness: 0.05,
    roughness: 0.08,
    transparent: true
  });

/**
 * 1. Ergonomic Chair (5-star caster base, chrome piston, mesh seat, curved backrest, T-arms, headrest)
 */
export function createErgonomicChair(accentColor = 0x2b303a) {
  const chair = new THREE.Group();
  const frameMat = blackSteel();
  const cMat = chromeMat();
  const meshMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.78 });

  // 5-star base + caster wheels
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.28), frameMat);
    arm.position.set(Math.sin(a) * 0.14, 0.075, Math.cos(a) * 0.14);
    arm.rotation.y = a;
    chair.add(arm);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.035, 10), frameMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(Math.sin(a) * 0.26, 0.032, Math.cos(a) * 0.26);
    chair.add(wheel);
  }

  // Chrome hydraulic piston
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.28, 12), cMat);
  piston.position.y = 0.21;
  chair.add(piston);

  // Mesh seat cushion (smooth rounded bevel)
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.07, 0.44, 3, 0.025), meshMat);
  seat.position.set(0, 0.38, 0);
  seat.castShadow = true;
  chair.add(seat);

  // T-armrests
  for (const sx of [-0.25, 0.25]) {
    const post = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.18, 0.04, 2, 0.008), frameMat);
    post.position.set(sx, 0.48, 0.02);
    const pad = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.032, 0.22, 2, 0.012), frameMat);
    pad.position.set(sx, 0.58, 0.02);
    chair.add(post, pad);
  }

  // Curved spine backrest
  const spine = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.42, 0.04, 2, 0.01), frameMat);
  spine.position.set(0, 0.56, 0.23);
  spine.rotation.x = 0.12;
  const backMesh = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.44, 0.05, 3, 0.02), meshMat);
  backMesh.position.set(0, 0.65, 0.22);
  backMesh.rotation.x = -0.1;
  backMesh.castShadow = true;

  // Headrest
  const headRest = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.12, 0.055, 3, 0.02), meshMat);
  headRest.position.set(0, 0.95, 0.24);
  chair.add(spine, backMesh, headRest);

  return chair;
}

/**
 * 2. Pro Mechanical Workstation (Tempered Glass RGB PC + Dual Monitor Arms + Mech Keyboard + Speakers)
 */
export function createProWorkstation(desk) {
  const g = new THREE.Group();
  g.position.set(desk.gx, 0.12, desk.gz);
  g.rotation.y = desk.rotY || 0;
  g.add(createContactShadow(1.8, 1.7, 0.72));

  const frameMat = blackSteel();
  const cMat = chromeMat();
  const isMedia = desk.deptId === "media";
  const isDirector = desk.deptId === "director";

  // Desk surface (Walnut for Director, Oak/Matte for others)
  const topMat = isDirector
    ? (() => {
        const w = createWalnutWoodPBR();
        return new THREE.MeshStandardMaterial({ map: w.map, roughnessMap: w.roughnessMap, bumpMap: w.bumpMap, roughness: 0.35 });
      })()
    : new THREE.MeshStandardMaterial({ color: 0xe6ccb2, roughness: 0.42 });

  const top = new THREE.Mesh(new RoundedBoxGeometry(1.65, 0.058, 0.85, 3, 0.022), topMat);
  top.position.y = 0.72;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  // Steel Desk Frame Legs
  for (const lx of [-0.75, 0.75]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.7, 0.72), frameMat);
    leg.position.set(lx, 0.35, 0);
    leg.castShadow = true;
    g.add(leg);
  }

  // XXL Desk Mat
  const mat = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 0.008, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.9 })
  );
  mat.position.set(-0.08, 0.752, 0.12);
  g.add(mat);

  // Mechanical Keyboard with individual raised keycap rows & RGB underglow
  const kbBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.018, 0.13), frameMat);
  kbBase.position.set(-0.12, 0.764, 0.14);
  const kbGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.37, 0.006, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x00cec9, emissive: 0x00cec9, emissiveIntensity: 1.6 })
  );
  kbGlow.position.set(-0.12, 0.756, 0.14);
  g.add(kbBase, kbGlow);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 11; c++) {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.012, 0.022),
        new THREE.MeshStandardMaterial({ color: (r + c) % 5 === 0 ? 0xff6b9d : 0xf1f3f5, roughness: 0.4 })
      );
      cap.position.set(-0.27 + c * 0.03, 0.778, 0.095 + r * 0.028);
      g.add(cap);
    }
  }

  // Ergonomic Mouse
  const mouse = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.045, 6, 10), frameMat);
  mouse.rotation.x = Math.PI / 2;
  mouse.position.set(0.18, 0.768, 0.14);
  g.add(mouse);

  // Coffee Mug + Notebook & Pen
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.038, 0.095, 14),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 })
  );
  mug.position.set(-0.62, 0.795, 0.16);
  const notebook = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.016, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x339af0, roughness: 0.6 })
  );
  notebook.position.set(-0.56, 0.758, -0.05);
  notebook.rotation.y = 0.2;
  g.add(mug, notebook);

  // Studio Monitor Speakers (Left & Right)
  for (const sx of [-0.68, 0.48]) {
    const spk = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.21, 0.15), frameMat);
    spk.position.set(sx, 0.85, -0.25);
    spk.castShadow = true;
    const woofer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.015, 14),
      new THREE.MeshStandardMaterial({ color: 0xfcc419, roughness: 0.4 })
    );
    woofer.rotation.x = Math.PI / 2;
    woofer.position.set(sx, 0.82, -0.172);
    g.add(spk, woofer);
  }

  // Dual Ultra-Thin Monitors on Articulated Hydraulic Metal Arm
  const armBase = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.28, 10), cMat);
  armBase.position.set(-0.08, 0.88, -0.34);
  g.add(armBase);

  const screenTex = createDaVinciTimelineTexture();
  const screenMat = isMedia
    ? new THREE.MeshStandardMaterial({ map: screenTex, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.9, roughness: 0.15 })
    : new THREE.MeshStandardMaterial({ color: 0x14161e, emissive: 0x74b9ff, emissiveIntensity: 0.85, roughness: 0.15 });

  for (const side of [-1, 1]) {
    const armLink = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.025), frameMat);
    armLink.position.set(-0.08 + side * 0.14, 0.98, -0.30);
    armLink.rotation.y = -side * 0.25;
    g.add(armLink);

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.022), frameMat);
    bezel.position.set(-0.08 + side * 0.29, 0.99, -0.22);
    bezel.rotation.y = -side * 0.18;
    bezel.castShadow = true;

    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.53, 0.31), screenMat);
    panel.position.set(-0.08 + side * 0.29, 0.99, -0.208);
    panel.rotation.y = -side * 0.18;
    g.add(bezel, panel);
  }

  // Tempered Glass PC Case with Visible Internal Hardware (GPU 3-fans, CPU cooler, RAM, RGB)
  const pcGroup = new THREE.Group();
  pcGroup.position.set(0.66, 0.94, -0.12);
  const pcFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.42), frameMat);
  pcFrame.castShadow = true;
  const pcGlass = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.36, 0.36), glassCaseMat());
  pcGlass.position.set(-0.108, 0, 0);
  // 3-fan GPU inside
  const gpu = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.26), cMat);
  gpu.position.set(-0.02, -0.05, 0);
  // RGB Cooling Fans
  const rgbMat = new THREE.MeshStandardMaterial({ color: 0xff6b9d, emissive: 0x9b59b6, emissiveIntensity: 1.8 });
  const fan1 = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 16), rgbMat);
  fan1.rotation.y = Math.PI / 2;
  fan1.position.set(-0.04, 0.08, -0.06);
  const fan2 = fan1.clone();
  fan2.position.z = 0.06;
  pcGroup.add(pcFrame, pcGlass, gpu, fan1, fan2);
  g.add(pcGroup);

  // Under-desk mini trash bin & power strip
  const trashBin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.09, 0.28, 10),
    new THREE.MeshStandardMaterial({ color: 0x495057, roughness: 0.65 })
  );
  trashBin.position.set(-0.62, 0.14, 0.12);
  const powerStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.035, 0.07),
    new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.4 })
  );
  powerStrip.position.set(0.1, 0.02, -0.25);
  g.add(trashBin, powerStrip);

  // Ergonomic Chair
  const chair = createErgonomicChair(isDirector ? 0x3b2f2f : 0x2b303a);
  chair.position.set(0, 0, 0.64);
  g.add(chair);

  return g;
}

/**
 * 3. Cinema Camera (Sony FX3 / A7 IV) on RS4 Carbon Gimbal + 7" Field Monitor
 */
export function createStudioCameraRig(x, z) {
  const rig = new THREE.Group();
  rig.position.set(x, 0.12, z);
  rig.add(createContactShadow(0.9, 0.9, 0.6));

  const carbonMat = blackSteel();
  const cMat = chromeMat();

  // Tripod 3 legs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 1.1, 8), carbonMat);
    leg.position.set(Math.cos(a) * 0.24, 0.52, Math.sin(a) * 0.24);
    leg.rotation.z = -Math.cos(a) * 0.42;
    leg.rotation.x = Math.sin(a) * 0.42;
    rig.add(leg);
  }

  // RS4 Gimbal 3-axis motor arm
  const gimbalHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.28, 10), carbonMat);
  gimbalHandle.position.y = 1.12;
  const motorArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), cMat);
  motorArm.position.set(0.06, 1.28, 0);
  rig.add(gimbalHandle, motorArm);

  // Sony FX3 Camera Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.19, 0.16), carbonMat);
  body.position.set(0, 1.38, 0);
  body.castShadow = true;

  // Lens Barrel + Iridescent Purple/Blue Coated Glass Element
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.08, 0.24, 18), carbonMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 1.38, -0.18);
  const glassLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 16, 12),
    new THREE.MeshPhysicalMaterial({ color: 0x5f3dc4, metalness: 0.2, roughness: 0.05, clearcoat: 1.0, iridescence: 1.0 })
  );
  glassLens.scale.set(1, 1, 0.35);
  glassLens.position.set(0, 1.38, -0.295);

  // 7-inch External Field Monitor
  const extMon = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.025), carbonMat);
  extMon.position.set(0, 1.56, 0.05);
  const extScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x20c997, emissiveIntensity: 1.1 })
  );
  extScreen.position.set(0, 1.56, 0.064);

  rig.add(body, barrel, glassLens, extMon, extScreen);
  return rig;
}

/**
 * 4. Aputure/Tolifo Studio LED + Octagonal Softbox with Honeycomb Grid + C-Stand + Local PointLight
 */
export function createAputureSoftboxLight(x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0.12, z);
  g.add(createContactShadow(1.1, 1.1, 0.65));

  const steel = chromeMat();
  const blackMat = blackSteel();

  // C-stand 3-legged base + locking knobs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8), steel);
    leg.rotation.z = Math.PI / 2 - 0.15;
    leg.rotation.y = a;
    leg.position.set(Math.cos(a) * 0.28, 0.08, Math.sin(a) * 0.28);
    g.add(leg);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 1.95, 10), steel);
  mast.position.y = 1.0;
  mast.castShadow = true;
  g.add(mast);

  // Softbox head + octagonal glowing diffuser
  const headGrp = new THREE.Group();
  headGrp.position.set(0, 1.95, 0);
  headGrp.rotation.y = -0.5;
  headGrp.rotation.x = 0.25;

  const ledBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.28, 12), blackMat);
  ledBody.rotation.x = Math.PI / 2;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.16, 0.38, 8), blackMat);
  cone.rotation.x = Math.PI / 2;
  cone.position.z = 0.32;

  const diffuser = new THREE.Mesh(
    new THREE.CircleGeometry(0.54, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3bf, emissiveIntensity: 2.1 })
  );
  diffuser.position.z = 0.515;

  // Honeycomb grid bars
  const gridMat = blackMat;
  for (let i = -2; i <= 2; i++) {
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.012, 0.02), gridMat);
    hBar.position.set(0, i * 0.16, 0.525);
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.86, 0.02), gridMat);
    vBar.position.set(i * 0.16, 0, 0.525);
    headGrp.add(hBar, vBar);
  }

  // Local Studio PointLight
  const studioLight = new THREE.PointLight(0xfff5e0, 2.4, 9, 1.6);
  studioLight.position.set(0, 0, 0.75);
  headGrp.add(ledBody, cone, diffuser, studioLight);

  g.add(headGrp);
  return g;
}

function makeBookSpineMaterial(title, bgHex, textHex = "#ffffff") {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 96, 256);

  // Decorative spine bands
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(0, 18, 96, 10);
  ctx.fillRect(0, 228, 96, 10);

  // Vertical title along book spine
  ctx.save();
  ctx.translate(48, 128);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = textHex;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 18px Nunito, sans-serif";
  ctx.fillText(title, 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
}

/**
 * 5. Resource Room Props (Open Marketing/Media Bookshelves, Multifunction Printer, Blinking Server Rack)
 */
export function createResourceRoomProps(registerInteractive) {
  const grp = new THREE.Group();
  const blackMat = blackSteel();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb07d4f, roughness: 0.5 });
  const pageMat = new THREE.MeshStandardMaterial({ color: 0xfefae0, roughness: 0.8 });
  const cMat = chromeMat();

  const marketingBooks = [
    { title: "MARKETING 5.0", color: "#e03131", fg: "#ffffff" },
    { title: "CONTENT BẠC TỶ", color: "#1971c2", fg: "#ffffff" },
    { title: "TIKTOK VIRAL", color: "#111111", fg: "#20c997" },
    { title: "BRANDING 4.0", color: "#f08c00", fg: "#ffffff" },
    { title: "TRUYỀN THÔNG", color: "#6741d9", fg: "#ffffff" },
    { title: "DIGITAL ADS", color: "#099268", fg: "#ffffff" },
    { title: "STORYTELLING", color: "#c2255c", fg: "#ffffff" },
    { title: "PR & MEDIA", color: "#1e293b", fg: "#fcc419" }
  ];
  const bookMats = marketingBooks.map((b) => makeBookSpineMaterial(b.title, b.color, b.fg));

  // Open-front Bookshelves with clearly visible individual Marketing & Media books
  for (let i = 0; i < 2; i++) {
    const shelf = new THREE.Group();
    shelf.position.set(5.8 + i * 2.2, 0.12, -0.5);
    shelf.add(createContactShadow(1.75, 0.65, 0.65));

    // Back panel + side posts + 4 wooden shelf planks (so books are 100% visible!)
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.58, 0.05), blackMat);
    back.position.set(0, 0.79, -0.21);
    back.castShadow = true;
    shelf.add(back);

    for (const sx of [-0.8, 0.8]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.58, 0.44), blackMat);
      side.position.set(sx, 0.79, 0);
      shelf.add(side);
    }

    for (let r = 0; r < 4; r++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.04, 0.42), woodMat);
      plank.position.set(0, 0.12 + r * 0.46, 0);
      plank.receiveShadow = true;
      shelf.add(plank);
    }

    // Populate 3 shelves with individual thick Marketing & Media books + white top page blocks
    for (let r = 0; r < 3; r++) {
      for (let b = 0; b < 8; b++) {
        const bh = 0.31 + ((b + r) % 3) * 0.035;
        const spineMat = bookMats[(b + r + i * 3) % bookMats.length];
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.13, bh, 0.28),
          [spineMat, spineMat, pageMat, spineMat, spineMat, spineMat]
        );
        const bx = -0.64 + b * 0.175;
        const by = 0.14 + r * 0.46 + bh / 2;
        book.position.set(bx, by, 0.04);
        if (b === 6 && r === 1) book.rotation.z = 0.22;
        book.castShadow = true;
        shelf.add(book);
      }
    }

    grp.add(shelf);
    registerInteractive(back, "resources", "📚 Click mở Phòng Tài Nguyên & Tài liệu");
  }

  // Multifunction Office Printer
  const printer = new THREE.Group();
  printer.position.set(6.0, 0.12, 3.8);
  printer.add(createContactShadow(0.95, 0.9, 0.65));
  const pBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.85, 0.65),
    new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.4 })
  );
  pBody.position.y = 0.425;
  pBody.castShadow = true;
  const pTop = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.62), blackMat);
  pTop.position.y = 0.89;
  printer.add(pBody, pTop);
  grp.add(printer);

  // Server Rack with Mesh Door & Blinking LEDs
  const rack = new THREE.Group();
  rack.position.set(9.1, 0.12, 1.8);
  rack.add(createContactShadow(0.95, 1.0, 0.7));
  const rackCabinet = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.65, 0.85), blackMat);
  rackCabinet.position.y = 0.825;
  rackCabinet.castShadow = true;
  rack.add(rackCabinet);

  const serverLeds = [];
  for (let u = 0; u < 6; u++) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.55), cMat);
    handle.position.set(-0.38, 0.3 + u * 0.22, 0);
    rack.add(handle);

    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 8, 8),
      new THREE.MeshStandardMaterial({
        color: u % 2 === 0 ? 0x20c997 : 0x339af0,
        emissive: u % 2 === 0 ? 0x20c997 : 0x339af0,
        emissiveIntensity: 2.0
      })
    );
    led.position.set(-0.39, 0.3 + u * 0.22, 0.22);
    rack.add(led);
    serverLeds.push(led);
  }
  grp.add(rack);

  return { group: grp, serverLeds };
}

/**
 * 6. Office Micro-Details (Water Dispenser, Coat/Backpack Rack, Mini Pantry Espresso, Indoor Plants)
 */
export function createOfficeMicroDetails() {
  const grp = new THREE.Group();
  const blackMat = blackSteel();
  const cMat = chromeMat();

  // Hot/Cold Water Dispenser near Lobby/Content
  const dispenser = new THREE.Group();
  dispenser.position.set(-3.8, 0.12, 6.1);
  dispenser.add(createContactShadow(0.6, 0.6, 0.55));
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.95, 0.36),
    new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.35 })
  );
  body.position.y = 0.475;
  body.castShadow = true;
  const jug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.38, 12),
    new THREE.MeshPhysicalMaterial({ color: 0x74c0fc, transparent: true, opacity: 0.65, roughness: 0.1 })
  );
  jug.position.y = 1.14;
  dispenser.add(body, jug);
  grp.add(dispenser);

  // Coat & Backpack Rack
  const coatRack = new THREE.Group();
  coatRack.position.set(-9.2, 0.12, 5.8);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 1.65, 8), blackMat);
  pole.position.y = 0.825;
  const bag = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.32, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xff6b9d, roughness: 0.6 })
  );
  bag.position.set(0.14, 1.15, 0);
  coatRack.add(pole, bag);
  grp.add(coatRack);

  // Mini Pantry Counter with Espresso Machine
  const pantry = new THREE.Group();
  pantry.position.set(3.4, 0.12, -1.1);
  pantry.add(createContactShadow(1.3, 0.7, 0.6));
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.85, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x5c3a24, roughness: 0.5 })
  );
  counter.position.y = 0.425;
  counter.castShadow = true;
  const esp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.25), cMat);
  esp.position.set(-0.2, 1.0, 0);
  pantry.add(counter, esp);
  grp.add(pantry);

  return grp;
}
