/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type WelcomePhase = 'arrival' | 'greeting' | 'crest' | 'emerging' | 'ready';

interface CinematicWelcomeSceneProps {
  reducedMotion: boolean;
  skipIntro: boolean;
  countryAccentSeed: number;
  onPhaseChange: (phase: WelcomePhase) => void;
  onWebGLFallback?: () => void;
}

const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const u = THREE.MathUtils.clamp(t, 0, 1);
  return 1 - Math.pow(1 - u, 3);
}

function easeInOutCubic(t: number): number {
  const u = THREE.MathUtils.clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

function createAtriumFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070C18';
  ctx.fillRect(0, 0, 512, 512);

  // Diagonal architectural chevron seams
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 2;
  const step = 128;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Subtle gold/sapphire marble veining
  for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(230, 190, 114, 0.04)' : 'rgba(59, 130, 246, 0.04)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let x = (i * 89) % 512;
    let y = (i * 151) % 512;
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += Math.cos(i + s * 1.1) * 60;
      y += Math.sin(i * 0.8 + s) * 50;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createShadowDiscTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSparkleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(230, 190, 114, 0.78)');
  grad.addColorStop(1, 'rgba(37, 99, 235, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface AmbassadorRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  headGroup: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
}

function buildWelcomeAmbassador(): AmbassadorRig {
  const root = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x162238,
    roughness: 0.7,
    metalness: 0.1,
  });
  const lapelMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.42,
    metalness: 0.18,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.6,
    metalness: 0.02,
  });
  const tieMat = new THREE.MeshPhysicalMaterial({
    color: 0x059669,
    roughness: 0.28,
    metalness: 0.18,
    sheen: 0.75,
    sheenColor: new THREE.Color(0x6ee7b7),
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9a787,
    roughness: 0.56,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1a1513,
    roughness: 0.76,
    metalness: 0.06,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x120e0d,
    roughness: 0.24,
    metalness: 0.16,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6be72,
    roughness: 0.18,
    metalness: 0.94,
  });

  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.14, 0.16, 16), suitMat);
  pelvis.scale.set(1.1, 1, 0.82);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.034, 16), leatherMat);
  belt.scale.set(1.11, 1, 0.83);
  belt.position.y = 0.055;
  hips.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.036, 0.02), goldMat);
  buckle.position.set(0, 0.055, 0.121);
  hips.add(buckle);

  const spine = new THREE.Group();
  spine.position.y = 0.07;
  hips.add(spine);

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.136, 0.2, 16), suitMat);
  waist.scale.set(1.12, 1, 0.82);
  waist.position.y = 0.1;
  waist.castShadow = true;
  spine.add(waist);

  const jacketSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.152, 0.172, 0.2, 18, 1, false, -Math.PI * 0.85, Math.PI * 1.7),
    suitMat
  );
  jacketSkirt.scale.set(1.14, 1, 0.85);
  jacketSkirt.rotation.y = Math.PI;
  jacketSkirt.position.y = -0.02;
  jacketSkirt.castShadow = true;
  spine.add(jacketSkirt);

  const chest = new THREE.Group();
  chest.position.y = 0.2;
  spine.add(chest);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.192, 0.152, 0.27, 18), suitMat);
  torso.scale.set(1.16, 1, 0.78);
  torso.position.y = 0.13;
  torso.castShadow = true;
  chest.add(torso);

  const shirtFront = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.038, 0.22, 12), shirtMat);
  shirtFront.scale.set(1, 1, 0.5);
  shirtFront.position.set(0, 0.15, 0.096);
  chest.add(shirtFront);

  const lapelGeo = new THREE.BoxGeometry(0.046, 0.22, 0.024);
  const leftLapel = new THREE.Mesh(lapelGeo, lapelMat);
  leftLapel.position.set(-0.06, 0.15, 0.123);
  leftLapel.rotation.set(-0.08, 0.16, 0.22);
  chest.add(leftLapel);

  const rightLapel = new THREE.Mesh(lapelGeo, lapelMat);
  rightLapel.position.set(0.06, 0.15, 0.123);
  rightLapel.rotation.set(-0.08, -0.16, -0.22);
  chest.add(rightLapel);

  // Gold Freedom lapel pin
  const lapelPin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 12), goldMat);
  lapelPin.rotation.x = Math.PI / 2;
  lapelPin.position.set(-0.072, 0.185, 0.138);
  chest.add(lapelPin);

  // Tie
  const tieShape = new THREE.Shape();
  tieShape.moveTo(0, 0);
  tieShape.lineTo(0.018, -0.03);
  tieShape.lineTo(0.021, -0.18);
  tieShape.lineTo(0, -0.215);
  tieShape.lineTo(-0.021, -0.18);
  tieShape.lineTo(-0.018, -0.03);
  tieShape.closePath();

  const tieGeo = new THREE.ExtrudeGeometry(tieShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  const tie = new THREE.Mesh(tieGeo, tieMat);
  tie.position.set(0, 0.24, 0.126);
  chest.add(tie);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.063, 0.09, 14), skinMat);
  neck.position.y = 0.295;
  chest.add(neck);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.076, 0.044, 14), shirtMat);
  collar.position.y = 0.275;
  chest.add(collar);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.34;
  chest.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 18), skinMat);
  cranium.scale.set(0.92, 1.12, 0.98);
  cranium.position.y = 0.105;
  cranium.castShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.072, 0.108), skinMat);
  jaw.position.set(0, 0.052, 0.022);
  jaw.rotation.x = 0.1;
  headGroup.add(jaw);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.04, 8), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.095, 0.112);
  headGroup.add(nose);

  const earGeo = new THREE.SphereGeometry(0.021, 10, 10);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.scale.set(0.45, 1.1, 0.7);
  leftEar.position.set(-0.101, 0.098, 0);
  headGroup.add(leftEar);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.scale.set(0.45, 1.1, 0.7);
  rightEar.position.set(0.101, 0.098, 0);
  headGroup.add(rightEar);

  const eyeGeo = new THREE.SphereGeometry(0.0125, 10, 10);
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });

  const leftEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  leftEye.position.set(-0.035, 0.118, 0.095);
  leftEye.scale.set(1, 0.85, 0.65);
  headGroup.add(leftEye);
  const lp = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 8, 8), pupilMat);
  lp.position.z = 0.008;
  leftEye.add(lp);

  const rightEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  rightEye.position.set(0.035, 0.118, 0.095);
  rightEye.scale.set(1, 0.85, 0.65);
  headGroup.add(rightEye);
  const rp = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 8, 8), pupilMat);
  rp.position.z = 0.008;
  rightEye.add(rp);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairCap.scale.set(0.95, 1.08, 1.02);
  hairCap.position.set(0, 0.118, -0.008);
  hairCap.rotation.x = -0.18;
  headGroup.add(hairCap);

  const hairFront = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.044, 0.088), hairMat);
  hairFront.position.set(-0.006, 0.194, 0.044);
  hairFront.rotation.set(0.16, -0.05, 0.05);
  headGroup.add(hairFront);

  function createArm(side: -1 | 1) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.235, 0.225, 0);
    chest.add(shoulder);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), suitMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.046, 0.28, 12), suitMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), suitMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.25, 12), suitMat);
    forearm.position.y = -0.125;
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.035, 0.024, 12), shirtMat);
    cuff.position.y = -0.255;
    elbow.add(cuff);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.07, 0.06), skinMat);
    palm.position.y = -0.295;
    palm.castShadow = true;
    elbow.add(palm);

    return { shoulder, elbow };
  }

  const leftArm = createArm(-1);
  const rightArm = createArm(1);

  function createLeg(side: -1 | 1) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.092, -0.05, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.058, 0.42, 14), suitMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 12), suitMat);
    knee.add(kneeCap);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.043, 0.4, 14), suitMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.y = -0.4;
    knee.add(ankle);

    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.048, 0.098), leatherMat);
    heel.position.set(0, -0.026, -0.015);
    heel.castShadow = true;
    ankle.add(heel);

    const forefoot = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.042, 0.155), leatherMat);
    forefoot.position.set(0, -0.029, 0.088);
    forefoot.castShadow = true;
    ankle.add(forefoot);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.043, 12, 10), leatherMat);
    toeCap.scale.set(1, 0.48, 1.32);
    toeCap.position.set(0, -0.029, 0.165);
    toeCap.castShadow = true;
    ankle.add(toeCap);

    return { hip, knee };
  }

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);

  return {
    root,
    hips,
    spine,
    chest,
    headGroup,
    leftEye,
    rightEye,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
  };
}

interface CrestSculpture {
  root: THREE.Group;
  monogramGroup: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  orbitNodes: THREE.Group;
  pedestalGlowMat: THREE.MeshStandardMaterial;
  coreLight: THREE.PointLight;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  particles: THREE.Points;
  particlePos: Float32Array;
  particleVel: Float32Array;
}

function buildFreedomCrest(sparkleTex: THREE.CanvasTexture): CrestSculpture {
  const root = new THREE.Group();

  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x0b1222,
    roughness: 0.3,
    metalness: 0.55,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6be72,
    roughness: 0.18,
    metalness: 0.95,
    anisotropy: 0.75,
  });
  const cobaltGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 1.0,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.45,
  });
  const pedestalGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x3b82f6,
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.5,
  });

  // Grounded Pedestal Plinth (base sits flush on y = 0)
  const baseTier = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.12, 32), pedestalMat);
  baseTier.position.y = 0.06;
  baseTier.receiveShadow = true;
  baseTier.castShadow = true;
  root.add(baseTier);

  const upperTier = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, 0.16, 32), pedestalMat);
  upperTier.position.y = 0.2;
  upperTier.castShadow = true;
  upperTier.receiveShadow = true;
  root.add(upperTier);

  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.014, 12, 48), goldMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 0.28;
  root.add(trimRing);

  const glowDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.02, 32), pedestalGlowMat);
  glowDisc.position.y = 0.285;
  root.add(glowDisc);

  // Floating Crest & Monogram Group
  const monogramGroup = new THREE.Group();
  monogramGroup.position.y = 1.05;
  root.add(monogramGroup);

  // Beveled "F" Monogram extruded shape
  const fShape = new THREE.Shape();
  fShape.moveTo(-0.17, -0.27);
  fShape.lineTo(-0.17, 0.27);
  fShape.lineTo(0.2, 0.27);
  fShape.lineTo(0.2, 0.16);
  fShape.lineTo(-0.05, 0.16);
  fShape.lineTo(-0.05, 0.04);
  fShape.lineTo(0.14, 0.04);
  fShape.lineTo(0.14, -0.06);
  fShape.lineTo(-0.05, -0.06);
  fShape.lineTo(-0.05, -0.27);
  fShape.closePath();

  const fGeo = new THREE.ExtrudeGeometry(fShape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 3,
  });
  fGeo.center();
  const fMesh = new THREE.Mesh(fGeo, goldMat);
  fMesh.castShadow = true;
  monogramGroup.add(fMesh);

  // Sapphire center shield backing
  const shieldMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 1), cobaltGlassMat);
  shieldMesh.scale.set(1.05, 1.28, 0.16);
  shieldMesh.position.z = -0.05;
  monogramGroup.add(shieldMesh);

  // Dual Gyroscope Orbital Rings
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.022, 16, 64), goldMat);
  outerRing.castShadow = true;
  monogramGroup.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.016, 14, 56), pedestalGlowMat);
  monogramGroup.add(innerRing);

  // 4 Orbiting Currency Facet Satellites (representing USD, PHP, EUR, GBP network)
  const orbitNodes = new THREE.Group();
  monogramGroup.add(orbitNodes);
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), i % 2 === 0 ? goldMat : cobaltGlassMat);
    node.position.set(Math.cos(angle) * 0.78, Math.sin(angle) * 0.16, Math.sin(angle) * 0.78);
    orbitNodes.add(node);
  }

  // Upward Atrium Light Beam
  const beamGeo = new THREE.CylinderGeometry(0.85, 0.35, 3.2, 28, 1, true);
  beamGeo.translate(0, 1.6, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x60a5fa,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.y = 0.29;
  root.add(beamMesh);

  const coreLight = new THREE.PointLight(0x60a5fa, 0, 8, 1.5);
  coreLight.position.set(0, 1.15, 0.4);
  root.add(coreLight);

  // Floating Golden/Cobalt Atrium Dust Particles
  const count = 80;
  const particlePos = new Float32Array(count * 3);
  const particleVel = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const rad = 0.35 + Math.random() * 1.4;
    const th = Math.random() * Math.PI * 2;
    particlePos[i * 3] = Math.cos(th) * rad;
    particlePos[i * 3 + 1] = 0.25 + Math.random() * 2.4;
    particlePos[i * 3 + 2] = Math.sin(th) * rad;
    particleVel[i] = 0.18 + Math.random() * 0.38;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
  const pMat = new THREE.PointsMaterial({
    map: sparkleTex,
    color: 0xfde68a,
    size: 0.07,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  root.add(particles);

  return {
    root,
    monogramGroup,
    outerRing,
    innerRing,
    orbitNodes,
    pedestalGlowMat,
    coreLight,
    beamMesh,
    beamMat,
    particles,
    particlePos,
    particleVel,
  };
}

export const CinematicWelcomeScene: React.FC<CinematicWelcomeSceneProps> = ({
  reducedMotion,
  skipIntro,
  countryAccentSeed,
  onPhaseChange,
  onWebGLFallback,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const phaseCallbackRef = useRef(onPhaseChange);
  const fallbackCallbackRef = useRef(onWebGLFallback);
  const skipRequestedRef = useRef(skipIntro || reducedMotion);
  const reducedMotionRef = useRef(reducedMotion);
  const countryPulseRef = useRef(0);

  useEffect(() => {
    phaseCallbackRef.current = onPhaseChange;
  }, [onPhaseChange]);

  useEffect(() => {
    fallbackCallbackRef.current = onWebGLFallback;
  }, [onWebGLFallback]);

  useEffect(() => {
    skipRequestedRef.current = skipIntro || reducedMotion;
    reducedMotionRef.current = reducedMotion;
  }, [skipIntro, reducedMotion]);

  useEffect(() => {
    if (countryAccentSeed > 0) {
      countryPulseRef.current = 1.0;
    }
  }, [countryAccentSeed]);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    let isSoftwareGl = false;
    try {
      const probe =
        document.createElement('canvas').getContext('webgl2') ||
        document.createElement('canvas').getContext('webgl');
      if (!probe) {
        fallbackCallbackRef.current?.();
        phaseCallbackRef.current('ready');
        return;
      }
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param) || '');
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      fallbackCallbackRef.current?.();
      phaseCallbackRef.current('ready');
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      fallbackCallbackRef.current?.();
      phaseCallbackRef.current('ready');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a13);
    scene.fog = new THREE.FogExp2(0x060a13, 0.055);

    const aspect = (mount.clientWidth || window.innerWidth) / Math.max(mount.clientHeight || window.innerHeight, 1);
    const camera = new THREE.PerspectiveCamera(aspect < 0.8 ? 50 : 42, aspect, 0.1, 65);
    camera.position.set(0, 1.5, aspect < 0.8 ? 7.6 : 6.2);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Warm/cool studio lighting
    const hemiLight = new THREE.HemisphereLight(0xbfdbfe, 0x090d16, 0.78);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe8cc, 2.3);
    keyLight.position.set(4.2, 6.5, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 22;
    const sd = 5.5;
    keyLight.shadow.camera.left = -sd;
    keyLight.shadow.camera.right = sd;
    keyLight.shadow.camera.top = sd;
    keyLight.shadow.camera.bottom = -sd;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x10b981, 1.25);
    rimLight.position.set(-4.5, 3.6, -4.0);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const floorTex = createAtriumFloorTexture(maxAniso);
    const shadowTex = createShadowDiscTexture();
    const sparkleTex = createSparkleTexture();

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.25,
        metalness: 0.35,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Illuminated Atrium Pathway Strips leading to pedestal
    const pathStripMats: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < 6; i++) {
      const stripMat = new THREE.MeshStandardMaterial({
        color: 0xe6be72,
        emissive: 0xe6be72,
        emissiveIntensity: 0,
        roughness: 0.25,
        metalness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      pathStripMats.push(stripMat);

      const zPos = 4.2 - i * 0.72;
      const leftStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.42), stripMat);
      leftStrip.position.set(-0.92, 0.005, zPos);
      scene.add(leftStrip);

      const rightStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.42), stripMat);
      rightStrip.position.set(0.92, 0.005, zPos);
      scene.add(rightStrip);
    }

    // Background Atrium Arches / Pillars
    const colMat = new THREE.MeshStandardMaterial({ color: 0x0b1222, roughness: 0.42, metalness: 0.48 });
    const colTrimMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x2563eb,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.85,
    });
    [-4.2, -2.1, 2.1, 4.2].forEach((px, idx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.2, 0.48), colMat);
      col.position.set(px, 3.6, -3.6 - (idx % 2) * 0.65);
      scene.add(col);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.025, 5.8, 0.04), colTrimMat);
      trim.position.set(px, 2.9, col.position.z + 0.25);
      scene.add(trim);
    });

    const crest = buildFreedomCrest(sparkleTex);
    crest.root.position.set(0, 0, -0.35);
    scene.add(crest.root);

    const host = buildWelcomeAmbassador();
    scene.add(host.root);

    const hostShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.84),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.48, depthWrite: false })
    );
    hostShadow.rotation.x = -Math.PI / 2;
    hostShadow.position.y = 0.005;
    scene.add(hostShadow);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const onPointerMove = (e: PointerEvent) => {
      pointer.targetX = ((e.clientX / window.innerWidth) * 2 - 1) * 0.16;
      pointer.targetY = ((e.clientY / window.innerHeight) * 2 - 1) * 0.09;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      const newAspect = w / Math.max(h, 1);
      camera.aspect = newAspect;
      camera.fov = newAspect < 0.8 ? 50 : 42;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      phaseCallbackRef.current('ready');
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const clock = new THREE.Clock();
    let animTime = skipRequestedRef.current ? 5.6 : 0;
    let currentPhase: WelcomePhase = skipRequestedRef.current ? 'ready' : 'arrival';
    phaseCallbackRef.current(currentPhase);

    let frameId = 0;
    let disposed = false;

    const setPhase = (next: WelcomePhase) => {
      if (currentPhase !== next) {
        currentPhase = next;
        phaseCallbackRef.current(next);
      }
    };

    const updateTimeline = (t: number, dt: number) => {
      const mobileAspect = camera.aspect < 0.8;

      // Decay country toggle shimmer pulse
      if (countryPulseRef.current > 0) {
        countryPulseRef.current = Math.max(0, countryPulseRef.current - dt * 1.8);
      }
      const countryPulse = countryPulseRef.current;

      // Progressive floor pathway ignition
      pathStripMats.forEach((mat, idx) => {
        const trigger = idx * 0.16;
        const lit = smoothstep(trigger, trigger + 0.45, t);
        mat.emissiveIntensity = lit * (0.75 + countryPulse * 1.1);
      });

      const hostFinalX = mobileAspect ? 0.92 : 1.28;
      const hostStartX = mobileAspect ? 2.4 : 3.2;

      // --- PHASE 1: Grand Atrium Arrival (0.0s -> 1.35s) ---
      if (t < 1.35) {
        setPhase('arrival');
        const p = easeOutCubic(t / 1.35);

        // Host walks calmly from right wing toward pedestal
        const walkX = THREE.MathUtils.lerp(hostStartX, hostFinalX, p);
        const stride = t * 5.6;
        const fade = 1 - smoothstep(1.0, 1.35, t);
        host.root.position.set(walkX, 0, 0.18);
        host.root.rotation.y = THREE.MathUtils.lerp(-Math.PI / 2, -0.45, p);

        host.hips.position.y = 0.92 + Math.abs(Math.sin(stride)) * 0.025 * fade;
        host.spine.rotation.set(0.03 * fade, -Math.sin(stride) * 0.07 * fade, 0);
        host.headGroup.rotation.set(0, 0.2 * p, 0);

        const swingL = Math.sin(stride) * 0.48 * fade;
        const swingR = -Math.sin(stride) * 0.48 * fade;
        host.leftHip.rotation.x = swingL;
        host.rightHip.rotation.x = swingR;
        host.leftKnee.rotation.x = Math.max(0, -Math.cos(stride)) * 0.55 * fade;
        host.rightKnee.rotation.x = Math.max(0, Math.cos(stride)) * 0.55 * fade;
        host.leftShoulder.rotation.set(swingR * 0.5, 0, -0.08);
        host.leftElbow.rotation.x = -0.2;
        host.rightShoulder.rotation.set(swingL * 0.5, 0, 0.08);
        host.rightElbow.rotation.x = -0.2;

        // Crest resting low & dormant prior to welcome sweep
        crest.monogramGroup.position.y = 0.72;
        crest.monogramGroup.scale.setScalar(0.75);
        crest.monogramGroup.rotation.y = -0.6 + p * 0.3;
        crest.pedestalGlowMat.emissiveIntensity = p * 0.8;
        crest.coreLight.intensity = p * 1.6;
        crest.beamMat.opacity = 0;

        _camPos.set(0, THREE.MathUtils.lerp(1.75, 1.38, p), THREE.MathUtils.lerp(mobileAspect ? 7.6 : 6.4, mobileAspect ? 5.9 : 4.65, p));
        _camLook.set(0, 0.98, -0.25);
      }

      // --- PHASE 2: Executive Welcome Gesture & Bow (1.35s -> 2.55s) ---
      else if (t < 2.55) {
        setPhase('greeting');
        const p = (t - 1.35) / 1.2;
        const inviteSweep = easeOutCubic(smoothstep(0.18, 0.85, p));
        const bowCurve = Math.sin(smoothstep(0.0, 0.65, p) * Math.PI);

        host.root.position.set(hostFinalX, 0, 0.18);
        host.root.rotation.y = -0.45;
        host.hips.position.y = 0.92;
        host.leftHip.rotation.x = -0.04;
        host.rightHip.rotation.x = 0.04;
        host.leftKnee.rotation.x = 0.06;
        host.rightKnee.rotation.x = 0.04;

        // Warm nod & refined posture
        host.spine.rotation.set(bowCurve * 0.14, 0, 0);
        host.headGroup.rotation.set(bowCurve * 0.22, 0.15, 0);

        // Right hand gently over chest, Left arm sweeps openly toward Freedom Crest!
        host.rightShoulder.rotation.set(-0.72 * Math.sin(Math.min(p * 1.4, 1) * Math.PI * 0.5), 0, -0.35);
        host.rightElbow.rotation.x = -1.35 * Math.sin(Math.min(p * 1.4, 1) * Math.PI * 0.5);

        host.leftShoulder.rotation.set(-0.78 * inviteSweep, -0.35 * inviteSweep, -0.55 * inviteSweep);
        host.leftElbow.rotation.x = -0.32;

        // Crest begins igniting & rising as ambassador gestures toward it
        crest.monogramGroup.position.y = THREE.MathUtils.lerp(0.72, 1.18, inviteSweep);
        crest.monogramGroup.scale.setScalar(THREE.MathUtils.lerp(0.75, 1.0, inviteSweep));
        crest.monogramGroup.rotation.y = THREE.MathUtils.lerp(-0.3, 0.15, inviteSweep);
        crest.outerRing.rotation.x = inviteSweep * 0.55;
        crest.innerRing.rotation.y = inviteSweep * 0.9;
        crest.pedestalGlowMat.emissiveIntensity = 0.8 + inviteSweep * 2.4;
        crest.coreLight.intensity = 1.6 + inviteSweep * 4.5;
        crest.beamMat.opacity = inviteSweep * 0.2;
        (crest.particles.material as THREE.PointsMaterial).opacity = inviteSweep * 0.7;

        _camPos.set(0, 1.38, mobileAspect ? 5.9 : 4.65);
        _camLook.set(0.12 * (1 - inviteSweep), 1.05, -0.3);
      }

      // --- PHASE 3: Crest Awakening & "Welcome to Freedom Company" Title (2.55s -> 3.9s) ---
      else if (t < 3.9) {
        setPhase('crest');
        const p = (t - 2.55) / 1.35;
        const riseP = easeOutCubic(p);

        host.root.position.set(THREE.MathUtils.lerp(hostFinalX, hostFinalX + 0.25, riseP), 0, 0.18);
        host.root.rotation.y = -0.45;
        host.hips.position.y = 0.92 + Math.sin(t * 2) * 0.005;
        host.spine.rotation.set(0, 0, 0);
        host.headGroup.rotation.set(0.04, 0.12, 0);
        host.rightShoulder.rotation.set(-0.25 * (1 - riseP), 0, 0.12);
        host.rightElbow.rotation.x = -0.35;
        host.leftShoulder.rotation.set(-0.78 + riseP * 0.45, -0.35 * (1 - riseP), -0.55 + riseP * 0.35);
        host.leftElbow.rotation.x = -0.28;

        crest.monogramGroup.position.y = THREE.MathUtils.lerp(1.18, 1.48, riseP);
        crest.monogramGroup.scale.setScalar(1.0 + Math.sin(p * Math.PI) * 0.08);
        crest.monogramGroup.rotation.y = 0.15 + riseP * Math.PI * 2;
        crest.outerRing.rotation.x = 0.55 + t * 0.7;
        crest.outerRing.rotation.z = t * 0.4;
        crest.innerRing.rotation.y = t * 1.1;
        crest.orbitNodes.rotation.y = t * 0.85;

        crest.pedestalGlowMat.emissiveIntensity = 3.2 + Math.sin(p * Math.PI) * 1.8;
        crest.coreLight.intensity = 6.2 + Math.sin(p * Math.PI) * 2.5;
        crest.beamMat.opacity = 0.26;
        (crest.particles.material as THREE.PointsMaterial).opacity = 0.85;

        _camPos.set(0, THREE.MathUtils.lerp(1.38, 1.52, riseP), THREE.MathUtils.lerp(mobileAspect ? 5.9 : 4.65, mobileAspect ? 6.5 : 5.1, riseP));
        _camLook.set(0, 1.2, -0.35);
      }

      // --- PHASE 4 & 5: Form Emergence & Settled Atrium Stage (3.9s+) ---
      else {
        if (t < 4.9) {
          setPhase('emerging');
        } else {
          setPhase('ready');
        }

        const settleP = reducedMotionRef.current ? 1 : easeOutCubic(smoothstep(3.9, 4.9, t));

        host.root.position.set(hostFinalX + 0.25, 0, 0.18);
        host.root.rotation.y = -0.45;
        host.hips.position.y = 0.92 + Math.sin(t * 1.8) * 0.005;
        host.spine.rotation.set(0, 0, 0);
        host.headGroup.rotation.set(0.03 + Math.sin(t * 1.1) * 0.02, 0.12, 0);
        host.rightShoulder.rotation.set(-0.08, 0, 0.12);
        host.rightElbow.rotation.x = -0.25;
        host.leftShoulder.rotation.set(-0.15, 0, -0.15);
        host.leftElbow.rotation.x = -0.3;
        host.leftHip.rotation.x = -0.04;
        host.rightHip.rotation.x = 0.04;
        host.leftKnee.rotation.x = 0.06;
        host.rightKnee.rotation.x = 0.04;

        // Blink
        const blink = t % 4.1 > 3.95 ? 0.12 : 0.85;
        host.leftEye.scale.y = blink;
        host.rightEye.scale.y = blink;

        // Raise crest elegantly into upper vista above/behind the registration card
        const targetY = THREE.MathUtils.lerp(1.48, mobileAspect ? 2.15 : 1.95, settleP);
        crest.monogramGroup.position.y = targetY + (reducedMotionRef.current ? 0 : Math.sin(t * 1.6) * 0.045);
        crest.monogramGroup.scale.setScalar(1 + countryPulse * 0.08);
        crest.monogramGroup.rotation.y = reducedMotionRef.current ? 0.2 : t * 0.42;
        crest.outerRing.rotation.x = 0.55 + (reducedMotionRef.current ? 0 : t * 0.55);
        crest.outerRing.rotation.z = reducedMotionRef.current ? 0.2 : t * 0.3;
        crest.innerRing.rotation.y = reducedMotionRef.current ? 0.4 : t * 0.85;
        crest.orbitNodes.rotation.y = reducedMotionRef.current ? 0 : t * 0.65;

        const glowPulse = (reducedMotionRef.current ? 1 : 0.9 + Math.sin(t * 2) * 0.1) + countryPulse * 1.2;
        crest.pedestalGlowMat.emissiveIntensity = 2.8 * glowPulse;
        crest.coreLight.intensity = 5.6 * glowPulse;
        crest.beamMat.opacity = 0.18 * glowPulse;
        (crest.particles.material as THREE.PointsMaterial).opacity = reducedMotionRef.current ? 0 : 0.72;

        _camPos.set(0, THREE.MathUtils.lerp(1.52, 1.65, settleP), mobileAspect ? 6.6 : 5.25);
        _camLook.set(0, THREE.MathUtils.lerp(1.2, 1.32, settleP), -0.35);
      }

      // Floating particle motion
      if (!reducedMotionRef.current) {
        const pos = crest.particlePos;
        const vel = crest.particleVel;
        for (let i = 0; i < vel.length; i++) {
          pos[i * 3 + 1] += vel[i] * dt;
          if (pos[i * 3 + 1] > 2.85) {
            pos[i * 3 + 1] = 0.25;
          }
        }
        crest.particles.geometry.attributes.position.needsUpdate = true;
      }

      // Smooth pointer parallax & camera damping
      const pScale = reducedMotionRef.current ? 0 : 1;
      pointer.x = THREE.MathUtils.damp(pointer.x, pointer.targetX * pScale, 4.5, dt);
      pointer.y = THREE.MathUtils.damp(pointer.y, pointer.targetY * pScale, 4.5, dt);

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPos.x + pointer.x, 5.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPos.y - pointer.y * 0.5, 5.2, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPos.z, 5.2, dt);
      camera.lookAt(_camLook);

      hostShadow.position.set(host.root.position.x, 0.005, host.root.position.z);
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);

      if (skipRequestedRef.current && animTime < 5.2) {
        animTime = 5.2;
      } else {
        animTime += dt;
      }

      if (!contextLost) {
        updateTimeline(animTime, dt);
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    updateTimeline(animTime, 0.016);
    camera.position.copy(_camPos);
    camera.lookAt(_camLook);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
      floorTex.dispose();
      shadowTex.dispose();
      sparkleTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={containerRef} className="fixed inset-0 w-full h-full pointer-events-none select-none z-0" aria-hidden="true" />;
};
