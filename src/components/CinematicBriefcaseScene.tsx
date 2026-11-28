/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type AnimationPhase = 'walking' | 'dropping' | 'startled' | 'opening' | 'emerging' | 'ready';

interface CinematicBriefcaseSceneProps {
  reducedMotion: boolean;
  skipIntro: boolean;
  onPhaseChange: (phase: AnimationPhase) => void;
  onWebGLFallback?: () => void;
}

// Reusable scratch vectors (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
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

function createMarbleFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090F1D';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural stone tiles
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

  // Soft mineral veining
  for (let i = 0; i < 28; i++) {
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(59, 130, 246, 0.045)' : 'rgba(226, 232, 240, 0.03)';
    ctx.lineWidth = 1 + (i % 2);
    ctx.beginPath();
    let x = (i * 73) % 512;
    let y = (i * 137) % 512;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += Math.sin(i + s * 1.4) * 55;
      y += Math.cos(i * 0.7 + s) * 45;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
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
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.68)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(147, 197, 253, 0.8)');
  grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface CharacterRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  headGroup: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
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

function buildExecutiveCharacter(): CharacterRig {
  const root = new THREE.Group();

  // Materials with calibrated roughness/metalness contrast (>= 0.25 variation)
  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x151e30,
    roughness: 0.72,
    metalness: 0.08,
  });
  const lapelMat = new THREE.MeshStandardMaterial({
    color: 0x0e1624,
    roughness: 0.45,
    metalness: 0.14,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.62,
    metalness: 0.02,
  });
  const tieMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d4ed8,
    roughness: 0.28,
    metalness: 0.18,
    sheen: 0.7,
    sheenColor: new THREE.Color(0x60a5fa),
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9a787,
    roughness: 0.56,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1b1614,
    roughness: 0.78,
    metalness: 0.06,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x120e0d,
    roughness: 0.24,
    metalness: 0.16,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe2b96f,
    roughness: 0.18,
    metalness: 0.94,
  });

  // Hips (pelvis pivot at y = 0.92m above ground)
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.142, 0.16, 16), suitMat);
  pelvisMesh.scale.set(1.12, 1, 0.82);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Belt & gold buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.036, 16), leatherMat);
  belt.scale.set(1.13, 1, 0.83);
  belt.position.y = 0.055;
  hips.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.038, 0.02), goldMat);
  buckle.position.set(0, 0.055, 0.123);
  hips.add(buckle);

  // Lower spine
  const spine = new THREE.Group();
  spine.position.y = 0.07;
  hips.add(spine);

  const waistMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.138, 0.2, 16), suitMat);
  waistMesh.scale.set(1.14, 1, 0.82);
  waistMesh.position.y = 0.1;
  waistMesh.castShadow = true;
  spine.add(waistMesh);

  // Jacket lower skirt
  const jacketSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.175, 0.2, 18, 1, false, -Math.PI * 0.85, Math.PI * 1.7), suitMat);
  jacketSkirt.scale.set(1.15, 1, 0.85);
  jacketSkirt.rotation.y = Math.PI;
  jacketSkirt.position.y = -0.02;
  jacketSkirt.castShadow = true;
  spine.add(jacketSkirt);

  // Upper chest
  const chest = new THREE.Group();
  chest.position.y = 0.2;
  spine.add(chest);

  const torsoMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.155, 0.27, 18), suitMat);
  torsoMesh.scale.set(1.18, 1, 0.78);
  torsoMesh.position.y = 0.13;
  torsoMesh.castShadow = true;
  chest.add(torsoMesh);

  // Crisp shirt front V-opening
  const shirtFront = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.04, 0.22, 12), shirtMat);
  shirtFront.scale.set(1.0, 1, 0.5);
  shirtFront.position.set(0, 0.15, 0.098);
  chest.add(shirtFront);

  // Suit lapels
  const lapelGeo = new THREE.BoxGeometry(0.048, 0.22, 0.025);
  const leftLapel = new THREE.Mesh(lapelGeo, lapelMat);
  leftLapel.position.set(-0.062, 0.15, 0.125);
  leftLapel.rotation.set(-0.08, 0.16, 0.22);
  chest.add(leftLapel);

  const rightLapel = new THREE.Mesh(lapelGeo, lapelMat);
  rightLapel.position.set(0.062, 0.15, 0.125);
  rightLapel.rotation.set(-0.08, -0.16, -0.22);
  chest.add(rightLapel);

  // Silk tie + tie bar + pocket square
  const tieShape = new THREE.Shape();
  tieShape.moveTo(0, 0);
  tieShape.lineTo(0.019, -0.03);
  tieShape.lineTo(0.022, -0.185);
  tieShape.lineTo(0, -0.22);
  tieShape.lineTo(-0.022, -0.185);
  tieShape.lineTo(-0.019, -0.03);
  tieShape.closePath();

  const tieGeo = new THREE.ExtrudeGeometry(tieShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  const tieMesh = new THREE.Mesh(tieGeo, tieMat);
  tieMesh.position.set(0, 0.24, 0.128);
  chest.add(tieMesh);

  const tieBar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.007, 0.014), goldMat);
  tieBar.position.set(0.004, 0.13, 0.134);
  chest.add(tieBar);

  const pocketSquare = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.024, 0.01), shirtMat);
  pocketSquare.position.set(0.1, 0.175, 0.13);
  pocketSquare.rotation.z = -0.15;
  chest.add(pocketSquare);

  // Neck & Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.09, 14), skinMat);
  neck.position.y = 0.295;
  chest.add(neck);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.045, 14), shirtMat);
  collar.position.y = 0.275;
  chest.add(collar);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.34;
  chest.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 18), skinMat);
  cranium.scale.set(0.92, 1.12, 0.98);
  cranium.position.y = 0.105;
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Subtle jaw contour
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.11), skinMat);
  jaw.position.set(0, 0.052, 0.022);
  jaw.rotation.x = 0.1;
  headGroup.add(jaw);

  // Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.042, 8), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.095, 0.114);
  headGroup.add(nose);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.022, 10, 10);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.scale.set(0.45, 1.1, 0.7);
  leftEar.position.set(-0.103, 0.098, 0);
  headGroup.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.scale.set(0.45, 1.1, 0.7);
  rightEar.position.set(0.103, 0.098, 0);
  headGroup.add(rightEar);

  // Eyes & Expressive Eyebrows
  const eyeGeo = new THREE.SphereGeometry(0.013, 10, 10);
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });

  const leftEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  leftEye.position.set(-0.036, 0.118, 0.096);
  leftEye.scale.set(1, 0.85, 0.65);
  headGroup.add(leftEye);
  const leftPupil = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), pupilMat);
  leftPupil.position.z = 0.008;
  leftEye.add(leftPupil);

  const rightEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  rightEye.position.set(0.036, 0.118, 0.096);
  rightEye.scale.set(1, 0.85, 0.65);
  headGroup.add(rightEye);
  const rightPupil = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), pupilMat);
  rightPupil.position.z = 0.008;
  rightEye.add(rightPupil);

  const browGeo = new THREE.BoxGeometry(0.032, 0.008, 0.012);
  const leftEyebrow = new THREE.Mesh(browGeo, hairMat);
  leftEyebrow.position.set(-0.036, 0.142, 0.098);
  headGroup.add(leftEyebrow);

  const rightEyebrow = new THREE.Mesh(browGeo, hairMat);
  rightEyebrow.position.set(0.036, 0.142, 0.098);
  headGroup.add(rightEyebrow);

  // Styled Hair
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.117, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairCap.scale.set(0.95, 1.08, 1.02);
  hairCap.position.set(0, 0.118, -0.008);
  hairCap.rotation.x = -0.18;
  headGroup.add(hairCap);

  const hairFrontWave = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.048, 0.09), hairMat);
  hairFrontWave.position.set(0.008, 0.195, 0.045);
  hairFrontWave.rotation.set(0.18, 0.05, -0.06);
  headGroup.add(hairFrontWave);

  // Arms builder
  function createArm(side: -1 | 1) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.24, 0.225, 0);
    chest.add(shoulder);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 12), suitMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.28, 12), suitMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), suitMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.037, 0.25, 12), suitMat);
    forearm.position.y = -0.125;
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.036, 0.025, 12), shirtMat);
    cuff.position.y = -0.255;
    elbow.add(cuff);

    const handGroup = new THREE.Group();
    handGroup.position.y = -0.295;
    elbow.add(handGroup);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.072, 0.064), skinMat);
    palm.castShadow = true;
    handGroup.add(palm);

    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.042, 0.056), skinMat);
    fingers.position.set(-side * 0.01, -0.045, 0.005);
    handGroup.add(fingers);

    return { shoulder, elbow, handGroup };
  }

  const leftArm = createArm(-1);
  const rightArm = createArm(1);

  // Legs builder
  function createLeg(side: -1 | 1) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, -0.05, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.06, 0.42, 14), suitMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 12), suitMat);
    knee.add(kneeCap);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.044, 0.4, 14), suitMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.y = -0.4;
    knee.add(ankle);

    // Sculpted dress Oxford shoe (touches y = -0.05 relative to ankle -> total leg = 0.05+0.42+0.40+0.05 = 0.92m!)
    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.048, 0.1), leatherMat);
    heel.position.set(0, -0.026, -0.015);
    heel.castShadow = true;
    ankle.add(heel);

    const forefoot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.042, 0.16), leatherMat);
    forefoot.position.set(0, -0.029, 0.09);
    forefoot.castShadow = true;
    ankle.add(forefoot);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), leatherMat);
    toeCap.scale.set(1.0, 0.48, 1.35);
    toeCap.position.set(0, -0.029, 0.168);
    toeCap.castShadow = true;
    ankle.add(toeCap);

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
    leftEye,
    rightEye,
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

interface BriefcaseRig {
  root: THREE.Group;
  body: THREE.Group;
  lidPivot: THREE.Group;
  leftLatch: THREE.Mesh;
  rightLatch: THREE.Mesh;
  coreGlowMat: THREE.MeshStandardMaterial;
  seamGlowMat: THREE.MeshStandardMaterial;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  particles: THREE.Points;
  particlePositions: Float32Array;
  particleSpeeds: Float32Array;
}

function buildLuxuryBriefcase(particleTex: THREE.CanvasTexture): BriefcaseRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.34,
    metalness: 0.68,
  });
  const carbonTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.55,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe6be72,
    roughness: 0.2,
    metalness: 0.94,
  });
  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0x060b18,
    roughness: 0.94,
    metalness: 0.04,
  });
  const handleLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x141010,
    roughness: 0.48,
    metalness: 0.1,
  });

  const w = 0.56;
  const d = 0.38;
  const hLower = 0.11;
  const hUpper = 0.065;

  // Lower case shell
  const lowerBase = new THREE.Mesh(new THREE.BoxGeometry(w, hLower, d), shellMat);
  lowerBase.position.y = hLower / 2;
  lowerBase.castShadow = true;
  lowerBase.receiveShadow = true;
  body.add(lowerBase);

  // Subtle ribbed side detail
  const ribLeft = new THREE.Mesh(new THREE.BoxGeometry(w + 0.012, 0.022, d + 0.012), carbonTrimMat);
  ribLeft.position.y = hLower - 0.014;
  body.add(ribLeft);

  // Corner brass guards (bottom)
  const cornerGeo = new THREE.BoxGeometry(0.05, 0.05, 0.05);
  const corners = [
    [-w / 2, 0.026, -d / 2],
    [w / 2, 0.026, -d / 2],
    [-w / 2, 0.026, d / 2],
    [w / 2, 0.026, d / 2],
  ];
  corners.forEach(([cx, cy, cz]) => {
    const corner = new THREE.Mesh(cornerGeo, goldTrimMat);
    corner.position.set(cx, cy, cz);
    body.add(corner);
  });

  // Interior velvet recessed rim
  const interior = new THREE.Mesh(new THREE.BoxGeometry(w - 0.05, 0.02, d - 0.05), velvetMat);
  interior.position.y = hLower + 0.002;
  body.add(interior);

  // Luminous core inside the briefcase
  const coreGlowMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x3b82f6,
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.1,
  });
  const corePlate = new THREE.Mesh(new THREE.BoxGeometry(w - 0.11, 0.012, d - 0.11), coreGlowMat);
  corePlate.position.y = hLower + 0.01;
  body.add(corePlate);

  // Seam glow strip
  const seamGlowMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x3b82f6,
    emissiveIntensity: 0,
    transparent: true,
    opacity: 0.85,
  });
  const seamFront = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.008, 0.01), seamGlowMat);
  seamFront.position.set(0, hLower + 0.002, d / 2 + 0.004);
  body.add(seamFront);

  // Hinged Upper Lid (pivots along back edge z = -d/2)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, hLower, -d / 2);
  body.add(lidPivot);

  const upperShell = new THREE.Mesh(new THREE.BoxGeometry(w, hUpper, d), shellMat);
  upperShell.position.set(0, hUpper / 2, d / 2);
  upperShell.castShadow = true;
  lidPivot.add(upperShell);

  const lidTopPlate = new THREE.Mesh(new THREE.BoxGeometry(w - 0.07, 0.01, d - 0.07), carbonTrimMat);
  lidTopPlate.position.set(0, hUpper + 0.003, d / 2);
  lidPivot.add(lidTopPlate);

  // Gold crest bar on lid
  const lidInlay = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, 0.025), goldTrimMat);
  lidInlay.position.set(0, hUpper + 0.005, d / 2);
  lidPivot.add(lidInlay);

  // Ergonomic Handle (on front edge of briefcase so carrying horizontally feels natural)
  const handleGroup = new THREE.Group();
  handleGroup.position.set(0, hLower, d / 2 + 0.015);
  body.add(handleGroup);

  const postGeo = new THREE.BoxGeometry(0.018, 0.018, 0.042);
  const postL = new THREE.Mesh(postGeo, goldTrimMat);
  postL.position.set(-0.07, 0, 0.02);
  handleGroup.add(postL);
  const postR = new THREE.Mesh(postGeo, goldTrimMat);
  postR.position.set(0.07, 0, 0.02);
  handleGroup.add(postR);

  const gripBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 12), handleLeatherMat);
  gripBar.rotation.z = Math.PI / 2;
  gripBar.position.set(0, 0, 0.048);
  handleGroup.add(gripBar);

  // Dual front spring latches
  const latchGeo = new THREE.BoxGeometry(0.052, 0.038, 0.016);
  const leftLatch = new THREE.Mesh(latchGeo, goldTrimMat);
  leftLatch.position.set(-0.15, hLower + 0.008, d / 2 + 0.012);
  body.add(leftLatch);

  const rightLatch = new THREE.Mesh(latchGeo, goldTrimMat);
  rightLatch.position.set(0.15, hLower + 0.008, d / 2 + 0.012);
  body.add(rightLatch);

  // Volumetric upward light cone emerging from open case
  const beamGeo = new THREE.CylinderGeometry(0.75, 0.22, 2.1, 24, 1, true);
  beamGeo.translate(0, 1.05, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x60a5fa,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.y = hLower;
  beamMesh.visible = false;
  body.add(beamMesh);

  // Interior dynamic glow light
  const light = new THREE.PointLight(0x60a5fa, 0, 7, 1.6);
  light.position.set(0, hLower + 0.22, 0.05);
  body.add(light);

  // Rising golden/blue energy particles
  const particleCount = 72;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleSpeeds = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    particlePositions[i * 3] = (Math.random() - 0.5) * 0.42;
    particlePositions[i * 3 + 1] = hLower + Math.random() * 1.4;
    particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 0.28;
    particleSpeeds[i] = 0.25 + Math.random() * 0.45;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const pMat = new THREE.PointsMaterial({
    map: particleTex,
    color: 0xbfdbfe,
    size: 0.065,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  particles.visible = false;
  body.add(particles);

  return {
    root,
    body,
    lidPivot,
    leftLatch,
    rightLatch,
    coreGlowMat,
    seamGlowMat,
    beamMesh,
    beamMat,
    light,
    particles,
    particlePositions,
    particleSpeeds,
  };
}

export const CinematicBriefcaseScene: React.FC<CinematicBriefcaseSceneProps> = ({
  reducedMotion,
  skipIntro,
  onPhaseChange,
  onWebGLFallback,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const phaseCallbackRef = useRef(onPhaseChange);
  const fallbackCallbackRef = useRef(onWebGLFallback);
  const skipRequestedRef = useRef(skipIntro || reducedMotion);
  const reducedMotionRef = useRef(reducedMotion);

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
    const mount = containerRef.current;
    if (!mount) return;

    // Detect WebGL capability & software renderer
    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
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
    renderer.toneMappingExposure = 1.12;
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
    scene.fog = new THREE.FogExp2(0x060a13, 0.062);

    const aspect = (mount.clientWidth || window.innerWidth) / (mount.clientHeight || window.innerHeight);
    const camera = new THREE.PerspectiveCamera(aspect < 0.8 ? 50 : 40, aspect, 0.1, 60);
    camera.position.set(-1.35, 1.55, aspect < 0.8 ? 6.6 : 5.1);

    // Procedural Studio Environment Map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x090d16, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.25);
    keyLight.position.set(3.8, 6.2, 4.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    const d = 5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x3b82f6, 1.45);
    rimLight.position.set(-4.5, 3.2, -3.5);
    scene.add(rimLight);

    // Stage Floor & Architectural Background Depth
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const floorTex = createMarbleFloorTexture(maxAniso);
    const shadowDiscTex = createShadowDiscTexture();
    const particleTex = createGlowParticleTexture();

    const floorGeo = new THREE.PlaneGeometry(36, 36);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.28,
      metalness: 0.32,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Center Drop Zone Brass/Cobalt Inlay Ring
    const ringGeo = new THREE.RingGeometry(0.68, 0.71, 48);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dropRing = new THREE.Mesh(ringGeo, ringMat);
    dropRing.rotation.x = -Math.PI / 2;
    dropRing.position.set(0, 0.004, 0.25);
    scene.add(dropRing);

    // Architectural Monolith Columns in Background for Depth & Parallax
    const pillarGroup = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      roughness: 0.45,
      metalness: 0.45,
    });
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.6,
      roughness: 0.2,
      metalness: 0.8,
    });
    const pillarPositions = [-4.6, -2.5, 0, 2.5, 4.6];
    pillarPositions.forEach((px, idx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7, 0.55), pillarMat);
      col.position.set(px, 3.5, -4.4 - (idx % 2) * 0.7);
      pillarGroup.add(col);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.025, 5.5, 0.04), stripMat);
      trim.position.set(px, 2.8, col.position.z + 0.28);
      pillarGroup.add(trim);
    });
    scene.add(pillarGroup);

    // Build Hero Character & Luxury Briefcase
    const character = buildExecutiveCharacter();
    scene.add(character.root);

    const briefcase = buildLuxuryBriefcase(particleTex);
    scene.add(briefcase.root);

    // Soft Ground Contact Shadows
    const charShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 0.85),
      new THREE.MeshBasicMaterial({
        map: shadowDiscTex,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      })
    );
    charShadow.rotation.x = -Math.PI / 2;
    charShadow.position.y = 0.005;
    scene.add(charShadow);

    const caseShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 0.64),
      new THREE.MeshBasicMaterial({
        map: shadowDiscTex,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      })
    );
    caseShadow.rotation.x = -Math.PI / 2;
    caseShadow.position.y = 0.006;
    scene.add(caseShadow);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Subtle pointer parallax
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const onPointerMove = (e: PointerEvent) => {
      pointer.targetX = ((e.clientX / window.innerWidth) * 2 - 1) * 0.18;
      pointer.targetY = ((e.clientY / window.innerHeight) * 2 - 1) * 0.1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // Resize handling
    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      const newAspect = w / Math.max(h, 1);
      camera.aspect = newAspect;
      camera.fov = newAspect < 0.8 ? 50 : 40;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Context lost safety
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

    // Animation Timeline State
    const clock = new THREE.Clock();
    let animTime = skipRequestedRef.current ? 7.0 : 0;
    let currentPhase: AnimationPhase = skipRequestedRef.current ? 'ready' : 'walking';
    phaseCallbackRef.current(currentPhase);

    let frameId = 0;
    let disposed = false;

    const setPhase = (next: AnimationPhase) => {
      if (currentPhase !== next) {
        currentPhase = next;
        phaseCallbackRef.current(next);
      }
    };

    const updateTimeline = (t: number, dt: number) => {
      const mobileAspect = camera.aspect < 0.8;
      const startX = mobileAspect ? -3.1 : -4.1;
      const dropStandX = -0.58;
      const recoilEndX = mobileAspect ? -1.75 : -2.25;
      const recoilEndZ = -0.55;

      // Reset default brow/eye expressions smoothly
      let eyeScaleY = 0.85;
      let browLift = 0;

      // --- PHASE 1 & 2: Confident Walk From Left to Center (0.0s -> 2.25s) ---
      if (t < 2.25) {
        setPhase('walking');
        const p = easeInOutCubic(t / 2.25);
        const charX = THREE.MathUtils.lerp(startX, dropStandX, p);
        const strideFreq = 6.2;
        const stridePhase = t * strideFreq;
        // Fade stride out smoothly right before stop
        const strideAmp = 1 - smoothstep(1.9, 2.25, t);

        character.root.position.set(charX, 0, 0.25);
        character.root.rotation.y = Math.PI / 2 - smoothstep(1.85, 2.25, t) * 0.45;

        // Vertical gait bounce & torso twist
        character.hips.position.y = 0.92 + Math.abs(Math.sin(stridePhase)) * 0.032 * strideAmp;
        character.hips.rotation.y = Math.sin(stridePhase) * 0.08 * strideAmp;
        character.spine.rotation.y = -Math.sin(stridePhase) * 0.1 * strideAmp;
        character.spine.rotation.x = 0.04 * strideAmp;
        character.chest.rotation.z = Math.cos(stridePhase) * 0.025 * strideAmp;
        character.headGroup.rotation.set(-0.02, -0.15 * smoothstep(1.8, 2.25, t), 0);

        // Legs biomechanics
        const swingL = Math.sin(stridePhase) * 0.56 * strideAmp;
        const swingR = -Math.sin(stridePhase) * 0.56 * strideAmp;
        character.leftHip.rotation.x = swingL;
        character.rightHip.rotation.x = swingR;
        character.leftKnee.rotation.x = Math.max(0, -Math.cos(stridePhase)) * 0.65 * strideAmp;
        character.rightKnee.rotation.x = Math.max(0, Math.cos(stridePhase)) * 0.65 * strideAmp;
        character.leftAnkle.rotation.x = -swingL * 0.35;
        character.rightAnkle.rotation.x = -swingR * 0.35;

        // Arms (Left swings naturally, Right carries weighted briefcase)
        character.leftShoulder.rotation.set(swingR * 0.65, 0, -0.09);
        character.leftElbow.rotation.x = -0.22 - Math.max(0, swingR) * 0.25;

        character.rightShoulder.rotation.set(swingL * 0.26 + 0.06, 0, 0.14);
        character.rightElbow.rotation.x = -0.18;

        // Carry briefcase attached to right hand world position
        character.root.updateMatrixWorld(true);
        character.rightHandGrip.getWorldPosition(_v1);
        briefcase.root.position.set(_v1.x, _v1.y - 0.17, _v1.z);
        // Vertical carry orientation
        briefcase.root.rotation.set(0, character.root.rotation.y, -Math.PI / 2 + 0.12);
        briefcase.body.rotation.set(0, 0, 0);
        caseShadow.position.set(_v1.x, 0.006, _v1.z);
        caseShadow.material.opacity = 0.22;

        // Subtle camera track
        _camPos.set(THREE.MathUtils.lerp(-1.1, -0.25, p), 1.52, mobileAspect ? 6.6 : 5.05);
        _camLook.set(THREE.MathUtils.lerp(-1.3, -0.15, p), 0.95, 0.2);
      }

      // --- PHASE 3: Gently Drop Briefcase Onto Floor (2.25s -> 3.05s) ---
      else if (t < 3.05) {
        setPhase('dropping');
        const p = (t - 2.25) / 0.8;
        const crouchDown = Math.sin(Math.min(p * 1.15, 1) * Math.PI);
        const releaseT = smoothstep(0.38, 0.62, p);

        character.root.position.set(dropStandX, 0, 0.25);
        character.root.rotation.y = THREE.MathUtils.lerp(Math.PI / 2 - 0.45, Math.PI / 2 - 0.25, p);

        // Smooth knee bend + forward lean
        character.hips.position.y = 0.92 - crouchDown * 0.24;
        character.hips.rotation.y = 0;
        character.spine.rotation.set(crouchDown * 0.42, 0, 0);
        character.leftHip.rotation.x = -crouchDown * 0.55;
        character.rightHip.rotation.x = -crouchDown * 0.55;
        character.leftKnee.rotation.x = crouchDown * 0.95;
        character.rightKnee.rotation.x = crouchDown * 0.95;
        character.leftAnkle.rotation.x = -crouchDown * 0.38;
        character.rightAnkle.rotation.x = -crouchDown * 0.38;

        character.leftShoulder.rotation.set(-crouchDown * 0.15, 0, -0.12);
        character.leftElbow.rotation.x = -0.3;

        character.rightShoulder.rotation.set(-crouchDown * 0.65, 0, 0.16);
        character.rightElbow.rotation.x = -0.15;
        character.headGroup.rotation.set(crouchDown * 0.25, 0.1, 0);

        character.root.updateMatrixWorld(true);
        character.rightHandGrip.getWorldPosition(_v1);

        // Transition briefcase smoothly from hand to center floor spot (0, 0, 0.25)
        const settleBounce = p > 0.58 ? Math.abs(Math.sin((p - 0.58) * Math.PI * 3.5)) * 0.03 * (1 - p) : 0;
        _v2.set(0, settleBounce, 0.25);
        briefcase.root.position.lerpVectors(
          _v1.set(_v1.x, Math.max(0.06, _v1.y - 0.17), _v1.z),
          _v2,
          releaseT
        );
        briefcase.root.rotation.set(
          0,
          THREE.MathUtils.lerp(character.root.rotation.y, 0.14, releaseT),
          THREE.MathUtils.lerp(-Math.PI / 2, 0, releaseT)
        );

        caseShadow.position.set(briefcase.root.position.x, 0.006, briefcase.root.position.z);
        caseShadow.material.opacity = THREE.MathUtils.lerp(0.24, 0.52, releaseT);

        _camPos.set(-0.25, 1.48, mobileAspect ? 6.4 : 4.95);
        _camLook.set(-0.15, 0.82, 0.25);
      }

      // --- PHASE 4: Briefcase Tremor & Surprised Jump Backwards (3.05s -> 4.2s) ---
      else if (t < 4.2) {
        setPhase('startled');
        const p = (t - 3.05) / 1.15;

        // Briefcase rests in center and shudders softly at start
        const tremor = p < 0.45 ? Math.sin(p * 65) * 0.015 * (1 - p / 0.45) : 0;
        briefcase.root.position.set(tremor, 0, 0.25);
        briefcase.root.rotation.set(0, 0.14, tremor * 0.8);
        briefcase.seamGlowMat.emissiveIntensity = smoothstep(0.05, 0.35, p) * 2.2;
        caseShadow.position.set(0, 0.006, 0.25);
        caseShadow.material.opacity = 0.52;

        // Character startled jump backwards across 3 quick bounding strides
        const jumpStart = 0.12;
        const jp = THREE.MathUtils.clamp((p - jumpStart) / (1 - jumpStart), 0, 1);
        const hopArc = Math.sin(jp * Math.PI) * 0.36 * (1 - jp * 0.25) + Math.abs(Math.sin(jp * Math.PI * 2.5)) * 0.09 * (1 - jp);
        const charX = THREE.MathUtils.lerp(dropStandX, recoilEndX, easeOutCubic(jp));
        const charZ = THREE.MathUtils.lerp(0.25, recoilEndZ, easeOutCubic(jp));

        character.root.position.set(charX, hopArc, charZ);
        // Face briefcase cautiously while recoiling
        character.root.rotation.y = THREE.MathUtils.lerp(Math.PI / 2 - 0.25, 0.52, easeOutCubic(jp));

        const shockWave = Math.sin(Math.min(jp * 1.4, 1) * Math.PI);
        const landingDip = jp > 0.78 ? Math.sin(((jp - 0.78) / 0.22) * Math.PI) * 0.14 : 0;

        character.hips.position.y = 0.92 - landingDip;
        character.spine.rotation.set(-0.22 * shockWave + landingDip * 0.8, 0, 0);
        character.chest.rotation.set(-0.1 * shockWave, 0, 0);
        character.headGroup.rotation.set(-0.15 * shockWave, 0.08, 0);

        // Surprised eyes & raised eyebrows!
        eyeScaleY = 0.85 + 0.45 * shockWave;
        browLift = 0.014 * shockWave;

        // Defensive raised arms & splayed stride legs
        character.leftShoulder.rotation.set(-1.15 * shockWave - 0.2, 0, -0.45 * shockWave - 0.12);
        character.leftElbow.rotation.x = -1.1 * shockWave - 0.25;

        character.rightShoulder.rotation.set(-1.05 * shockWave - 0.2, 0, 0.45 * shockWave + 0.12);
        character.rightElbow.rotation.x = -1.05 * shockWave - 0.25;

        const legRecoil = Math.sin(jp * Math.PI * 2.5) * 0.48 * (1 - jp * 0.45);
        character.leftHip.rotation.x = legRecoil - landingDip * 1.8;
        character.rightHip.rotation.x = -legRecoil - landingDip * 1.8;
        character.leftKnee.rotation.x = Math.max(0.15, shockWave * 0.55) + landingDip * 3.2;
        character.rightKnee.rotation.x = Math.max(0.15, shockWave * 0.55) + landingDip * 3.2;
        character.leftAnkle.rotation.x = -landingDip * 1.2;
        character.rightAnkle.rotation.x = -landingDip * 1.2;

        _camPos.set(THREE.MathUtils.lerp(-0.25, -0.1, jp), 1.45, mobileAspect ? 6.4 : 4.85);
        _camLook.set(THREE.MathUtils.lerp(-0.15, -0.1, jp), 0.78, 0.15);
      }

      // --- PHASE 5: Briefcase Shakes, Unlocks & Lid Opens Slowly With Glowing Light (4.2s -> 5.45s) ---
      else if (t < 5.45) {
        setPhase('opening');
        const p = (t - 4.2) / 1.25;

        // Character watches cautiously from back-left with gentle recovery breathing
        character.root.position.set(recoilEndX, 0, recoilEndZ);
        character.root.rotation.y = 0.52;
        character.hips.position.y = 0.92 + Math.sin(t * 2.4) * 0.008;
        character.spine.rotation.set(-0.04, 0, 0);
        character.chest.rotation.set(0, 0, 0);
        character.headGroup.rotation.set(0.08, 0.08, 0);
        character.leftShoulder.rotation.set(-0.22, 0, -0.16);
        character.leftElbow.rotation.x = -0.42;
        character.rightShoulder.rotation.set(-0.22, 0, 0.16);
        character.rightElbow.rotation.x = -0.42;
        character.leftHip.rotation.x = -0.08;
        character.rightHip.rotation.x = 0.08;
        character.leftKnee.rotation.x = 0.14;
        character.rightKnee.rotation.x = 0.08;
        character.leftAnkle.rotation.x = -0.06;
        character.rightAnkle.rotation.x = -0.08;
        eyeScaleY = 1.05;
        browLift = 0.006;

        // Briefcase shake (0 -> 0.25), latch pop (0.2 -> 0.42), slow lid open (0.35 -> 1.0)
        const shakeAmp = p < 0.28 ? Math.sin(p * 75) * 0.018 * (1 - p / 0.28) : 0;
        briefcase.root.position.set(shakeAmp, 0, 0.25);
        briefcase.root.rotation.set(0, 0.14, shakeAmp * 1.1);

        const latchP = smoothstep(0.18, 0.4, p);
        briefcase.leftLatch.rotation.x = -latchP * 1.1;
        briefcase.rightLatch.rotation.x = -latchP * 1.1;
        briefcase.leftLatch.position.y = 0.118 + latchP * 0.012;
        briefcase.rightLatch.position.y = 0.118 + latchP * 0.012;

        const openP = easeOutCubic(smoothstep(0.32, 1.0, p));
        briefcase.lidPivot.rotation.x = -openP * 1.92; // opens cleanly to ~110 deg

        // Emerging golden-cobalt light & volumetric beam
        briefcase.coreGlowMat.emissiveIntensity = openP * 4.5;
        briefcase.seamGlowMat.emissiveIntensity = 2.4 + openP * 2.5;
        briefcase.light.intensity = openP * 7.5;
        briefcase.beamMesh.visible = openP > 0.05;
        briefcase.beamMat.opacity = openP * 0.34;
        briefcase.particles.visible = openP > 0.1;
        (briefcase.particles.material as THREE.PointsMaterial).opacity = openP * 0.85;

        // Camera glides smoothly closer to showcase glowing open briefcase
        const camGlide = easeInOutCubic(p);
        _camPos.set(
          THREE.MathUtils.lerp(-0.1, 0, camGlide),
          THREE.MathUtils.lerp(1.45, 1.24, camGlide),
          THREE.MathUtils.lerp(mobileAspect ? 6.4 : 4.85, mobileAspect ? 5.3 : 3.95, camGlide)
        );
        _camLook.set(
          THREE.MathUtils.lerp(-0.1, 0, camGlide),
          THREE.MathUtils.lerp(0.78, 0.72, camGlide),
          THREE.MathUtils.lerp(0.15, 0.22, camGlide)
        );
      }

      // --- PHASE 6 & 7: Login Form Emerges & Settles (5.45s -> 6.8s+) ---
      else {
        if (t < 6.45) {
          setPhase('emerging');
        } else {
          setPhase('ready');
        }

        const settleP = reducedMotionRef.current ? 1 : easeOutCubic(smoothstep(5.45, 6.45, t));

        // Character stays calmly attentive with subtle ambient breathing & blink
        character.root.position.set(recoilEndX, 0, recoilEndZ);
        character.root.rotation.y = 0.52;
        character.hips.position.y = 0.92 + Math.sin(t * 1.8) * 0.006;
        character.spine.rotation.set(-0.02 + Math.sin(t * 1.8) * 0.01, 0, 0);
        character.chest.rotation.set(0, 0, 0);
        character.headGroup.rotation.set(0.06 + Math.sin(t * 1.2) * 0.02, 0.1, 0);
        character.leftShoulder.rotation.set(-0.12, 0, -0.12);
        character.leftElbow.rotation.x = -0.26;
        character.rightShoulder.rotation.set(-0.12, 0, 0.12);
        character.rightElbow.rotation.x = -0.26;
        character.leftHip.rotation.x = -0.05;
        character.rightHip.rotation.x = 0.05;
        character.leftKnee.rotation.x = 0.08;
        character.rightKnee.rotation.x = 0.05;
        character.leftAnkle.rotation.x = -0.03;
        character.rightAnkle.rotation.x = -0.05;

        // Periodic natural blink
        const blinkCycle = t % 3.8;
        if (blinkCycle > 3.65) {
          eyeScaleY = 0.12;
        }

        // Open glowing briefcase rests cleanly below the form
        briefcase.root.position.set(0, 0, 0.25);
        briefcase.root.rotation.set(0, 0.14, 0);
        briefcase.leftLatch.rotation.x = -1.1;
        briefcase.rightLatch.rotation.x = -1.1;
        briefcase.leftLatch.position.y = 0.13;
        briefcase.rightLatch.position.y = 0.13;
        briefcase.lidPivot.rotation.x = -1.92;

        const pulse = reducedMotionRef.current ? 1 : 0.92 + Math.sin(t * 2.2) * 0.08;
        briefcase.coreGlowMat.emissiveIntensity = 4.5 * pulse;
        briefcase.seamGlowMat.emissiveIntensity = 4.2 * pulse;
        briefcase.light.intensity = 7.4 * pulse;
        briefcase.beamMesh.visible = true;
        briefcase.beamMat.opacity = (0.32 - settleP * 0.08) * pulse;
        briefcase.particles.visible = !reducedMotionRef.current;
        (briefcase.particles.material as THREE.PointsMaterial).opacity = 0.75;

        _camPos.set(0, 1.24, mobileAspect ? 5.3 : 3.95);
        _camLook.set(0, 0.72, 0.22);
      }

      // Apply expressive eye & brow values
      character.leftEye.scale.y = eyeScaleY;
      character.rightEye.scale.y = eyeScaleY;
      character.leftEyebrow.position.y = 0.142 + browLift;
      character.rightEyebrow.position.y = 0.142 + browLift;

      // Update rising particles inside open briefcase
      if (briefcase.particles.visible && !reducedMotionRef.current) {
        const pos = briefcase.particlePositions;
        const spd = briefcase.particleSpeeds;
        for (let i = 0; i < spd.length; i++) {
          pos[i * 3 + 1] += spd[i] * dt;
          pos[i * 3] += Math.sin(t * 2 + i) * 0.08 * dt;
          if (pos[i * 3 + 1] > 1.75) {
            pos[i * 3 + 1] = 0.12;
            pos[i * 3] = (Math.random() - 0.5) * 0.42;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 0.28;
          }
        }
        briefcase.particles.geometry.attributes.position.needsUpdate = true;
      }

      // Smooth pointer parallax + exponential camera damping
      const parallaxMult = reducedMotionRef.current ? 0 : 1;
      pointer.x = THREE.MathUtils.damp(pointer.x, pointer.targetX * parallaxMult, 4.5, dt);
      pointer.y = THREE.MathUtils.damp(pointer.y, pointer.targetY * parallaxMult, 4.5, dt);

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPos.x + pointer.x, 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPos.y - pointer.y * 0.6, 5.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPos.z, 5.5, dt);
      camera.lookAt(_camLook);

      // Keep character shadow synced to character root
      charShadow.position.set(character.root.position.x, 0.005, character.root.position.z);
      const jumpFade = THREE.MathUtils.clamp(1 - character.root.position.y * 1.1, 0.4, 1);
      charShadow.material.opacity = 0.52 * jumpFade;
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

      if (skipRequestedRef.current && animTime < 6.6) {
        animTime = 6.6;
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

    // Prime initial camera pose before first frame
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

      // Thorough disposal of scene resources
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
      shadowDiscTex.dispose();
      particleTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={containerRef} className="absolute inset-0 w-full h-full pointer-events-none select-none" aria-hidden="true" />;
};
