/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export interface ProceduralMaps {
  floorColor: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  woolBump: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  shadowDisc: THREE.CanvasTexture;
  sparkle: THREE.CanvasTexture;
  dispose: () => void;
}

export function createStudioTextures(maxAniso: number): ProceduralMaps {
  // 1. High-resolution Nero Marquina Obsidian Marble Floor (Color + Roughness + Bump)
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Base polished obsidian stone
  cCtx.fillStyle = '#070B16';
  cCtx.fillRect(0, 0, size, size);

  // Polished tile roughness (~0.16)
  rCtx.fillStyle = 'rgb(42, 42, 42)';
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = 'rgb(140, 140, 140)';
  bCtx.fillRect(0, 0, size, size);

  // Fine mineral grain & subtle stone variation
  for (let i = 0; i < 65; i++) {
    const x = (i * 179) % size;
    const y = (i * 313) % size;
    const rad = 70 + (i % 5) * 35;
    const g = cCtx.createRadialGradient(x, y, 4, x, y, rad);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(20, 32, 58, 0.24)' : 'rgba(12, 18, 34, 0.26)');
    g.addColorStop(1, 'rgba(7, 11, 22, 0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    const rg = rCtx.createRadialGradient(x, y, 4, x, y, rad);
    rg.addColorStop(0, i % 2 === 0 ? 'rgba(26, 26, 26, 0.45)' : 'rgba(65, 65, 65, 0.35)');
    rg.addColorStop(1, 'rgba(42, 42, 42, 0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Sharp marble veining (champagne gold & cool mineral slate)
  for (let v = 0; v < 36; v++) {
    const isGold = v % 3 === 0;
    cCtx.strokeStyle = isGold ? 'rgba(230, 190, 114, 0.11)' : 'rgba(148, 163, 184, 0.08)';
    cCtx.lineWidth = isGold ? 1.4 : 1.0;
    bCtx.strokeStyle = 'rgba(115, 115, 115, 0.4)';
    bCtx.lineWidth = 1.2;

    cCtx.beginPath();
    bCtx.beginPath();
    let vx = (v * 137) % size;
    let vy = (v * 241) % size;
    cCtx.moveTo(vx, vy);
    bCtx.moveTo(vx, vy);
    for (let s = 0; s < 6; s++) {
      vx += Math.sin(v * 0.9 + s * 1.2) * 72 + 25;
      vy += Math.cos(v * 1.3 + s * 0.8) * 62;
      cCtx.lineTo(vx, vy);
      bCtx.lineTo(vx, vy);
    }
    cCtx.stroke();
    bCtx.stroke();
  }

  // Architectural tile seams with satin brass hairline inlay
  const step = 256;
  cCtx.strokeStyle = 'rgba(230, 190, 114, 0.14)';
  cCtx.lineWidth = 2;
  rCtx.strokeStyle = 'rgb(145, 145, 145)';
  rCtx.lineWidth = 4;
  bCtx.strokeStyle = 'rgb(75, 75, 75)';
  bCtx.lineWidth = 4;

  for (let i = 0; i <= size; i += step) {
    cCtx.beginPath();
    cCtx.moveTo(i, 0);
    cCtx.lineTo(i, size);
    cCtx.moveTo(0, i);
    cCtx.lineTo(size, i);
    cCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(i, 0);
    rCtx.lineTo(i, size);
    rCtx.moveTo(0, i);
    rCtx.lineTo(size, i);
    rCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i, size);
    bCtx.moveTo(0, i);
    bCtx.lineTo(size, i);
    bCtx.stroke();
  }

  const floorColor = new THREE.CanvasTexture(colorCanvas);
  floorColor.wrapS = floorColor.wrapT = THREE.RepeatWrapping;
  floorColor.repeat.set(9, 9);
  floorColor.colorSpace = THREE.SRGBColorSpace;
  floorColor.anisotropy = maxAniso;

  const floorRoughness = new THREE.CanvasTexture(roughCanvas);
  floorRoughness.wrapS = floorRoughness.wrapT = THREE.RepeatWrapping;
  floorRoughness.repeat.set(9, 9);
  floorRoughness.anisotropy = maxAniso;

  const floorBump = new THREE.CanvasTexture(bumpCanvas);
  floorBump.wrapS = floorBump.wrapT = THREE.RepeatWrapping;
  floorBump.repeat.set(9, 9);
  floorBump.anisotropy = maxAniso;

  // 2. Worsted Wool Suit Micro-Weave Bump Map
  const wSize = 256;
  const woolCanvas = document.createElement('canvas');
  woolCanvas.width = wSize;
  woolCanvas.height = wSize;
  const wCtx = woolCanvas.getContext('2d')!;
  wCtx.fillStyle = 'rgb(128, 128, 128)';
  wCtx.fillRect(0, 0, wSize, wSize);
  for (let y = 0; y < wSize; y += 4) {
    for (let x = 0; x < wSize; x += 4) {
      const shade = ((x + y) / 4) % 2 === 0 ? 156 : 102;
      wCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      wCtx.fillRect(x, y, 2, 3);
    }
  }
  const woolBump = new THREE.CanvasTexture(woolCanvas);
  woolBump.wrapS = woolBump.wrapT = THREE.RepeatWrapping;
  woolBump.repeat.set(10, 10);
  woolBump.anisotropy = maxAniso;

  // 3. Pebbled Saffiano Leather Grain Bump Map
  const lSize = 256;
  const leatherCanvas = document.createElement('canvas');
  leatherCanvas.width = lSize;
  leatherCanvas.height = lSize;
  const lCtx = leatherCanvas.getContext('2d')!;
  lCtx.fillStyle = 'rgb(124, 124, 124)';
  lCtx.fillRect(0, 0, lSize, lSize);
  lCtx.strokeStyle = 'rgba(170, 170, 170, 0.35)';
  lCtx.lineWidth = 1;
  for (let i = -lSize; i < lSize * 2; i += 6) {
    lCtx.beginPath();
    lCtx.moveTo(i, 0);
    lCtx.lineTo(i + lSize, lSize);
    lCtx.stroke();
    lCtx.beginPath();
    lCtx.moveTo(i, lSize);
    lCtx.lineTo(i + lSize, 0);
    lCtx.stroke();
  }
  const leatherBump = new THREE.CanvasTexture(leatherCanvas);
  leatherBump.wrapS = leatherBump.wrapT = THREE.RepeatWrapping;
  leatherBump.repeat.set(5, 5);
  leatherBump.anisotropy = maxAniso;

  // 4. Crisp Ground Contact Shadow Disc
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 256;
  sCanvas.height = 256;
  const sCtx = sCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(128, 128, 6, 128, 128, 120);
  sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  sGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.32)');
  sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 256, 256);
  const shadowDisc = new THREE.CanvasTexture(sCanvas);
  shadowDisc.colorSpace = THREE.SRGBColorSpace;

  // 5. Crisp Luminous Mote Texture
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 128;
  pCanvas.height = 128;
  const pCtx = pCanvas.getContext('2d')!;
  const pGrad = pCtx.createRadialGradient(64, 64, 1, 64, 64, 60);
  pGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  pGrad.addColorStop(0.28, 'rgba(226, 232, 240, 0.85)');
  pGrad.addColorStop(0.6, 'rgba(147, 197, 253, 0.28)');
  pGrad.addColorStop(1, 'rgba(59, 130, 246, 0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 128, 128);
  const sparkle = new THREE.CanvasTexture(pCanvas);
  sparkle.colorSpace = THREE.SRGBColorSpace;

  return {
    floorColor,
    floorRoughness,
    floorBump,
    woolBump,
    leatherBump,
    shadowDisc,
    sparkle,
    dispose: () => {
      floorColor.dispose();
      floorRoughness.dispose();
      floorBump.dispose();
      woolBump.dispose();
      leatherBump.dispose();
      shadowDisc.dispose();
      sparkle.dispose();
    },
  };
}

export interface SculptedExecutiveRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  headGroup: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  leftEyebrow: THREE.Mesh;
  rightEyebrow: THREE.Mesh;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightHandGrip: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
}

export interface ExecutiveStyleOptions {
  suitColor: number;
  lapelColor: number;
  tieColor: number;
  tieSheenColor: number;
  includeLapelPin?: boolean;
}

/**
 * Builds a realistic, contoured executive character with sculpted LatheGeometry torso/head,
 * beveled notched lapels, curved TubeGeometry brows/hair locks, articulated eyelids & irises,
 * sculpted hands, and almond-toe Oxford shoes. Zero boxy primitives.
 */
export function buildSculptedExecutive(
  maps: ProceduralMaps,
  options: ExecutiveStyleOptions
): SculptedExecutiveRig {
  const root = new THREE.Group();

  const suitMat = new THREE.MeshPhysicalMaterial({
    color: options.suitColor,
    roughness: 0.78,
    metalness: 0.05,
    bumpMap: maps.woolBump,
    bumpScale: 0.0025,
    sheen: 0.45,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x475569),
  });

  const lapelMat = new THREE.MeshPhysicalMaterial({
    color: options.lapelColor,
    roughness: 0.36,
    metalness: 0.16,
    clearcoat: 0.25,
    clearcoatRoughness: 0.4,
  });

  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.52,
    metalness: 0.02,
  });

  const tieMat = new THREE.MeshPhysicalMaterial({
    color: options.tieColor,
    roughness: 0.24,
    metalness: 0.14,
    sheen: 0.85,
    sheenRoughness: 0.35,
    sheenColor: new THREE.Color(options.tieSheenColor),
  });

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8a382,
    roughness: 0.48,
    metalness: 0.01,
    clearcoat: 0.08,
    clearcoatRoughness: 0.65,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x171210,
    roughness: 0.68,
    metalness: 0.08,
  });

  const leatherMat = new THREE.MeshPhysicalMaterial({
    color: 0x110d0c,
    roughness: 0.22,
    metalness: 0.14,
    bumpMap: maps.leatherBump,
    bumpScale: 0.002,
    clearcoat: 0.42,
    clearcoatRoughness: 0.28,
  });

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6be72,
    roughness: 0.16,
    metalness: 0.96,
    anisotropy: 0.75,
  });

  // --- HIPS (Pelvis pivot at y = 0.92m above ground) ---
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const pelvisGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, -0.08),
      new THREE.Vector2(0.135, -0.05),
      new THREE.Vector2(0.148, 0.02),
      new THREE.Vector2(0.14, 0.08),
    ],
    24
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, suitMat);
  pelvisMesh.scale.set(1.12, 1, 0.82);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Leather belt & beveled gold buckle
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.016, 12, 32), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.12, 0.83, 1.0);
  belt.position.y = 0.055;
  hips.add(belt);

  const buckleShape = new THREE.Shape();
  buckleShape.moveTo(-0.022, -0.016);
  buckleShape.lineTo(0.022, -0.016);
  buckleShape.lineTo(0.022, 0.016);
  buckleShape.lineTo(-0.022, 0.016);
  buckleShape.closePath();
  const buckleGeo = new THREE.ExtrudeGeometry(buckleShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  buckleGeo.center();
  const buckle = new THREE.Mesh(buckleGeo, goldMat);
  buckle.position.set(0, 0.055, 0.133);
  hips.add(buckle);

  // --- LOWER SPINE ---
  const spine = new THREE.Group();
  spine.position.y = 0.07;
  hips.add(spine);

  // Tailored torso waist-to-skirt lathe
  const waistGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.168, -0.11),
      new THREE.Vector2(0.156, -0.02),
      new THREE.Vector2(0.139, 0.08),
      new THREE.Vector2(0.154, 0.2),
    ],
    26
  );
  const waistMesh = new THREE.Mesh(waistGeo, suitMat);
  waistMesh.scale.set(1.14, 1, 0.82);
  waistMesh.castShadow = true;
  spine.add(waistMesh);

  // Tailored jacket buttons
  [-0.02, 0.065].forEach((by) => {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.008, 16), lapelMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, by, 0.132);
    spine.add(btn);
  });

  // --- UPPER CHEST ---
  const chest = new THREE.Group();
  chest.position.y = 0.2;
  spine.add(chest);

  const chestLathe = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.152, 0),
      new THREE.Vector2(0.184, 0.11),
      new THREE.Vector2(0.194, 0.21),
      new THREE.Vector2(0.155, 0.275),
      new THREE.Vector2(0.068, 0.295),
    ],
    28
  );
  const torsoMesh = new THREE.Mesh(chestLathe, suitMat);
  torsoMesh.scale.set(1.18, 1, 0.78);
  torsoMesh.castShadow = true;
  chest.add(torsoMesh);

  // Crisp Egyptian cotton dress shirt V-placket
  const shirtShape = new THREE.Shape();
  shirtShape.moveTo(0, -0.02);
  shirtShape.lineTo(0.068, 0.23);
  shirtShape.lineTo(-0.068, 0.23);
  shirtShape.closePath();
  const shirtGeo = new THREE.ExtrudeGeometry(shirtShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  const shirtFront = new THREE.Mesh(shirtGeo, shirtMat);
  shirtFront.position.set(0, 0.035, 0.118);
  shirtFront.rotation.x = -0.08;
  chest.add(shirtFront);

  // Sculpted notched lapels (beveled ExtrudeGeometry)
  const lapelShape = new THREE.Shape();
  lapelShape.moveTo(0, 0);
  lapelShape.lineTo(0.036, 0.12);
  lapelShape.lineTo(0.052, 0.14);
  lapelShape.lineTo(0.034, 0.16);
  lapelShape.lineTo(0.056, 0.22);
  lapelShape.lineTo(0.022, 0.235);
  lapelShape.lineTo(-0.012, 0.04);
  lapelShape.closePath();
  const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 3,
  });

  const leftLapel = new THREE.Mesh(lapelGeo, lapelMat);
  leftLapel.position.set(-0.018, 0.035, 0.132);
  leftLapel.scale.set(-1, 1, 1);
  leftLapel.rotation.set(-0.09, 0.18, 0.08);
  chest.add(leftLapel);

  const rightLapel = new THREE.Mesh(lapelGeo, lapelMat);
  rightLapel.position.set(0.018, 0.035, 0.132);
  rightLapel.rotation.set(-0.09, -0.18, -0.08);
  chest.add(rightLapel);

  // Silk tie with sculpted Windsor knot + blade + brushed gold tie bar
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.021, 14, 12), tieMat);
  knot.scale.set(1.05, 0.95, 0.85);
  knot.position.set(0, 0.245, 0.143);
  chest.add(knot);

  const tieShape = new THREE.Shape();
  tieShape.moveTo(0, 0);
  tieShape.lineTo(0.018, -0.028);
  tieShape.lineTo(0.023, -0.185);
  tieShape.lineTo(0, -0.22);
  tieShape.lineTo(-0.023, -0.185);
  tieShape.lineTo(-0.018, -0.028);
  tieShape.closePath();
  const tieGeo = new THREE.ExtrudeGeometry(tieShape, {
    depth: 0.009,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 3,
  });
  const tieMesh = new THREE.Mesh(tieGeo, tieMat);
  tieMesh.position.set(0, 0.242, 0.136);
  tieMesh.rotation.x = -0.08;
  chest.add(tieMesh);

  const tieBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.0035, 0.032, 4, 10), goldMat);
  tieBar.rotation.z = Math.PI / 2;
  tieBar.position.set(0.004, 0.125, 0.15);
  chest.add(tieBar);

  // Folded linen pocket square (beveled)
  const sqShape = new THREE.Shape();
  sqShape.moveTo(-0.022, 0);
  sqShape.lineTo(0.022, 0);
  sqShape.lineTo(0.016, 0.022);
  sqShape.lineTo(0, 0.016);
  sqShape.lineTo(-0.015, 0.024);
  sqShape.closePath();
  const sqGeo = new THREE.ExtrudeGeometry(sqShape, {
    depth: 0.004,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  const pocketSquare = new THREE.Mesh(sqGeo, shirtMat);
  pocketSquare.position.set(0.105, 0.165, 0.132);
  pocketSquare.rotation.set(-0.1, -0.25, -0.12);
  chest.add(pocketSquare);

  if (options.includeLapelPin) {
    const lapelPin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.006, 16), goldMat);
    lapelPin.rotation.x = Math.PI / 2;
    lapelPin.position.set(-0.058, 0.195, 0.145);
    chest.add(lapelPin);
  }

  // --- NECK, COLLAR & SCULPTED HEAD ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.09, 20), skinMat);
  neck.position.y = 0.305;
  chest.add(neck);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.066, 0.016, 12, 24, Math.PI * 1.65),
    shirtMat
  );
  collar.rotation.x = Math.PI / 2 + 0.14;
  collar.rotation.z = Math.PI * 0.67;
  collar.position.y = 0.278;
  chest.add(collar);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.345;
  chest.add(headGroup);

  // Organic contoured cranium + cheek/jaw profile via LatheGeometry
  const headProfile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.045, 0.014),
    new THREE.Vector2(0.072, 0.042),
    new THREE.Vector2(0.095, 0.088),
    new THREE.Vector2(0.104, 0.132),
    new THREE.Vector2(0.1, 0.174),
    new THREE.Vector2(0.076, 0.212),
    new THREE.Vector2(0.036, 0.228),
    new THREE.Vector2(0.001, 0.232),
  ];
  const headMesh = new THREE.Mesh(new THREE.LatheGeometry(headProfile, 30), skinMat);
  headMesh.scale.set(0.92, 1.0, 1.04);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Sculpted nose bridge (beveled ExtrudeGeometry profile)
  const noseShape = new THREE.Shape();
  noseShape.moveTo(0, 0.032);
  noseShape.lineTo(0.019, 0.002);
  noseShape.lineTo(0.004, -0.008);
  noseShape.lineTo(-0.004, 0);
  noseShape.closePath();
  const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 3,
  });
  noseGeo.center();
  noseGeo.rotateY(-Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.position.set(0, 0.095, 0.104);
  headGroup.add(nose);

  // Subtle lip contour
  const lipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.022, 0.056, 0.092),
    new THREE.Vector3(0, 0.054, 0.098),
    new THREE.Vector3(0.022, 0.056, 0.092),
  ]);
  const lips = new THREE.Mesh(
    new THREE.TubeGeometry(lipCurve, 12, 0.0045, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xb06e5c, roughness: 0.5 })
  );
  headGroup.add(lips);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.021, 14, 12);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.scale.set(0.38, 1.08, 0.68);
  leftEar.position.set(-0.095, 0.104, -0.006);
  headGroup.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.scale.set(0.38, 1.08, 0.68);
  rightEar.position.set(0.095, 0.104, -0.006);
  headGroup.add(rightEar);

  // Detailed Eyes: Sclera + Iris + Pupil + Articulated Eyelid Cap
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x2b4c7e, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.1 });

  function createEye(side: -1 | 1) {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.034, 0.12, 0.091);
    headGroup.add(eyePivot);

    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 16, 14), scleraMat);
    eyeball.scale.set(1.02, 0.88, 0.72);
    eyePivot.add(eyeball);

    const iris = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.003, 14), irisMat);
    iris.rotation.x = Math.PI / 2;
    iris.position.z = 0.0082;
    eyePivot.add(iris);

    const pupil = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.0034, 12), pupilMat);
    pupil.rotation.x = Math.PI / 2;
    pupil.position.z = 0.0086;
    eyePivot.add(pupil);

    // Upper eyelid hemisphere (rotates down around X to blink!)
    const eyelid = new THREE.Mesh(
      new THREE.SphereGeometry(0.0138, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      skinMat
    );
    eyelid.scale.set(1.06, 0.94, 0.8);
    eyelid.rotation.x = -0.68; // open resting position
    eyePivot.add(eyelid);

    return eyelid;
  }

  const leftEyelid = createEye(-1);
  const rightEyelid = createEye(1);

  // Curved natural eyebrows (TubeGeometry)
  function createBrow(side: -1 | 1) {
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.016, -0.002, 0.002),
      new THREE.Vector3(0, 0.003, 0.005),
      new THREE.Vector3(0.017, -0.001, 0),
    ]);
    const brow = new THREE.Mesh(new THREE.TubeGeometry(browCurve, 12, 0.0038, 8, false), hairMat);
    brow.position.set(side * 0.034, 0.142, 0.095);
    brow.scale.x = side;
    headGroup.add(brow);
    return brow;
  }

  const leftEyebrow = createBrow(-1);
  const rightEyebrow = createBrow(1);

  // Groomed multi-volume hair (sculpted crown + swept wave crest + side contours)
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.107, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCrown.scale.set(0.95, 1.06, 1.07);
  hairCrown.position.set(0, 0.125, -0.008);
  hairCrown.rotation.x = -0.22;
  hairCrown.castShadow = true;
  headGroup.add(hairCrown);

  const waveCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.068, 0.178, 0.056),
    new THREE.Vector3(-0.015, 0.205, 0.072),
    new THREE.Vector3(0.045, 0.198, 0.058),
    new THREE.Vector3(0.082, 0.168, 0.02),
  ]);
  const hairWave = new THREE.Mesh(new THREE.TubeGeometry(waveCurve, 20, 0.025, 12, false), hairMat);
  hairWave.scale.set(1, 0.85, 1.15);
  hairWave.castShadow = true;
  headGroup.add(hairWave);

  [-1, 1].forEach((s) => {
    const sideCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.088, 0.165, 0.022),
      new THREE.Vector3(s * 0.094, 0.13, 0.012),
      new THREE.Vector3(s * 0.088, 0.095, 0.004),
    ]);
    const sideBurn = new THREE.Mesh(new THREE.TubeGeometry(sideCurve, 10, 0.012, 8, false), hairMat);
    headGroup.add(sideBurn);
  });

  // --- ARMS & SCULPTED HANDS ---
  function createArm(side: -1 | 1) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.236, 0.224, 0);
    chest.add(shoulder);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 14), suitMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.047, 0.275, 18), suitMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.275;
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 12), suitMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.036, 0.245, 18), suitMat);
    forearm.position.y = -0.122;
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.035, 0.024, 16), shirtMat);
    cuff.position.y = -0.25;
    elbow.add(cuff);

    const handGroup = new THREE.Group();
    handGroup.position.y = -0.285;
    elbow.add(handGroup);

    // Sculpted palm (rounded Capsule + beveled fingers & angled thumb)
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.036, 6, 12), skinMat);
    palm.scale.set(0.62, 1.0, 1.18);
    palm.castShadow = true;
    handGroup.add(palm);

    const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.036, 6, 12), skinMat);
    fingers.scale.set(0.58, 1.0, 1.12);
    fingers.position.set(-side * 0.008, -0.042, 0.006);
    fingers.rotation.z = side * 0.16;
    handGroup.add(fingers);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.024, 4, 10), skinMat);
    thumb.position.set(0, -0.014, 0.028);
    thumb.rotation.x = 0.55;
    handGroup.add(thumb);

    return { shoulder, elbow, handGroup };
  }

  const leftArm = createArm(-1);
  const rightArm = createArm(1);

  // --- LEGS & SCULPTED OXFORD SHOES ---
  // Sleek side profile ExtrudeGeometry Oxford shoe (touches y = -0.05m relative to ankle)
  const shoeProfile = new THREE.Shape();
  shoeProfile.moveTo(-0.055, -0.05);
  shoeProfile.lineTo(0.215, -0.05);
  shoeProfile.quadraticCurveTo(0.23, -0.032, 0.212, -0.018);
  shoeProfile.quadraticCurveTo(0.14, 0.008, 0.065, 0.025);
  shoeProfile.lineTo(0.015, 0.028);
  shoeProfile.lineTo(-0.052, 0.016);
  shoeProfile.closePath();

  const shoeGeo = new THREE.ExtrudeGeometry(shoeProfile, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 4,
  });
  shoeGeo.translate(0, 0, -0.036);
  shoeGeo.rotateY(-Math.PI / 2);

  function createLeg(side: -1 | 1) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, -0.05, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.077, 0.058, 0.42, 20), suitMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.057, 16, 14), suitMat);
    knee.add(kneeCap);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.057, 0.043, 0.4, 20), suitMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.y = -0.4;
    knee.add(ankle);

    const shoe = new THREE.Mesh(shoeGeo, leatherMat);
    shoe.castShadow = true;
    ankle.add(shoe);

    return { hip, knee, ankle };
  }

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);

  return {
    root,
    hips,
    spine,
    chest,
    headGroup,
    leftEyelid,
    rightEyelid,
    leftEyebrow,
    rightEyebrow,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightHandGrip: rightArm.handGroup,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftAnkle: leftLeg.ankle,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightAnkle: rightLeg.ankle,
  };
}
