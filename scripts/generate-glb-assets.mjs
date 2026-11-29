/**
 * Generates clean, stylized binary GLB assets for Freedom Company:
 *   - public/models/executive.glb (skeletal SkinnedMesh businessman + walk/place/jumpBack/amazedIdle clips)
 *   - public/models/briefcase.glb (beveled brown leather briefcase with LidPivot, ClaspLatch, GlowPlate)
 */

import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

if (typeof FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        this.onloadend?.();
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = 'data:application/octet-stream;base64,' + Buffer.from(buf).toString('base64');
        this.onloadend?.();
      });
    }
  };
}

function buildSkinnedTube(rings, radialSegments, capEnds = true) {
  const positions = [];
  const uvs = [];
  const skinIndices = [];
  const skinWeights = [];
  const indices = [];
  const stride = radialSegments + 1;

  for (let r = 0; r < rings.length; r++) {
    const spec = rings[r];
    const v = r / Math.max(1, rings.length - 1);
    for (let s = 0; s <= radialSegments; s++) {
      const u = s / radialSegments;
      const theta = u * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      positions.push(
        spec.cx + cos * spec.rx,
        spec.cy,
        spec.cz + sin * spec.rz
      );
      uvs.push(u, v);
      skinIndices.push(spec.bA, spec.bB, 0, 0);
      skinWeights.push(spec.wA, spec.wB, 0, 0);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegments; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  if (capEnds && rings.length >= 2) {
    const first = rings[0];
    const bIdx = positions.length / 3;
    positions.push(first.cx, first.cy, first.cz);
    uvs.push(0.5, 0);
    skinIndices.push(first.bA, first.bB, 0, 0);
    skinWeights.push(first.wA, first.wB, 0, 0);
    for (let s = 0; s < radialSegments; s++) {
      indices.push(bIdx, s, s + 1);
    }

    const last = rings[rings.length - 1];
    const topStart = (rings.length - 1) * stride;
    const tIdx = positions.length / 3;
    positions.push(last.cx, last.cy, last.cz);
    uvs.push(0.5, 1);
    skinIndices.push(last.bA, last.bB, 0, 0);
    skinWeights.push(last.wA, last.wB, 0, 0);
    for (let s = 0; s < radialSegments; s++) {
      indices.push(tIdx, topStart + s + 1, topStart + s);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildSkinnedArm(dir, shoulderPos, bShoulder, bUpper, bFore, bHand, radialSegments = 28) {
  const sleeveSlices = [
    { x: -0.055, ry: 0.068, rz: 0.064, bA: bShoulder, wA: 0.92, bB: bUpper, wB: 0.08 },
    { x: -0.010, ry: 0.067, rz: 0.063, bA: bShoulder, wA: 0.65, bB: bUpper, wB: 0.35 },
    { x: 0.032, ry: 0.063, rz: 0.059, bA: bUpper, wA: 0.78, bB: bShoulder, wB: 0.22 },
    { x: 0.085, ry: 0.057, rz: 0.055, bA: bUpper, wA: 0.96, bB: bShoulder, wB: 0.04 },
    { x: 0.16, ry: 0.052, rz: 0.050, bA: bUpper, wA: 1.0, bB: bFore, wB: 0.0 },
    { x: 0.23, ry: 0.049, rz: 0.047, bA: bUpper, wA: 0.66, bB: bFore, wB: 0.34 },
    { x: 0.265, ry: 0.047, rz: 0.045, bA: bUpper, wA: 0.44, bB: bFore, wB: 0.56 },
    { x: 0.31, ry: 0.046, rz: 0.044, bA: bFore, wA: 0.84, bB: bUpper, wB: 0.16 },
    { x: 0.39, ry: 0.043, rz: 0.041, bA: bFore, wA: 0.96, bB: bHand, wB: 0.04 },
    { x: 0.47, ry: 0.040, rz: 0.038, bA: bFore, wA: 0.88, bB: bHand, wB: 0.12 },
  ];

  const positions = [];
  const uvs = [];
  const skinIndices = [];
  const skinWeights = [];
  const indices = [];
  const stride = radialSegments + 1;

  for (let r = 0; r < sleeveSlices.length; r++) {
    const s = sleeveSlices[r];
    const v = r / Math.max(1, sleeveSlices.length - 1);
    const x = shoulderPos.x + dir * s.x;
    for (let k = 0; k <= radialSegments; k++) {
      const u = k / radialSegments;
      const theta = u * Math.PI * 2;
      positions.push(
        x,
        shoulderPos.y + Math.cos(theta) * s.ry,
        shoulderPos.z + Math.sin(theta) * s.rz
      );
      uvs.push(u, v);
      skinIndices.push(s.bA, s.bB, 0, 0);
      skinWeights.push(s.wA, s.wB, 0, 0);
    }
  }

  for (let r = 0; r < sleeveSlices.length - 1; r++) {
    for (let k = 0; k < radialSegments; k++) {
      const a = r * stride + k;
      const b = a + 1;
      const c = (r + 1) * stride + k;
      const d = c + 1;
      if (dir === 1) indices.push(a, b, c, b, d, c);
      else indices.push(a, c, b, b, c, d);
    }
  }

  // Caps
  const first = sleeveSlices[0];
  const fIdx = positions.length / 3;
  positions.push(shoulderPos.x + dir * first.x, shoulderPos.y, shoulderPos.z);
  uvs.push(0.5, 0);
  skinIndices.push(first.bA, first.bB, 0, 0);
  skinWeights.push(first.wA, first.wB, 0, 0);
  for (let k = 0; k < radialSegments; k++) {
    if (dir === 1) indices.push(fIdx, k + 1, k);
    else indices.push(fIdx, k, k + 1);
  }

  const last = sleeveSlices[sleeveSlices.length - 1];
  const lStart = (sleeveSlices.length - 1) * stride;
  const lIdx = positions.length / 3;
  positions.push(shoulderPos.x + dir * last.x, shoulderPos.y, shoulderPos.z);
  uvs.push(0.5, 1);
  skinIndices.push(last.bA, last.bB, 0, 0);
  skinWeights.push(last.wA, last.wB, 0, 0);
  for (let k = 0; k < radialSegments; k++) {
    if (dir === 1) indices.push(lIdx, lStart + k, lStart + k + 1);
    else indices.push(lIdx, lStart + k + 1, lStart + k);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function bindSingleBone(geo, boneIndex) {
  const count = geo.getAttribute('position').count;
  const si = new Uint16Array(count * 4);
  const sw = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    si[i * 4] = boneIndex;
    sw[i * 4] = 1.0;
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  return geo;
}

function roundedRectShape(w, h, r) {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

function quatTrack(boneName, times, eulers) {
  const values = [];
  const q = new THREE.Quaternion();
  const prevQ = new THREE.Quaternion();
  const e = new THREE.Euler();
  eulers.forEach(([rx, ry, rz], idx) => {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    if (idx > 0 && q.dot(prevQ) < 0) {
      q.set(-q.x, -q.y, -q.z, -q.w);
    }
    prevQ.copy(q);
    values.push(q.x, q.y, q.z, q.w);
  });
  return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
}

function vecTrack(boneName, times, vecs) {
  const values = [];
  for (const [x, y, z] of vecs) values.push(x, y, z);
  return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, values);
}

function createExecutiveSceneAndClips() {
  const root = new THREE.Group();
  root.name = 'ExecutiveRoot';

  // Stylized PBR Clay / Fabric Materials (clean & readable on solid cobalt blue)
  const suitMat = new THREE.MeshStandardMaterial({
    name: 'SuitNavy',
    color: 0x1d293d,
    roughness: 0.68,
    metalness: 0.05,
  });
  const lapelMat = new THREE.MeshStandardMaterial({
    name: 'SuitLapel',
    color: 0x131c2c,
    roughness: 0.44,
    metalness: 0.1,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    name: 'WhiteShirt',
    color: 0xf8fafc,
    roughness: 0.48,
    metalness: 0.02,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    name: 'FreedomTie',
    color: 0x2563eb,
    roughness: 0.34,
    metalness: 0.14,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    name: 'GoldAccent',
    color: 0xf3cb68,
    roughness: 0.25,
    metalness: 0.88,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    name: 'SkinTone',
    color: 0xe6b593,
    roughness: 0.56,
    metalness: 0.01,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    name: 'HairDark',
    color: 0x1f1714,
    roughness: 0.62,
    metalness: 0.05,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    name: 'OxfordBrown',
    color: 0x5d3218,
    roughness: 0.32,
    metalness: 0.12,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    name: 'ShoeSole',
    color: 0x2a1a12,
    roughness: 0.72,
  });
  const scleraMat = new THREE.MeshStandardMaterial({
    name: 'EyeWhite',
    color: 0xffffff,
    roughness: 0.14,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    name: 'EyeIris',
    color: 0x1e293b,
    roughness: 0.15,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({
    name: 'Catchlight',
    color: 0xffffff,
  });
  const mouthMat = new THREE.MeshStandardMaterial({
    name: 'MouthDark',
    color: 0x3f181c,
    roughness: 0.65,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    name: 'LipTone',
    color: 0xb96f62,
    roughness: 0.48,
  });

  // Bone Hierarchy
  const bones = [];
  const makeBone = (name, parent, x, y, z) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    if (parent) parent.add(b);
    bones.push(b);
    return b;
  };

  const hipsBone = makeBone('Hips', null, 0, 0.90, 0); // 0
  const spineBone = makeBone('Spine', hipsBone, 0, 0.14, 0); // 1 (1.04)
  const chestBone = makeBone('Chest', spineBone, 0, 0.21, 0); // 2 (1.25)
  const neckBone = makeBone('Neck', chestBone, 0, 0.22, 0); // 3 (1.47)
  const headBone = makeBone('Head', neckBone, 0, 0.11, 0); // 4 (1.58)

  const leftShoulder = makeBone('LeftShoulder', chestBone, -0.09, 0.15, 0); // 5
  const leftArm = makeBone('LeftArm', leftShoulder, -0.12, 0, 0); // 6 (-0.21, 1.40)
  const leftForeArm = makeBone('LeftForeArm', leftArm, -0.25, 0, 0); // 7
  const leftHand = makeBone('LeftHand', leftForeArm, -0.23, 0, 0); // 8

  const rightShoulder = makeBone('RightShoulder', chestBone, 0.09, 0.15, 0); // 9
  const rightArm = makeBone('RightArm', rightShoulder, 0.12, 0, 0); // 10 (+0.21, 1.40)
  const rightForeArm = makeBone('RightForeArm', rightArm, 0.25, 0, 0); // 11
  const rightHand = makeBone('RightHand', rightForeArm, 0.23, 0, 0); // 12

  const leftUpLeg = makeBone('LeftUpLeg', hipsBone, -0.098, -0.02, 0); // 13 (0.88)
  const leftLeg = makeBone('LeftLeg', leftUpLeg, 0, -0.40, 0); // 14 (0.48)
  const leftFoot = makeBone('LeftFoot', leftLeg, 0, -0.41, 0); // 15 (0.07)

  const rightUpLeg = makeBone('RightUpLeg', hipsBone, 0.098, -0.02, 0); // 16
  const rightLeg = makeBone('RightLeg', rightUpLeg, 0, -0.40, 0); // 17
  const rightFoot = makeBone('RightFoot', rightLeg, 0, -0.41, 0); // 18

  root.add(hipsBone);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);

  const addSkinned = (geo, mat, name) => {
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.bind(skeleton);
    root.add(mesh);
    return mesh;
  };

  // 1. High-Subdivision Tailored Suit Jacket (smooth contoured shoulders & slim waist)
  const jacketGeo = buildSkinnedTube(
    [
      { cx: 0, cy: 0.72, cz: 0, rx: 0.198, rz: 0.134, bA: 0, wA: 0.9, bB: 1, wB: 0.1 },
      { cx: 0, cy: 0.86, cz: 0, rx: 0.186, rz: 0.124, bA: 0, wA: 0.72, bB: 1, wB: 0.28 },
      { cx: 0, cy: 1.02, cz: 0, rx: 0.158, rz: 0.104, bA: 1, wA: 0.85, bB: 0, wB: 0.15 },
      { cx: 0, cy: 1.15, cz: 0, rx: 0.174, rz: 0.112, bA: 1, wA: 0.45, bB: 2, wB: 0.55 },
      { cx: 0, cy: 1.29, cz: 0, rx: 0.198, rz: 0.112, bA: 2, wA: 0.94, bB: 1, wB: 0.06 },
      { cx: 0, cy: 1.38, cz: 0, rx: 0.212, rz: 0.108, bA: 2, wA: 1.0, bB: 3, wB: 0.0 },
      { cx: 0, cy: 1.43, cz: 0, rx: 0.196, rz: 0.102, bA: 2, wA: 0.96, bB: 3, wB: 0.04 },
      { cx: 0, cy: 1.47, cz: 0, rx: 0.108, rz: 0.082, bA: 2, wA: 0.75, bB: 3, wB: 0.25 },
    ],
    40,
    true
  );
  addSkinned(jacketGeo, suitMat, 'SuitJacket');

  // 2. Smooth High-Subdivision Trousers (tucked neatly inside jacket hem)
  const buildLeg = (xSign, bUp, bLow, bFoot, label) => {
    const x = xSign * 0.095;
    const legGeo = buildSkinnedTube(
      [
        { cx: x, cy: 0.075, cz: 0, rx: 0.055, rz: 0.057, bA: bLow, wA: 0.85, bB: bFoot, wB: 0.15 },
        { cx: x, cy: 0.24, cz: 0, rx: 0.063, rz: 0.065, bA: bLow, wA: 1.0, bB: bUp, wB: 0.0 },
        { cx: x, cy: 0.43, cz: 0, rx: 0.068, rz: 0.071, bA: bLow, wA: 0.78, bB: bUp, wB: 0.22 },
        { cx: x, cy: 0.48, cz: 0, rx: 0.070, rz: 0.073, bA: bUp, wA: 0.5, bB: bLow, wB: 0.5 },
        { cx: x, cy: 0.55, cz: 0, rx: 0.074, rz: 0.077, bA: bUp, wA: 0.82, bB: bLow, wB: 0.18 },
        { cx: x, cy: 0.75, cz: 0, rx: 0.077, rz: 0.081, bA: bUp, wA: 0.94, bB: 0, wB: 0.06 },
        { cx: x, cy: 0.88, cz: 0, rx: 0.077, rz: 0.081, bA: bUp, wA: 0.65, bB: 0, wB: 0.35 },
      ],
      32,
      true
    );
    addSkinned(legGeo, suitMat, label);
  };
  buildLeg(-1, 13, 14, 15, 'LeftTrouser');
  buildLeg(1, 16, 17, 18, 'RightTrouser');

  // 3. Seamless Sleeves emerging directly from tailored shoulders (zero ball-joint bulbs)
  const shoulderY = 1.40;
  addSkinned(
    buildSkinnedArm(-1, new THREE.Vector3(-0.198, shoulderY, 0), 5, 6, 7, 8, 28),
    suitMat,
    'LeftSleeve'
  );
  addSkinned(
    buildSkinnedArm(1, new THREE.Vector3(0.198, shoulderY, 0), 9, 10, 11, 12, 28),
    suitMat,
    'RightSleeve'
  );

  // 4. Sculpted Accessories bound cleanly to single bones
  const addRigid = (geo, mat, boneIdx, tx, ty, tz, rx = 0, ry = 0, rz = 0, name = 'Part') => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(tx, ty, tz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1)
    );
    geo.applyMatrix4(m);
    bindSingleBone(geo, boneIdx);
    addSkinned(geo, mat, name);
  };

  // Sculpted stylized hands (smooth palm + subtle thumb)
  for (const [dir, bHand, bFore, side] of [
    [-1, 8, 7, 'Left'],
    [1, 12, 11, 'Right'],
  ]) {
    const cuffGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.024, 24);
    cuffGeo.rotateZ(Math.PI / 2);
    addRigid(cuffGeo, shirtMat, bFore, dir * 0.680, shoulderY, 0, 0, 0, 0, `${side}Cuff`);

    const palmGeo = new THREE.CapsuleGeometry(0.032, 0.056, 12, 22);
    palmGeo.rotateZ(Math.PI / 2);
    palmGeo.scale(1.0, 0.72, 1.12);
    addRigid(palmGeo, skinMat, bHand, dir * 0.740, shoulderY, 0, 0, 0, 0, `${side}Palm`);

    const thumbGeo = new THREE.CapsuleGeometry(0.014, 0.026, 8, 14);
    thumbGeo.rotateY(Math.PI / 4);
    addRigid(thumbGeo, skinMat, bHand, dir * 0.715, shoulderY + 0.01, 0.034, 0.6, 0, dir * -0.4, `${side}Thumb`);
  }

  // Crisp Flush V-Placket Shirt Chest, Collar, Beveled Lapels & Tie (zero floating gap)
  const shirtShape = new THREE.Shape();
  shirtShape.moveTo(-0.046, 0.098);
  shirtShape.lineTo(0.046, 0.098);
  shirtShape.lineTo(0.007, -0.090);
  shirtShape.lineTo(-0.007, -0.090);
  shirtShape.closePath();
  const shirtGeo = new THREE.ExtrudeGeometry(shirtShape, {
    depth: 0.004,
    bevelEnabled: true,
    bevelThickness: 0.0012,
    bevelSize: 0.0012,
    bevelSegments: 2,
  });
  addRigid(shirtGeo, shirtMat, 2, 0, 1.356, 0.1115, -0.075, 0, 0, 'ShirtFront');

  const collarGeo = new THREE.CylinderGeometry(0.062, 0.072, 0.046, 32);
  addRigid(collarGeo, shirtMat, 3, 0, 1.478, 0.004, 0, 0, 0, 'ShirtCollar');

  // Beveled silk tie hugging chest smoothly
  const tieShape = new THREE.Shape();
  tieShape.moveTo(-0.013, 0.092);
  tieShape.lineTo(0.013, 0.092);
  tieShape.lineTo(0.017, -0.058);
  tieShape.lineTo(0, -0.092);
  tieShape.lineTo(-0.017, -0.058);
  tieShape.closePath();
  const tieGeo = new THREE.ExtrudeGeometry(tieShape, {
    depth: 0.004,
    bevelEnabled: true,
    bevelThickness: 0.0015,
    bevelSize: 0.0015,
    bevelSegments: 2,
  });
  addRigid(tieGeo, tieMat, 2, 0, 1.342, 0.1180, -0.075, 0, 0, 'SilkTie');

  const tieClipGeo = new THREE.BoxGeometry(0.028, 0.005, 0.004);
  addRigid(tieClipGeo, goldMat, 2, 0.005, 1.342, 0.1245, -0.075, 0, 0, 'TieClip');

  // Sleek tapered suit lapels hugging chest contour cleanly
  const lapelShape = new THREE.Shape();
  lapelShape.moveTo(0, 0.096);
  lapelShape.lineTo(0.032, 0.084);
  lapelShape.lineTo(0.018, -0.088);
  lapelShape.lineTo(0, -0.094);
  lapelShape.closePath();
  for (const s of [-1, 1]) {
    const lGeo = new THREE.ExtrudeGeometry(lapelShape, {
      depth: 0.005,
      bevelEnabled: true,
      bevelThickness: 0.0015,
      bevelSize: 0.0015,
      bevelSegments: 2,
    });
    if (s === -1) lGeo.scale(-1, 1, 1);
    addRigid(lGeo, lapelMat, 2, s * 0.054, 1.350, 0.1118, -0.075, s * -0.11, s * -0.13, s === -1 ? 'LeftLapel' : 'RightLapel');
  }

  // High-smoothness Stylized Leather Oxford Shoes
  for (const [s, fBone, label] of [
    [-1, 15, 'Left'],
    [1, 18, 'Right'],
  ]) {
    const shoeUpper = new THREE.CapsuleGeometry(0.048, 0.105, 14, 28);
    shoeUpper.rotateX(Math.PI / 2);
    shoeUpper.scale(0.95, 0.72, 1.0);
    addRigid(shoeUpper, shoeMat, fBone, s * 0.098, 0.044, 0.042, 0, 0, 0, `${label}Shoe`);

    const soleGeo = new THREE.CapsuleGeometry(0.050, 0.110, 12, 24);
    soleGeo.rotateX(Math.PI / 2);
    soleGeo.scale(0.98, 0.25, 1.02);
    addRigid(soleGeo, soleMat, fBone, s * 0.098, 0.012, 0.042, 0, 0, 0, `${label}Sole`);
  }

  // Smooth High-Subdivision Neck & Expressive Stylized Head (48x40 segments)
  const neckGeo = new THREE.CylinderGeometry(0.050, 0.058, 0.12, 32);
  addRigid(neckGeo, skinMat, 3, 0, 1.52, 0, 0, 0, 0, 'NeckMesh');

  const headGeo = new THREE.SphereGeometry(0.134, 48, 40);
  headGeo.scale(0.94, 1.07, 0.96);
  addRigid(headGeo, skinMat, 4, 0, 1.70, 0.004, 0, 0, 0, 'HeadMesh');

  const noseGeo = new THREE.SphereGeometry(0.018, 20, 20);
  noseGeo.scale(0.86, 1.04, 1.24);
  addRigid(noseGeo, skinMat, 4, 0, 1.69, 0.132, 0, 0, 0, 'NoseMesh');

  for (const s of [-1, 1]) {
    const earGeo = new THREE.SphereGeometry(0.025, 20, 20);
    earGeo.scale(0.45, 1.0, 0.75);
    addRigid(earGeo, skinMat, 4, s * 0.126, 1.695, -0.006, 0, 0, 0, s === -1 ? 'LeftEar' : 'RightEar');
  }

  // Sculpted Smooth Groomed Hair (unified organic dome + smooth swept wave, zero bumps)
  const hairCapGeo = new THREE.SphereGeometry(0.139, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.56);
  hairCapGeo.scale(0.97, 1.05, 1.01);
  addRigid(hairCapGeo, hairMat, 4, 0, 1.722, -0.008, 0.20, 0, 0, 'HairCap');

  const hairBackGeo = new THREE.SphereGeometry(0.138, 40, 26, Math.PI * 0.96, Math.PI * 1.08, Math.PI * 0.22, Math.PI * 0.48);
  hairBackGeo.scale(0.97, 1.05, 1.01);
  addRigid(hairBackGeo, hairMat, 4, 0, 1.716, -0.008, 0.08, 0, 0, 'HairBack');

  for (const s of [-1, 1]) {
    const sideburnGeo = new THREE.CapsuleGeometry(0.013, 0.032, 8, 14);
    addRigid(sideburnGeo, hairMat, 4, s * 0.118, 1.716, 0.012, 0.06, 0, s * -0.06, s === -1 ? 'LeftSideburn' : 'RightSideburn');
  }

  const hairFrontGeo = new THREE.SphereGeometry(0.068, 28, 22);
  hairFrontGeo.scale(1.42, 0.52, 0.96);
  addRigid(hairFrontGeo, hairMat, 4, 0.008, 1.816, 0.044, 0.14, 0.06, 0.04, 'HairWave');

  // Direct Child Face Nodes on headBone (high-resolution eyes, specular catchlights & animated expressions)
  const faceGroup = new THREE.Group();
  faceGroup.name = 'FaceGroup';
  faceGroup.position.set(0, 0.12, 0);
  headBone.add(faceGroup);

  for (const [s, tag] of [
    [-1, 'Left'],
    [1, 'Right'],
  ]) {
    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 24, 20).scale(1.06, 1.08, 0.56),
      scleraMat
    );
    sclera.name = `${tag}Sclera`;
    sclera.position.set(s * 0.047, 0.022, 0.114);
    faceGroup.add(sclera);

    const iris = new THREE.Mesh(
      new THREE.SphereGeometry(0.0145, 20, 20).scale(1, 1, 0.5),
      irisMat
    );
    iris.name = `${tag}Iris`;
    iris.position.set(s * 0.047, 0.022, 0.124);
    faceGroup.add(iris);

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 12, 12), catchlightMat);
    catchlight.name = `${tag}Catchlight`;
    catchlight.position.set(s * 0.047 + 0.0048, 0.028, 0.131);
    faceGroup.add(catchlight);

    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.0265, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1.08, 1.08, 0.62),
      skinMat
    );
    lid.name = `${tag}Eyelid`;
    lid.position.set(s * 0.047, 0.025, 0.115);
    lid.scale.y = 0.18;
    faceGroup.add(lid);

    const brow = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0056, 0.030, 8, 14).rotateZ(Math.PI / 2),
      hairMat
    );
    brow.name = `${tag}Brow`;
    brow.position.set(s * 0.048, 0.058, 0.119);
    brow.rotation.z = s * -0.06;
    faceGroup.add(brow);
  }

  const mouthClosed = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0042, 0.028, 8, 14).rotateZ(Math.PI / 2),
    lipMat
  );
  mouthClosed.name = 'MouthClosed';
  mouthClosed.position.set(0, -0.056, 0.116);
  faceGroup.add(mouthClosed);

  const mouthSurprised = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 22, 22).scale(0.92, 1.24, 0.50),
    mouthMat
  );
  mouthSurprised.name = 'MouthSurprised';
  mouthSurprised.position.set(0, -0.058, 0.113);
  mouthSurprised.scale.setScalar(0.01);
  faceGroup.add(mouthSurprised);

  // Right Hand Grip Socket for carrying briefcase.glb
  const rightHandSocket = new THREE.Group();
  rightHandSocket.name = 'RightHandSocket';
  rightHandSocket.position.set(0.075, -0.01, 0);
  rightHand.add(rightHandSocket);

  // ==================== ANIMATION CLIPS ====================
  const LA_DOWN = 1.40;
  const RA_DOWN = -1.40;

  // 1. Crisp Fast Brisk Walk Cycle (0.56s)
  const wT = [0, 0.14, 0.28, 0.42, 0.56];
  const walk = new THREE.AnimationClip('walk', 0.56, [
    vecTrack('Hips', wT, [
      [0, 0.88, 0],
      [0, 0.928, 0],
      [0, 0.88, 0],
      [0, 0.928, 0],
      [0, 0.88, 0],
    ]),
    quatTrack('Hips', wT, [
      [0.04, 0.09, 0],
      [0.02, 0, 0.030],
      [0.04, -0.09, 0],
      [0.02, 0, -0.030],
      [0.04, 0.09, 0],
    ]),
    quatTrack('Spine', wT, [
      [0.04, -0.04, 0],
      [0.05, 0, 0],
      [0.04, 0.04, 0],
      [0.05, 0, 0],
      [0.04, -0.04, 0],
    ]),
    quatTrack('Chest', wT, [
      [0.04, -0.07, 0],
      [0.03, 0, -0.025],
      [0.04, 0.07, 0],
      [0.03, 0, 0.025],
      [0.04, -0.07, 0],
    ]),
    quatTrack('Head', wT, [
      [-0.02, 0.04, 0],
      [-0.04, 0, 0],
      [-0.02, -0.04, 0],
      [-0.04, 0, 0],
      [-0.02, 0.04, 0],
    ]),
    quatTrack('LeftArm', wT, [
      [0.44, 0, LA_DOWN],
      [0.0, 0, LA_DOWN],
      [-0.46, 0, LA_DOWN],
      [0.0, 0, LA_DOWN],
      [0.44, 0, LA_DOWN],
    ]),
    quatTrack('LeftForeArm', wT, [
      [0, 0.24, 0],
      [0, 0.34, 0],
      [0, 0.48, 0],
      [0, 0.34, 0],
      [0, 0.24, 0],
    ]),
    quatTrack('RightArm', wT, [
      [-0.14, 0, RA_DOWN - 0.06],
      [-0.02, 0, RA_DOWN - 0.06],
      [0.10, 0, RA_DOWN - 0.06],
      [-0.02, 0, RA_DOWN - 0.06],
      [-0.14, 0, RA_DOWN - 0.06],
    ]),
    quatTrack('RightForeArm', wT, [
      [0, -0.14, 0],
      [0, -0.16, 0],
      [0, -0.14, 0],
      [0, -0.16, 0],
      [0, -0.14, 0],
    ]),
    quatTrack('LeftUpLeg', wT, [
      [-0.48, 0, 0],
      [0.05, 0, 0],
      [0.46, 0, 0],
      [-0.16, 0, 0],
      [-0.48, 0, 0],
    ]),
    quatTrack('LeftLeg', wT, [
      [0.16, 0, 0],
      [0.08, 0, 0],
      [0.26, 0, 0],
      [0.68, 0, 0],
      [0.16, 0, 0],
    ]),
    quatTrack('RightUpLeg', wT, [
      [0.46, 0, 0],
      [-0.16, 0, 0],
      [-0.48, 0, 0],
      [0.05, 0, 0],
      [0.46, 0, 0],
    ]),
    quatTrack('RightLeg', wT, [
      [0.26, 0, 0],
      [0.68, 0, 0],
      [0.16, 0, 0],
      [0.08, 0, 0],
      [0.26, 0, 0],
    ]),
    quatTrack('LeftFoot', wT, [
      [0.24, 0, 0],
      [-0.05, 0, 0],
      [-0.24, 0, 0],
      [0.08, 0, 0],
      [0.24, 0, 0],
    ]),
    quatTrack('RightFoot', wT, [
      [-0.24, 0, 0],
      [0.08, 0, 0],
      [0.24, 0, 0],
      [-0.05, 0, 0],
      [-0.24, 0, 0],
    ]),
  ]);

  // 2. Crisp Briefcase Placement (0.40s)
  const pT = [0, 0.11, 0.22, 0.32, 0.40];
  const place = new THREE.AnimationClip('place', 0.40, [
    vecTrack('Hips', pT, [
      [0, 0.90, 0],
      [0, 0.71, -0.04],
      [0, 0.65, -0.05],
      [0, 0.72, -0.02],
      [0, 0.80, 0],
    ]),
    quatTrack('Hips', pT, [
      [0, 0, 0],
      [0.22, 0, 0],
      [0.30, -0.08, 0],
      [0.18, -0.04, 0],
      [0.06, 0, 0],
    ]),
    quatTrack('Spine', pT, [
      [0.03, 0, 0],
      [0.24, 0, 0],
      [0.32, -0.06, 0],
      [0.18, 0, 0],
      [0.08, 0, 0],
    ]),
    quatTrack('Chest', pT, [
      [0.02, 0, 0],
      [0.18, 0, 0],
      [0.24, -0.05, 0],
      [0.14, 0, 0],
      [0.06, 0, 0],
    ]),
    quatTrack('Head', pT, [
      [0.04, 0, 0],
      [-0.10, 0, 0],
      [-0.16, 0, 0],
      [-0.06, 0, 0],
      [0.04, 0, 0],
    ]),
    quatTrack('LeftArm', pT, [
      [0, 0, LA_DOWN],
      [0.20, 0, LA_DOWN - 0.12],
      [0.24, 0, LA_DOWN - 0.15],
      [0.12, 0, LA_DOWN - 0.08],
      [0.06, 0, LA_DOWN],
    ]),
    quatTrack('LeftForeArm', pT, [
      [0, 0.22, 0],
      [0, 0.44, 0],
      [0, 0.52, 0],
      [0, 0.34, 0],
      [0, 0.24, 0],
    ]),
    quatTrack('RightArm', pT, [
      [-0.05, 0, RA_DOWN],
      [-0.54, 0, RA_DOWN + 0.08],
      [-0.68, 0, RA_DOWN + 0.12],
      [-0.36, 0, RA_DOWN + 0.05],
      [-0.12, 0, RA_DOWN],
    ]),
    quatTrack('RightForeArm', pT, [
      [0, -0.15, 0],
      [0, -0.12, 0],
      [0, -0.08, 0],
      [0, -0.36, 0],
      [0, -0.22, 0],
    ]),
    quatTrack('LeftUpLeg', pT, [
      [-0.08, 0, 0],
      [-0.58, 0, 0],
      [-0.78, 0, 0],
      [-0.48, 0, 0],
      [-0.22, 0, 0],
    ]),
    quatTrack('LeftLeg', pT, [
      [0.12, 0, 0],
      [0.86, 0, 0],
      [1.10, 0, 0],
      [0.70, 0, 0],
      [0.34, 0, 0],
    ]),
    quatTrack('RightUpLeg', pT, [
      [0.06, 0, 0],
      [-0.44, 0, 0],
      [-0.62, 0, 0],
      [-0.38, 0, 0],
      [-0.18, 0, 0],
    ]),
    quatTrack('RightLeg', pT, [
      [0.08, 0, 0],
      [0.72, 0, 0],
      [0.96, 0, 0],
      [0.60, 0, 0],
      [0.28, 0, 0],
    ]),
    quatTrack('LeftFoot', pT, [
      [-0.04, 0, 0],
      [-0.26, 0, 0],
      [-0.34, 0, 0],
      [-0.20, 0, 0],
      [-0.10, 0, 0],
    ]),
    quatTrack('RightFoot', pT, [
      [-0.10, 0, 0],
      [-0.26, 0, 0],
      [-0.32, 0, 0],
      [-0.20, 0, 0],
      [-0.10, 0, 0],
    ]),
  ]);

  // 3. Explosive High-Flying 360° Startled Backflip (0.68s, 9 keyframes < 48deg per step!)
  const jT = [0, 0.08, 0.16, 0.25, 0.34, 0.43, 0.52, 0.60, 0.68];
  const jumpBack = new THREE.AnimationClip('jumpBack', 0.68, [
    vecTrack('Hips', jT, [
      [0, 0.72, 0],
      [0, 1.06, 0],
      [0, 1.38, 0],
      [0, 1.60, 0],
      [0, 1.66, 0],
      [0, 1.48, 0],
      [0, 1.14, 0],
      [0, 0.78, 0],
      [0, 0.895, 0],
    ]),
    quatTrack('Hips', jT, [
      [0.16, 0, 0],
      [-0.62, 0, 0],
      [-1.44, 0, 0],
      [-2.28, 0, 0],
      [-3.14, 0, 0],
      [-4.02, 0, 0],
      [-4.90, 0, 0],
      [-5.82, 0, 0],
      [-6.2832, 0, 0],
    ]),
    quatTrack('Spine', jT, [
      [0.14, 0, 0],
      [-0.24, 0, 0],
      [-0.44, 0, 0],
      [-0.48, 0, 0],
      [-0.44, 0, 0],
      [-0.32, 0, 0],
      [-0.18, 0, 0],
      [-0.08, 0, 0],
      [0.0, 0, 0],
    ]),
    quatTrack('Chest', jT, [
      [0.10, 0, 0],
      [-0.18, 0, 0],
      [-0.34, 0, 0],
      [-0.38, 0, 0],
      [-0.34, 0, 0],
      [-0.22, 0, 0],
      [-0.12, 0, 0],
      [-0.04, 0.02, 0],
      [0.03, 0.04, 0],
    ]),
    quatTrack('Head', jT, [
      [-0.08, 0, 0],
      [-0.24, 0, 0],
      [-0.28, 0, 0],
      [-0.22, 0, 0],
      [-0.14, 0, 0],
      [-0.02, -0.04, 0],
      [0.04, -0.10, 0],
      [0.08, -0.15, 0],
      [0.10, -0.18, 0.02],
    ]),
    quatTrack('LeftArm', jT, [
      [0.32, 0, LA_DOWN - 0.16],
      [-1.08, 0, LA_DOWN - 0.85],
      [-0.96, 0, LA_DOWN - 0.72],
      [-0.86, 0, LA_DOWN - 0.62],
      [-0.78, 0, LA_DOWN - 0.56],
      [-0.72, 0, LA_DOWN - 0.50],
      [-0.64, 0, LA_DOWN - 0.42],
      [-0.56, 0, LA_DOWN - 0.35],
      [-0.50, 0, LA_DOWN - 0.30],
    ]),
    quatTrack('LeftForeArm', jT, [
      [0, 0.32, 0],
      [0, 1.38, 0],
      [0, 1.56, 0],
      [0, 1.62, 0],
      [0, 1.52, 0],
      [0, 1.34, 0],
      [0, 1.18, 0],
      [0, 1.10, 0],
      [0, 1.04, 0],
    ]),
    quatTrack('RightArm', jT, [
      [0.32, 0, RA_DOWN + 0.16],
      [-1.02, 0, RA_DOWN + 0.80],
      [-0.88, 0, RA_DOWN + 0.66],
      [-0.76, 0, RA_DOWN + 0.54],
      [-0.66, 0, RA_DOWN + 0.46],
      [-0.50, 0, RA_DOWN + 0.36],
      [-0.34, 0, RA_DOWN + 0.24],
      [-0.18, 0, RA_DOWN + 0.14],
      [-0.10, 0, RA_DOWN + 0.08],
    ]),
    quatTrack('RightForeArm', jT, [
      [0, -0.32, 0],
      [0, -1.34, 0],
      [0, -1.52, 0],
      [0, -1.46, 0],
      [0, -1.24, 0],
      [0, -0.92, 0],
      [0, -0.58, 0],
      [0, -0.34, 0],
      [0, -0.24, 0],
    ]),
    quatTrack('LeftUpLeg', jT, [
      [-0.46, 0, 0],
      [-0.98, 0, 0.03],
      [-1.36, 0, 0.05],
      [-1.48, 0, 0.05],
      [-1.36, 0, 0.05],
      [-0.92, 0, 0.06],
      [-0.58, 0, 0.07],
      [-0.42, 0, 0.08],
      [-0.06, 0, 0.08],
    ]),
    quatTrack('LeftLeg', jT, [
      [0.84, 0, 0],
      [1.38, 0, 0],
      [1.82, 0, 0],
      [1.92, 0, 0],
      [1.80, 0, 0],
      [1.28, 0, 0],
      [0.86, 0, 0],
      [0.72, 0, 0],
      [0.10, 0, 0],
    ]),
    quatTrack('RightUpLeg', jT, [
      [-0.44, 0, 0],
      [-0.94, 0, -0.03],
      [-1.32, 0, -0.05],
      [-1.44, 0, -0.05],
      [-1.32, 0, -0.05],
      [-0.88, 0, -0.06],
      [-0.52, 0, -0.07],
      [-0.36, 0, -0.08],
      [0.04, 0, -0.08],
    ]),
    quatTrack('RightLeg', jT, [
      [0.80, 0, 0],
      [1.34, 0, 0],
      [1.78, 0, 0],
      [1.88, 0, 0],
      [1.74, 0, 0],
      [1.22, 0, 0],
      [0.80, 0, 0],
      [0.66, 0, 0],
      [0.08, 0, 0],
    ]),
    quatTrack('LeftFoot', jT, [
      [-0.26, 0, 0],
      [0.24, 0, 0],
      [0.38, 0, 0],
      [0.42, 0, 0],
      [0.36, 0, 0],
      [0.20, 0, 0],
      [-0.06, 0, 0],
      [-0.22, 0, 0],
      [-0.04, 0, 0],
    ]),
    quatTrack('RightFoot', jT, [
      [-0.26, 0, 0],
      [0.24, 0, 0],
      [0.38, 0, 0],
      [0.42, 0, 0],
      [0.36, 0, 0],
      [0.20, 0, 0],
      [-0.06, 0, 0],
      [-0.22, 0, 0],
      [-0.10, 0, 0],
    ]),
  ]);

  // 4. Amazed Idle (Mirrors the Reference Image Pose: grounded wide stance, left hand gesturing up in wonder, right arm relaxed, gazing down-right at the briefcase!)
  const aT = [0, 0.75, 1.5, 2.25, 3.0];
  const amazedIdle = new THREE.AnimationClip('amazedIdle', 3.0, [
    vecTrack('Hips', aT, [
      [0, 0.895, 0],
      [0, 0.903, 0],
      [0, 0.895, 0],
      [0, 0.903, 0],
      [0, 0.895, 0],
    ]),
    quatTrack('Hips', aT, [
      [0, 0, 0],
      [0, 0.02, 0],
      [0, 0, 0],
      [0, -0.02, 0],
      [0, 0, 0],
    ]),
    quatTrack('Chest', aT, [
      [0.03, 0.04, 0],
      [0.01, 0.07, 0],
      [0.03, 0.04, 0],
      [0.01, 0.01, 0],
      [0.03, 0.04, 0],
    ]),
    quatTrack('Head', aT, [
      [0.10, -0.18, 0.02],
      [0.07, -0.22, 0],
      [0.10, -0.16, -0.02],
      [0.07, -0.20, 0.01],
      [0.10, -0.18, 0.02],
    ]),
    // Left arm raised gently outward/upward in amazed gesture (like the reference character's raised hand!)
    quatTrack('LeftArm', aT, [
      [-0.50, 0, LA_DOWN - 0.30],
      [-0.55, 0, LA_DOWN - 0.34],
      [-0.50, 0, LA_DOWN - 0.30],
      [-0.46, 0, LA_DOWN - 0.27],
      [-0.50, 0, LA_DOWN - 0.30],
    ]),
    quatTrack('LeftForeArm', aT, [
      [0, 1.04, 0],
      [0, 1.12, 0],
      [0, 1.04, 0],
      [0, 0.98, 0],
      [0, 1.04, 0],
    ]),
    // Right arm relaxed at side
    quatTrack('RightArm', aT, [
      [-0.10, 0, RA_DOWN + 0.08],
      [-0.12, 0, RA_DOWN + 0.09],
      [-0.10, 0, RA_DOWN + 0.08],
      [-0.08, 0, RA_DOWN + 0.07],
      [-0.10, 0, RA_DOWN + 0.08],
    ]),
    quatTrack('RightForeArm', aT, [
      [0, -0.24, 0],
      [0, -0.28, 0],
      [0, -0.24, 0],
      [0, -0.22, 0],
      [0, -0.24, 0],
    ]),
    // Grounded slight A-stance matching reference silhouette
    quatTrack('LeftUpLeg', aT, [
      [-0.06, 0, 0.08],
      [-0.06, 0, 0.08],
      [-0.06, 0, 0.08],
      [-0.06, 0, 0.08],
      [-0.06, 0, 0.08],
    ]),
    quatTrack('LeftLeg', aT, [
      [0.10, 0, 0],
      [0.10, 0, 0],
      [0.10, 0, 0],
      [0.10, 0, 0],
      [0.10, 0, 0],
    ]),
    quatTrack('RightUpLeg', aT, [
      [0.04, 0, -0.08],
      [0.04, 0, -0.08],
      [0.04, 0, -0.08],
      [0.04, 0, -0.08],
      [0.04, 0, -0.08],
    ]),
    quatTrack('RightLeg', aT, [
      [0.08, 0, 0],
      [0.08, 0, 0],
      [0.08, 0, 0],
      [0.08, 0, 0],
      [0.08, 0, 0],
    ]),
    quatTrack('LeftFoot', aT, [
      [-0.04, 0, 0],
      [-0.04, 0, 0],
      [-0.04, 0, 0],
      [-0.04, 0, 0],
      [-0.04, 0, 0],
    ]),
    quatTrack('RightFoot', aT, [
      [-0.10, 0, 0],
      [-0.10, 0, 0],
      [-0.10, 0, 0],
      [-0.10, 0, 0],
      [-0.10, 0, 0],
    ]),
  ]);

  return { root, clips: [walk, place, jumpBack, amazedIdle] };
}

function createBriefcaseScene() {
  const root = new THREE.Group();
  root.name = 'BriefcaseRoot';

  const leatherMat = new THREE.MeshStandardMaterial({
    name: 'CognacLeather',
    color: 0x854623,
    roughness: 0.44,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    name: 'LeatherDarkTrim',
    color: 0x5c2e14,
    roughness: 0.52,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    name: 'BrassGold',
    color: 0xf2cb6b,
    roughness: 0.24,
    metalness: 0.90,
  });
  const suedeMat = new THREE.MeshStandardMaterial({
    name: 'InteriorSuede',
    color: 0x160f0c,
    roughness: 0.95,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    name: 'GlowPlateMat',
    color: 0xfff8de,
    emissive: 0xffd76a,
    emissiveIntensity: 0,
    roughness: 0.16,
  });

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'BriefcaseBody';
  root.add(bodyGroup);

  // Small, charmingly proportioned beveled brown leather base (0.40 x 0.072 x 0.28)
  const baseProfile = roundedRectShape(0.38, 0.26, 0.028);
  const baseGeo = new THREE.ExtrudeGeometry(baseProfile, {
    depth: 0.064,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3,
  });
  baseGeo.rotateX(-Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, leatherMat);
  baseMesh.position.set(0, 0.008, 0);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  bodyGroup.add(baseMesh);

  // Interior suede tray & golden-white glow plate (clean vertical clearance above base top y=0.080)
  const suedeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.006, 0.22), suedeMat);
  suedeMesh.position.set(0, 0.084, 0);
  bodyGroup.add(suedeMesh);

  const glowMesh = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.006, 0.18), glowMat);
  glowMesh.name = 'GlowPlate';
  glowMesh.position.set(0, 0.091, 0);
  bodyGroup.add(glowMesh);

  // Stitched leather handle + brass rings on +Z front edge
  const handleGroup = new THREE.Group();
  handleGroup.position.set(0, 0.078, 0.145);
  bodyGroup.add(handleGroup);

  const gripCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.055, 0, 0.005),
    new THREE.Vector3(-0.042, 0, 0.036),
    new THREE.Vector3(0, 0, 0.042),
    new THREE.Vector3(0.042, 0, 0.036),
    new THREE.Vector3(0.055, 0, 0.005),
  ]);
  const gripGeo = new THREE.TubeGeometry(gripCurve, 18, 0.011, 10, false);
  const gripMesh = new THREE.Mesh(gripGeo, trimMat);
  gripMesh.castShadow = true;
  handleGroup.add(gripMesh);

  for (const sx of [-1, 1]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.016), brassMat);
    bracket.position.set(sx * 0.056, 0, 0.003);
    handleGroup.add(bracket);
  }

  // Animated Front Gold Brass Clasp (center lock like the reference image!)
  const claspPivot = new THREE.Group();
  claspPivot.name = 'ClaspLatch';
  claspPivot.position.set(0, 0.078, 0.144);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, 0.012), brassMat);
  claspPivot.add(plate);
  const keySlot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.016), trimMat);
  keySlot.position.set(0, -0.002, 0.004);
  claspPivot.add(keySlot);
  bodyGroup.add(claspPivot);

  // Hinged Beveled Lid along -Z back edge
  const lidPivot = new THREE.Group();
  lidPivot.name = 'LidPivot';
  lidPivot.position.set(0, 0.082, -0.138);
  bodyGroup.add(lidPivot);

  const lidProfile = roundedRectShape(0.38, 0.26, 0.028);
  const lidGeo = new THREE.ExtrudeGeometry(lidProfile, {
    depth: 0.034,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 3,
  });
  lidGeo.rotateX(-Math.PI / 2);
  const lidMesh = new THREE.Mesh(lidGeo, leatherMat);
  lidMesh.position.set(0, 0.015, 0.138);
  lidMesh.castShadow = true;
  lidMesh.receiveShadow = true;
  lidPivot.add(lidMesh);

  // Dark suede inner lining cleanly below lidMesh bottom (0.008) with zero Z-fighting
  const lidLiner = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.005, 0.22), suedeMat);
  lidLiner.position.set(0, 0.0045, 0.138);
  lidPivot.add(lidLiner);

  return root;
}

async function run() {
  const outDir = path.resolve(process.cwd(), 'public', 'models');
  fs.mkdirSync(outDir, { recursive: true });

  const exporter = new GLTFExporter();

  const { root: execRoot, clips } = createExecutiveSceneAndClips();
  const execGlb = await exporter.parseAsync(execRoot, {
    binary: true,
    animations: clips,
  });
  const execPath = path.join(outDir, 'executive.glb');
  fs.writeFileSync(execPath, Buffer.from(execGlb));
  console.log(`Exported ${execPath} (${execGlb.byteLength} bytes, ${clips.length} clips)`);

  const caseRoot = createBriefcaseScene();
  const caseGlb = await exporter.parseAsync(caseRoot, {
    binary: true,
  });
  const casePath = path.join(outDir, 'briefcase.glb');
  fs.writeFileSync(casePath, Buffer.from(caseGlb));
  console.log(`Exported ${casePath} (${caseGlb.byteLength} bytes)`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
