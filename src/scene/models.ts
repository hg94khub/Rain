import * as THREE from 'three';
import type { ToolType, VehicleState } from '../game/types';
import type { ProceduralTextureSet } from './textures';

export interface ShophouseOptions {
  width: number;
  depth: number;
  floors: number;
  wallColor: number;
  awningColor: number;
  signTexture: THREE.CanvasTexture;
}

export function createShophouse(opts: ShophouseOptions): THREE.Group {
  const group = new THREE.Group();
  const floorH = 3.65;
  const totalH = opts.floors * floorH;

  const wallMat = new THREE.MeshStandardMaterial({
    color: opts.wallColor,
    roughness: 0.88,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.78,
    metalness: 0.04,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    emissive: 0xf5c97a,
    emissiveIntensity: 0.18,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.85,
  });
  const awningMat = new THREE.MeshStandardMaterial({
    color: opts.awningColor,
    roughness: 0.68,
    metalness: 0.05,
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.45,
    metalness: 0.55,
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: opts.signTexture,
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.04,
    emissive: 0xffffff,
    emissiveMap: opts.signTexture,
    emissiveIntensity: 0.14,
  });

  // Main building volume (pivot at bottom-center, front faces +Z)
  const body = new THREE.Mesh(new THREE.BoxGeometry(opts.width, totalH, opts.depth), wallMat);
  body.position.y = totalH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Raised concrete threshold plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(opts.width + 0.1, 0.24, opts.depth + 0.3), trimMat);
  plinth.position.set(0, 0.12, 0.1);
  plinth.receiveShadow = true;
  group.add(plinth);

  // Ground floor recessed storefront & roller shutter
  const storeFront = new THREE.Mesh(new THREE.BoxGeometry(opts.width * 0.78, 2.2, 0.18), glassMat);
  storeFront.position.set(0, 1.24, opts.depth / 2 + 0.02);
  storeFront.userData.isWindow = true;
  group.add(storeFront);

  const shutterBox = new THREE.Mesh(new THREE.BoxGeometry(opts.width * 0.8, 0.28, 0.24), shutterMat);
  shutterBox.position.set(0, 2.42, opts.depth / 2 + 0.08);
  group.add(shutterBox);

  // Side pilasters
  [-1, 1].forEach((s) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.45, totalH, 0.26), trimMat);
    pil.position.set(s * (opts.width / 2 - 0.22), totalH / 2, opts.depth / 2 + 0.06);
    group.add(pil);
  });

  // Sloped shop awning (sits below signboard!)
  const awning = new THREE.Mesh(new THREE.BoxGeometry(opts.width * 0.9, 0.13, 1.38), awningMat);
  awning.position.set(0, 2.55, opts.depth / 2 + 0.68);
  awning.rotation.x = 0.24;
  awning.castShadow = true;
  group.add(awning);

  // Thai signboard fascia (mounted cleanly between awning and 2nd-floor ledge!)
  const sign = new THREE.Mesh(new THREE.BoxGeometry(opts.width * 0.86, 0.78, 0.16), signMat);
  sign.position.set(0, 3.16, opts.depth / 2 + 0.34);
  group.add(sign);

  // Upper floor windows, balconies & ledges
  for (let f = 1; f < opts.floors; f++) {
    const yBase = f * floorH;
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(opts.width + 0.12, 0.2, 0.62), trimMat);
    ledge.position.set(0, yBase + 0.14, opts.depth / 2 + 0.24);
    group.add(ledge);

    // Balcony railing bar
    const rail = new THREE.Mesh(new THREE.BoxGeometry(opts.width * 0.78, 0.08, 0.08), shutterMat);
    rail.position.set(0, yBase + 0.98, opts.depth / 2 + 0.5);
    group.add(rail);

    // Two windows per floor
    const winCount = opts.width > 6.5 ? 2 : 1;
    for (let wi = 0; wi < winCount; wi++) {
      const wx = winCount === 2 ? (wi === 0 ? -opts.width * 0.22 : opts.width * 0.22) : 0;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.6, 0.12), glassMat);
      win.position.set(wx, yBase + 1.65, opts.depth / 2 + 0.04);
      win.userData.isWindow = true;
      group.add(win);

      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.16, 0.24), trimMat);
      frameTop.position.set(wx, yBase + 2.52, opts.depth / 2 + 0.1);
      group.add(frameTop);
    }

    // Small AC condenser unit on side
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.5, 0.35), trimMat);
    ac.position.set(opts.width * 0.35, yBase + 0.78, opts.depth / 2 + 0.25);
    group.add(ac);
  }

  // Roof parapet & stainless water tank (iconic Thai shophouse silhouette)
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(opts.width + 0.1, 0.65, opts.depth + 0.1), trimMat);
  parapet.position.y = totalH + 0.3;
  group.add(parapet);

  const tankMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.78,
    roughness: 0.28,
  });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.2, 12), tankMat);
  tank.position.set(-opts.width * 0.2, totalH + 0.9, -0.5);
  group.add(tank);

  return group;
}

export function createTree(seed = 1): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4f3a,
    roughness: 0.92,
    metalness: 0.0,
  });
  const greens = [0x2f6f3e, 0x3b7d48, 0x2a6139];
  const leafMat1 = new THREE.MeshStandardMaterial({
    color: greens[seed % greens.length],
    roughness: 0.84,
    metalness: 0.02,
  });
  const leafMat2 = new THREE.MeshStandardMaterial({
    color: 0x4b8f4f,
    roughness: 0.82,
    metalness: 0.02,
  });

  // Ground base collar
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x4a3728, roughness: 0.95 });
  const soil = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 1.15), soilMat);
  soil.position.y = 0.03;
  group.add(soil);

  // Tapered main trunk
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 2.35, 8), trunkMat);
  trunk.position.y = 1.18;
  trunk.castShadow = true;
  group.add(trunk);

  // Angled secondary branch
  const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.2, 6), trunkMat);
  branch.position.set(0.32, 2.1, 0.15);
  branch.rotation.z = -0.55;
  group.add(branch);

  // Layered canopy clusters
  const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.22, 1), leafMat1);
  c1.position.set(0, 3.0, 0);
  c1.scale.set(1.1, 0.82, 1.05);
  c1.castShadow = true;
  group.add(c1);

  const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 1), leafMat2);
  c2.position.set(0.68, 2.7, 0.35);
  c2.castShadow = true;
  group.add(c2);

  const c3 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), leafMat1);
  c3.position.set(-0.62, 2.65, -0.32);
  c3.castShadow = true;
  group.add(c3);

  group.userData.canopy = [c1, c2, c3];
  return group;
}

export function createStreetLight(): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.36,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfcd34d,
    emissiveIntensity: 0.2,
    roughness: 0.2,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.45, 8), poleMat);
  base.position.y = 0.22;
  group.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 5.2, 8), poleMat);
  pole.position.y = 2.8;
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 1.65), poleMat);
  arm.position.set(0, 5.3, 0.72);
  arm.rotation.x = -0.14;
  group.add(arm);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.56), poleMat);
  housing.position.set(0, 5.38, 1.48);
  group.add(housing);

  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.44), bulbMat);
  bulb.position.set(0, 5.3, 1.48);
  bulb.userData.isLampBulb = true;
  group.add(bulb);

  return group;
}

export function createVehicleMesh(v: VehicleState, contactShadowTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: v.colorHex,
    metalness: 0.35,
    roughness: 0.32,
    clearcoat: 0.9,
    clearcoatRoughness: 0.15,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.82 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.85,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.65,
  });

  // Soft grounded contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(v.length + 0.8, 2.35),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  group.add(shadowPlane);

  const width = v.kind === 'van' ? 1.92 : 1.78;
  const chassisH = v.kind === 'suv' ? 0.72 : v.kind === 'van' ? 0.88 : 0.56;

  // Lower chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(v.length, chassisH, width), bodyMat);
  chassis.position.y = 0.34 + chassisH / 2;
  chassis.castShadow = true;
  group.add(chassis);

  // Cabin upper silhouette
  const cabinLen = v.kind === 'van' ? v.length * 0.86 : v.kind === 'suv' ? v.length * 0.62 : v.length * 0.52;
  const cabinH = v.kind === 'van' ? 0.85 : v.kind === 'suv' ? 0.68 : 0.56;
  const cabinX = v.kind === 'van' ? -0.1 : v.kind === 'suv' ? -0.35 : -0.18;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(cabinLen, cabinH, width - 0.14), bodyMat);
  cabin.position.set(cabinX, 0.34 + chassisH + cabinH / 2 - 0.04, 0);
  cabin.castShadow = true;
  group.add(cabin);

  // Windshield wrap band
  const wind = new THREE.Mesh(new THREE.BoxGeometry(cabinLen + 0.06, cabinH * 0.66, width - 0.08), glassMat);
  wind.position.set(cabinX, 0.34 + chassisH + cabinH * 0.46, 0);
  group.add(wind);

  // Front headlights (+X is forward)
  [-0.56, 0.56].forEach((oz) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.34), headMat);
    hl.position.set(v.length / 2 + 0.02, 0.66, oz);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.36), tailMat);
    tl.position.set(-v.length / 2 - 0.02, 0.68, oz);
    tl.userData.isTailLight = true;
    group.add(tl);
  });

  // 4 rotating wheels
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.26, 8);
  rimGeo.rotateX(Math.PI / 2);
  const wheels: THREE.Object3D[] = [];
  const xOff = v.length * 0.32;
  const zOff = width / 2 - 0.02;
  [
    [xOff, zOff],
    [xOff, -zOff],
    [-xOff, zOff],
    [-xOff, -zOff],
  ].forEach(([wx, wz]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.32, wz);
    wg.add(new THREE.Mesh(wheelGeo, wheelMat));
    wg.add(new THREE.Mesh(rimGeo, rimMat));
    group.add(wg);
    wheels.push(wg);
  });

  group.userData.wheels = wheels;
  group.userData.bodyMat = bodyMat;
  group.userData.hazardLight = tailMat;
  return group;
}

export function createEngineeringStructure(
  type: ToolType,
  textures: ProceduralTextureSet,
  side: 'north' | 'south'
): THREE.Group {
  const group = new THREE.Group();
  const faceSign = side === 'south' ? -1 : 1; // points toward road center

  if (type === 'drain') {
    // Upgraded heavy-duty storm drain grate + blue collar + wide underground culvert box
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.55, roughness: 0.3 });
    const grateMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.82, roughness: 0.28 });

    const collar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.09, 1.35), steelMat);
    collar.position.y = 0.04;
    group.add(collar);

    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 1.1), grateMat);
      bar.position.set(i * 0.38, 0.055, 0);
      group.add(bar);
    }

    // Small blue roadside marker post showing upgraded drain status
    const marker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 })
    );
    marker.position.set(1.5, 0.44, -faceSign * 0.55);
    group.add(marker);

    // Underground upsized culvert pipe (visible clearly in drain cutaway view!)
    const pipeMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      metalness: 0.35,
      roughness: 0.38,
      emissive: 0x0369a1,
      emissiveIntensity: 0.28,
    });
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 3.6, 16), pipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.y = -1.15;
    group.add(pipe);

    const riser = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.1), pipeMat);
    riser.position.y = -0.58;
    group.add(riser);
  } else if (type === 'basin') {
    // Surface plaza inspection hatches + level gauge pillar + large underground concrete retention tank
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
    const hatchMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, metalness: 0.45, roughness: 0.38 });

    const pad = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, 3.4), concreteMat);
    pad.position.y = 0.28;
    group.add(pad);

    [-2.0, 2.0].forEach((ox) => {
      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.14, 16), hatchMat);
      hatch.position.set(ox, 0.36, 0);
      group.add(hatch);
    });

    // Water level gauge standpipe with glowing level bar
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.8, 0.42), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 }));
    pillar.position.set(0, 1.15, -faceSign * 1.15);
    group.add(pillar);

    const fillBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 1.25, 0.46),
      new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x14b8a6, emissiveIntensity: 0.55 })
    );
    fillBar.position.set(0, 1.15, -faceSign * 1.15);
    fillBar.userData.isBasinGauge = true;
    group.add(fillBar);

    // Massive underground concrete cistern tank (visible in drain cutaway view)
    const tankWallMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.7,
      transparent: true,
      opacity: 0.55,
    });
    const tank = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.0, 3.6), tankWallMat);
    tank.position.y = -1.2;
    group.add(tank);

    const waterBlock = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.7, 3.2),
      new THREE.MeshStandardMaterial({
        color: 0x14b8a6,
        emissive: 0x0d9488,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.82,
      })
    );
    waterBlock.position.y = -1.2;
    waterBlock.userData.isBasinWater = true;
    group.add(waterBlock);
  } else if (type === 'pump') {
    // High-capacity industrial diesel/electric pump station
    const skidMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.68, roughness: 0.4 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.35, roughness: 0.34 });
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.52, roughness: 0.28 });

    const skid = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.26, 1.55), skidMat);
    skid.position.y = 0.37;
    skid.castShadow = true;
    group.add(skid);

    const motor = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.05, 1.05), bodyMat);
    motor.position.set(0.2, 1.02, 0);
    motor.castShadow = true;
    group.add(motor);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 1.25), skidMat);
    roof.position.set(0.2, 1.6, 0);
    group.add(roof);

    // Suction intake pipe pointing down into road gutter
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.4, 12), pipeMat);
    intake.position.set(-0.72, 0.65, faceSign * 0.82);
    intake.rotation.x = faceSign * 0.52;
    group.add(intake);

    // Discharge pipe shooting out over curb
    const discharge = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.65, 12), pipeMat);
    discharge.position.set(0.85, 1.25, -faceSign * 0.65);
    discharge.rotation.x = faceSign * 1.15;
    group.add(discharge);

    // Animated rotating status fan / impeller disk
    const rotor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.65 })
    );
    rotor.rotation.x = Math.PI / 2;
    rotor.position.set(-0.3, 1.05, faceSign * 0.58);
    rotor.userData.isPumpRotor = true;
    group.add(rotor);

    // Water discharge jet arc (visible while actively pumping!)
    const jet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.18, 1.9, 10),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.78,
      })
    );
    jet.position.set(0.85, 0.95, -faceSign * 1.9);
    jet.rotation.x = faceSign * 1.05;
    jet.userData.isPumpJet = true;
    jet.visible = false;
    group.add(jet);
  } else if (type === 'barrier') {
    // Interlocking modular flood barrier wall (11m span shielding shophouse fronts!)
    const panelMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.38, metalness: 0.2 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const braceMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.34 });

    for (let i = -2; i <= 2; i++) {
      const px = i * 2.2;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.92, 0.22), panelMat);
      panel.position.set(px, 0.7, 0);
      panel.castShadow = true;
      group.add(panel);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.18, 0.25), stripeMat);
      stripe.position.set(px, 0.95, 0);
      group.add(stripe);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.3), braceMat);
      post.position.set(px + 1.05, 0.74, 0);
      group.add(post);

      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.12), braceMat);
      brace.position.set(px, 0.56, -faceSign * 0.32);
      brace.rotation.x = faceSign * 0.6;
      group.add(brace);
    }
  } else if (type === 'garden') {
    // Permeable pavement + sunken rain garden swale with lush greenery
    const paverMat = new THREE.MeshStandardMaterial({
      map: textures.permeablePaver,
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.02,
    });
    const borderMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });
    const plantMat1 = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.82 });
    const plantMat2 = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.78 });

    const bed = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 3.0), paverMat);
    bed.position.y = 0.28;
    bed.receiveShadow = true;
    group.add(bed);

    // Stone border frame
    [-1.55, 1.55].forEach((oz) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.22, 0.22), borderMat);
      curb.position.set(0, 0.33, oz);
      group.add(curb);
    });

    // Ornamental rain garden plants & shrubs
    for (let i = -2; i <= 2; i++) {
      const shrub = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.45 + (Math.abs(i) % 2) * 0.15, 0),
        i % 2 === 0 ? plantMat1 : plantMat2
      );
      shrub.position.set(i * 1.25, 0.55, (i % 2 === 0 ? -0.45 : 0.45));
      shrub.scale.set(1.2, 0.78, 1.1);
      shrub.castShadow = true;
      group.add(shrub);
    }
  }

  return group;
}

export function createConstructionRig(): THREE.Group {
  const group = new THREE.Group();
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });

  // 4 corner safety cones
  [
    [-1.1, -0.8],
    [1.1, -0.8],
    [-1.1, 0.8],
    [1.1, 0.8],
  ].forEach(([cx, cz]) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.65, 8), coneMat);
    cone.position.set(cx, 0.55, cz);
    group.add(cone);
  });

  // Progress bar pillar
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.95, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.52;
  ring.userData.isBuildRing = true;
  group.add(ring);

  return group;
}
