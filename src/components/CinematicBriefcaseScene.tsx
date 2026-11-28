/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import {
  buildSculptedExecutive,
  createStudioTextures,
  ProceduralMaps,
} from './three/ExecutiveRigBuilder';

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

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

function createVaultCoreTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 256, 12, 256, 256, 250);
  grad.addColorStop(0, '#f8fafc');
  grad.addColorStop(0.22, '#93c5fd');
  grad.addColorStop(0.55, '#2563eb');
  grad.addColorStop(1, '#0b1630');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Precision etched concentric vault dials & radial ticks
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.58)';
  ctx.lineWidth = 2;
  [84, 132, 186, 224].forEach((r) => {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r1 = i % 4 === 0 ? 155 : 170;
    const r2 = 186;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
    ctx.lineTo(256 + Math.cos(a) * r2, 256 + Math.sin(a) * r2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = '700 62px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F', 256, 258);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

interface BriefcaseRig {
  root: THREE.Group;
  body: THREE.Group;
  lidPivot: THREE.Group;
  leftLatch: THREE.Mesh;
  rightLatch: THREE.Mesh;
  leftStrut: THREE.Mesh;
  rightStrut: THREE.Mesh;
  coreGlowMat: THREE.MeshStandardMaterial;
  seamGlowMat: THREE.MeshStandardMaterial;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  particles: THREE.Points;
  particlePositions: Float32Array;
  particleSpeeds: Float32Array;
}

function buildLuxuryBriefcase(
  maps: ProceduralMaps,
  vaultCoreTex: THREE.CanvasTexture
): BriefcaseRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const leatherShellMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1526,
    roughness: 0.28,
    metalness: 0.24,
    bumpMap: maps.leatherBump,
    bumpScale: 0.0025,
    clearcoat: 0.35,
    clearcoatRoughness: 0.32,
  });

  const titaniumTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x293548,
    roughness: 0.26,
    metalness: 0.86,
    anisotropy: 0.65,
  });

  const goldTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6be72,
    roughness: 0.16,
    metalness: 0.96,
    anisotropy: 0.78,
  });

  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0x050914,
    roughness: 0.96,
    metalness: 0.02,
  });

  const handleLeatherMat = new THREE.MeshPhysicalMaterial({
    color: 0x16100e,
    roughness: 0.34,
    metalness: 0.08,
    bumpMap: maps.leatherBump,
    bumpScale: 0.002,
    clearcoat: 0.25,
  });

  const w = 0.56;
  const d = 0.38;
  const hLower = 0.105;
  const hUpper = 0.058;

  // Lower beveled rounded attaché shell
  const lowerShape = createRoundedRectShape(w, d, 0.036);
  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: hLower - 0.016,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 4,
  });
  lowerGeo.rotateX(-Math.PI / 2);
  lowerGeo.translate(0, 0.008, 0);
  const lowerBase = new THREE.Mesh(lowerGeo, leatherShellMat);
  lowerBase.castShadow = true;
  lowerBase.receiveShadow = true;
  body.add(lowerBase);

  // Machined brushed titanium valence rim
  const rimShape = createRoundedRectShape(w + 0.014, d + 0.014, 0.038);
  const rimHole = createRoundedRectShape(w - 0.02, d - 0.02, 0.028);
  rimShape.holes.push(rimHole);
  const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  rimGeo.rotateX(-Math.PI / 2);
  rimGeo.translate(0, hLower - 0.015, 0);
  const titaniumRim = new THREE.Mesh(rimGeo, titaniumTrimMat);
  titaniumRim.castShadow = true;
  body.add(titaniumRim);

  // Chamfered 18k gold corner bumper guards (bottom 4 corners)
  const cornerGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.036, 8);
  const corners = [
    [-w / 2 + 0.01, 0.02, -d / 2 + 0.01],
    [w / 2 - 0.01, 0.02, -d / 2 + 0.01],
    [-w / 2 + 0.01, 0.02, d / 2 - 0.01],
    [w / 2 - 0.01, 0.02, d / 2 - 0.01],
  ];
  corners.forEach(([cx, cy, cz]) => {
    const corner = new THREE.Mesh(cornerGeo, goldTrimMat);
    corner.position.set(cx, cy, cz);
    body.add(corner);
  });

  // Recessed interior dark velvet tray
  const interiorShape = createRoundedRectShape(w - 0.04, d - 0.04, 0.022);
  const interiorGeo = new THREE.ExtrudeGeometry(interiorShape, {
    depth: 0.012,
    bevelEnabled: false,
  });
  interiorGeo.rotateX(-Math.PI / 2);
  interiorGeo.translate(0, hLower - 0.006, 0);
  const interior = new THREE.Mesh(interiorGeo, velvetMat);
  body.add(interior);

  // Luminous radial-etched sapphire core plate inside case
  const coreGlowMat = new THREE.MeshStandardMaterial({
    map: vaultCoreTex,
    emissiveMap: vaultCoreTex,
    color: 0x93c5fd,
    emissive: 0x3b82f6,
    emissiveIntensity: 0,
    roughness: 0.18,
    metalness: 0.25,
  });
  const corePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.01, 36), coreGlowMat);
  corePlate.position.y = hLower + 0.007;
  body.add(corePlate);

  // Gold bezel around luminous vault core
  const coreBezel = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.008, 12, 40), goldTrimMat);
  coreBezel.rotation.x = Math.PI / 2;
  coreBezel.position.y = hLower + 0.012;
  body.add(coreBezel);

  // Seam illumination strip
  const seamGlowMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    emissive: 0x3b82f6,
    emissiveIntensity: 0,
    transparent: true,
    opacity: 0.9,
  });
  const seamFront = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, w - 0.1, 4, 12), seamGlowMat);
  seamFront.rotation.z = Math.PI / 2;
  seamFront.position.set(0, hLower + 0.003, d / 2 + 0.008);
  body.add(seamFront);

  // Hinged Upper Lid (pivots cleanly along back edge z = -d/2)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, hLower + 0.003, -d / 2);
  body.add(lidPivot);

  const upperShape = createRoundedRectShape(w, d, 0.036);
  const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
    depth: hUpper - 0.014,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 4,
  });
  upperGeo.rotateX(-Math.PI / 2);
  upperGeo.translate(0, 0.007, d / 2);
  const upperShell = new THREE.Mesh(upperGeo, leatherShellMat);
  upperShell.castShadow = true;
  lidPivot.add(upperShell);

  // Brushed titanium inlay frame + gold Freedom crest plaque on lid
  const topPlateShape = createRoundedRectShape(w - 0.11, d - 0.11, 0.02);
  const topPlateGeo = new THREE.ExtrudeGeometry(topPlateShape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  topPlateGeo.rotateX(-Math.PI / 2);
  topPlateGeo.translate(0, hUpper + 0.003, d / 2);
  const lidTopPlate = new THREE.Mesh(topPlateGeo, titaniumTrimMat);
  lidPivot.add(lidTopPlate);

  const crestShape = createRoundedRectShape(0.145, 0.034, 0.008);
  const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
    depth: 0.007,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  crestGeo.rotateX(-Math.PI / 2);
  crestGeo.translate(0, hUpper + 0.006, d / 2);
  const lidInlay = new THREE.Mesh(crestGeo, goldTrimMat);
  lidPivot.add(lidInlay);

  // Rear twin brass hinges
  [-0.17, 0.17].forEach((hx) => {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.055, 14), goldTrimMat);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(hx, hLower + 0.003, -d / 2 - 0.006);
    body.add(hinge);
  });

  // Internal twin brass pneumatic struts (pivot cleanly as lid opens)
  const strutGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.18, 10);
  strutGeo.translate(0, 0.09, 0);
  const leftStrut = new THREE.Mesh(strutGeo, goldTrimMat);
  leftStrut.position.set(-w / 2 + 0.04, hLower, -0.02);
  leftStrut.visible = false;
  body.add(leftStrut);

  const rightStrut = new THREE.Mesh(strutGeo, goldTrimMat);
  rightStrut.position.set(w / 2 - 0.04, hLower, -0.02);
  rightStrut.visible = false;
  body.add(rightStrut);

  // Sculpted stitched ergonomic leather carry handle (TubeGeometry arch)
  const handleGroup = new THREE.Group();
  handleGroup.position.set(0, hLower, d / 2 + 0.012);
  body.add(handleGroup);

  [-0.078, 0.078].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.028, 12), goldTrimMat);
    post.rotation.x = Math.PI / 2;
    post.position.set(px, 0, 0.014);
    handleGroup.add(post);
  });

  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.078, 0, 0.024),
    new THREE.Vector3(-0.068, 0, 0.056),
    new THREE.Vector3(0, 0, 0.064),
    new THREE.Vector3(0.068, 0, 0.056),
    new THREE.Vector3(0.078, 0, 0.024),
  ]);
  const gripMesh = new THREE.Mesh(
    new THREE.TubeGeometry(handleCurve, 24, 0.013, 12, false),
    handleLeatherMat
  );
  gripMesh.castShadow = true;
  handleGroup.add(gripMesh);

  // Dual front beveled gold spring latches
  const latchShape = createRoundedRectShape(0.048, 0.036, 0.006);
  const latchGeo = new THREE.ExtrudeGeometry(latchShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  latchGeo.center();

  const leftLatch = new THREE.Mesh(latchGeo, goldTrimMat);
  leftLatch.position.set(-0.155, hLower + 0.008, d / 2 + 0.013);
  body.add(leftLatch);

  const rightLatch = new THREE.Mesh(latchGeo, goldTrimMat);
  rightLatch.position.set(0.155, hLower + 0.008, d / 2 + 0.013);
  body.add(rightLatch);

  // Volumetric upward light cone emerging from open case
  const beamGeo = new THREE.CylinderGeometry(0.72, 0.18, 2.2, 36, 1, true);
  beamGeo.translate(0, 1.1, 0);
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
  const light = new THREE.PointLight(0x60a5fa, 0, 7.5, 1.5);
  light.position.set(0, hLower + 0.24, 0.04);
  body.add(light);

  // Rising golden/cobalt luminous motes
  const particleCount = 84;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleSpeeds = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    particlePositions[i * 3] = (Math.random() - 0.5) * 0.42;
    particlePositions[i * 3 + 1] = hLower + Math.random() * 1.45;
    particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 0.28;
    particleSpeeds[i] = 0.26 + Math.random() * 0.44;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const pMat = new THREE.PointsMaterial({
    map: maps.sparkle,
    color: 0xdbeafe,
    size: 0.055,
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
    leftStrut,
    rightStrut,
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
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2.5));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a13);
    // Distant background linear fog only — keeps hero actor & briefcase 100% razor sharp
    scene.fog = new THREE.Fog(0x060a13, 10, 28);

    const aspect =
      (mount.clientWidth || window.innerWidth) / Math.max(mount.clientHeight || window.innerHeight, 1);
    const camera = new THREE.PerspectiveCamera(aspect < 0.8 ? 48 : 38, aspect, 0.1, 60);
    camera.position.set(-1.35, 1.55, aspect < 0.8 ? 6.4 : 4.9);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.03);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // High-clarity 3-point studio lighting + architectural softbox highlights
    const hemiLight = new THREE.HemisphereLight(0xbfe0ff, 0x080c15, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff2e0, 2.45);
    keyLight.position.set(3.4, 5.8, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = isSoftwareGl ? 1024 : 2048;
    keyLight.shadow.mapSize.height = isSoftwareGl ? 1024 : 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    const d = 3.8;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.00035;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x3b82f6, 1.65);
    rimLight.position.set(-4.2, 3.4, -3.4);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxTop = new THREE.RectAreaLight(0xeef6ff, 2.4, 3.2, 1.2);
      softboxTop.position.set(0, 3.8, 1.2);
      softboxTop.lookAt(0, 0.7, 0.2);
      scene.add(softboxTop);

      const softboxSide = new THREE.RectAreaLight(0x60a5fa, 1.8, 1.4, 2.8);
      softboxSide.position.set(-3.2, 1.7, 1.6);
      softboxSide.lookAt(0, 0.9, 0.2);
      scene.add(softboxSide);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const maps = createStudioTextures(maxAniso);
    const vaultCoreTex = createVaultCoreTexture(maxAniso);

    // Polished Nero Marquina marble floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({
        map: maps.floorColor,
        roughnessMap: maps.floorRoughness,
        bumpMap: maps.floorBump,
        bumpScale: 0.004,
        roughness: 0.85,
        metalness: 0.25,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Precision drop-zone gold & cobalt floor medallion ring
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xe6be72,
      emissive: 0x2563eb,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dropRingOuter = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.69, 64), ringMat);
    dropRingOuter.rotation.x = -Math.PI / 2;
    dropRingOuter.position.set(0, 0.003, 0.25);
    scene.add(dropRingOuter);

    const dropRingInner = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.555, 64), ringMat);
    dropRingInner.rotation.x = -Math.PI / 2;
    dropRingInner.position.set(0, 0.003, 0.25);
    scene.add(dropRingInner);

    // Fluted Architectural Vault Columns in Background
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      roughness: 0.36,
      metalness: 0.52,
    });
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x2563eb,
      emissiveIntensity: 0.68,
      roughness: 0.2,
      metalness: 0.8,
    });
    const plinthGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.24, 24);
    const shaftGeo = new THREE.CylinderGeometry(0.24, 0.27, 6.8, 24);
    [-4.6, -2.5, 0, 2.5, 4.6].forEach((px, idx) => {
      const z = -4.3 - (idx % 2) * 0.65;
      const plinth = new THREE.Mesh(plinthGeo, pillarMat);
      plinth.position.set(px, 0.12, z);
      scene.add(plinth);

      const col = new THREE.Mesh(shaftGeo, pillarMat);
      col.position.set(px, 3.6, z);
      scene.add(col);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 5.6, 0.032), stripMat);
      trim.position.set(px, 2.9, z + 0.26);
      scene.add(trim);
    });

    // Sculpted Executive Character + Luxury Attaché Case
    const character = buildSculptedExecutive(maps, {
      suitColor: 0x131d31,
      lapelColor: 0x0b1220,
      tieColor: 0x1d4ed8,
      tieSheenColor: 0x60a5fa,
    });
    scene.add(character.root);

    const briefcase = buildLuxuryBriefcase(maps, vaultCoreTex);
    scene.add(briefcase.root);

    // Contact shadows
    const charShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.88),
      new THREE.MeshBasicMaterial({
        map: maps.shadowDisc,
        transparent: true,
        opacity: 0.54,
        depthWrite: false,
      })
    );
    charShadow.rotation.x = -Math.PI / 2;
    charShadow.position.y = 0.004;
    scene.add(charShadow);

    const caseShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.66),
      new THREE.MeshBasicMaterial({
        map: maps.shadowDisc,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    );
    caseShadow.rotation.x = -Math.PI / 2;
    caseShadow.position.y = 0.005;
    scene.add(caseShadow);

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
      camera.fov = newAspect < 0.8 ? 48 : 38;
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
      const startX = mobileAspect ? -3.0 : -4.0;
      const dropStandX = -0.58;
      const recoilEndX = mobileAspect ? -1.68 : -2.18;
      const recoilEndZ = -0.52;

      // Default eyelid & eyebrow state (-0.68 open, +0.18 closed blink, -0.84 wide surprised)
      let eyelidRotX = -0.68;
      let browLift = 0;

      // --- PHASE 1 & 2: Confident Walk From Left to Center (0.0s -> 2.25s) ---
      if (t < 2.25) {
        setPhase('walking');
        const p = easeInOutCubic(t / 2.25);
        const charX = THREE.MathUtils.lerp(startX, dropStandX, p);
        const strideFreq = 6.2;
        const stridePhase = t * strideFreq;
        const strideAmp = 1 - smoothstep(1.9, 2.25, t);

        character.root.position.set(charX, 0, 0.25);
        character.root.rotation.y = Math.PI / 2 - smoothstep(1.85, 2.25, t) * 0.45;

        character.hips.position.y = 0.92 + Math.abs(Math.sin(stridePhase)) * 0.03 * strideAmp;
        character.hips.rotation.y = Math.sin(stridePhase) * 0.08 * strideAmp;
        character.spine.rotation.y = -Math.sin(stridePhase) * 0.1 * strideAmp;
        character.spine.rotation.x = 0.04 * strideAmp;
        character.chest.rotation.z = Math.cos(stridePhase) * 0.025 * strideAmp;
        character.headGroup.rotation.set(-0.02, -0.15 * smoothstep(1.8, 2.25, t), 0);

        const swingL = Math.sin(stridePhase) * 0.56 * strideAmp;
        const swingR = -Math.sin(stridePhase) * 0.56 * strideAmp;
        character.leftHip.rotation.x = swingL;
        character.rightHip.rotation.x = swingR;
        character.leftKnee.rotation.x = Math.max(0, -Math.cos(stridePhase)) * 0.65 * strideAmp;
        character.rightKnee.rotation.x = Math.max(0, Math.cos(stridePhase)) * 0.65 * strideAmp;
        character.leftAnkle.rotation.x = -swingL * 0.35;
        character.rightAnkle.rotation.x = -swingR * 0.35;

        character.leftShoulder.rotation.set(swingR * 0.65, 0, -0.09);
        character.leftElbow.rotation.x = -0.22 - Math.max(0, swingR) * 0.25;

        character.rightShoulder.rotation.set(swingL * 0.24 + 0.06, 0, 0.14);
        character.rightElbow.rotation.x = -0.18;

        character.root.updateMatrixWorld(true);
        character.rightHandGrip.getWorldPosition(_v1);
        briefcase.root.position.set(_v1.x, _v1.y - 0.17, _v1.z);
        briefcase.root.rotation.set(0, character.root.rotation.y, -Math.PI / 2 + 0.12);
        briefcase.body.rotation.set(0, 0, 0);
        briefcase.leftStrut.visible = false;
        briefcase.rightStrut.visible = false;
        caseShadow.position.set(_v1.x, 0.005, _v1.z);
        caseShadow.material.opacity = 0.22;

        _camPos.set(THREE.MathUtils.lerp(-1.05, -0.22, p), 1.5, mobileAspect ? 6.35 : 4.85);
        _camLook.set(THREE.MathUtils.lerp(-1.25, -0.14, p), 0.95, 0.2);
      }

      // --- PHASE 3: Gently Drop Briefcase Onto Floor (2.25s -> 3.05s) ---
      else if (t < 3.05) {
        setPhase('dropping');
        const p = (t - 2.25) / 0.8;
        const crouchDown = Math.sin(Math.min(p * 1.15, 1) * Math.PI);
        const releaseT = smoothstep(0.38, 0.62, p);

        character.root.position.set(dropStandX, 0, 0.25);
        character.root.rotation.y = THREE.MathUtils.lerp(Math.PI / 2 - 0.45, Math.PI / 2 - 0.25, p);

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

        const settleBounce = p > 0.58 ? Math.abs(Math.sin((p - 0.58) * Math.PI * 3.5)) * 0.028 * (1 - p) : 0;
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

        caseShadow.position.set(briefcase.root.position.x, 0.005, briefcase.root.position.z);
        caseShadow.material.opacity = THREE.MathUtils.lerp(0.24, 0.52, releaseT);

        _camPos.set(-0.22, 1.46, mobileAspect ? 6.25 : 4.78);
        _camLook.set(-0.14, 0.84, 0.25);
      }

      // --- PHASE 4: Briefcase Tremor & Surprised Jump Backwards (3.05s -> 4.2s) ---
      else if (t < 4.2) {
        setPhase('startled');
        const p = (t - 3.05) / 1.15;

        const tremor = p < 0.45 ? Math.sin(p * 65) * 0.015 * (1 - p / 0.45) : 0;
        briefcase.root.position.set(tremor, 0, 0.25);
        briefcase.root.rotation.set(0, 0.14, tremor * 0.8);
        briefcase.seamGlowMat.emissiveIntensity = smoothstep(0.05, 0.35, p) * 2.4;
        caseShadow.position.set(0, 0.005, 0.25);
        caseShadow.material.opacity = 0.52;

        const jumpStart = 0.12;
        const jp = THREE.MathUtils.clamp((p - jumpStart) / (1 - jumpStart), 0, 1);
        const hopArc =
          Math.sin(jp * Math.PI) * 0.35 * (1 - jp * 0.25) +
          Math.abs(Math.sin(jp * Math.PI * 2.5)) * 0.08 * (1 - jp);
        const charX = THREE.MathUtils.lerp(dropStandX, recoilEndX, easeOutCubic(jp));
        const charZ = THREE.MathUtils.lerp(0.25, recoilEndZ, easeOutCubic(jp));

        character.root.position.set(charX, hopArc, charZ);
        character.root.rotation.y = THREE.MathUtils.lerp(Math.PI / 2 - 0.25, 0.54, easeOutCubic(jp));

        const shockWave = Math.sin(Math.min(jp * 1.4, 1) * Math.PI);
        const landingDip = jp > 0.78 ? Math.sin(((jp - 0.78) / 0.22) * Math.PI) * 0.14 : 0;

        character.hips.position.y = 0.92 - landingDip;
        character.spine.rotation.set(-0.22 * shockWave + landingDip * 0.8, 0, 0);
        character.chest.rotation.set(-0.1 * shockWave, 0, 0);
        character.headGroup.rotation.set(-0.15 * shockWave, 0.08, 0);

        // Surprised wide-open eyelids & raised eyebrows!
        eyelidRotX = -0.68 - 0.18 * shockWave;
        browLift = 0.014 * shockWave;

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

        _camPos.set(THREE.MathUtils.lerp(-0.22, -0.08, jp), 1.45, mobileAspect ? 6.25 : 4.7);
        _camLook.set(THREE.MathUtils.lerp(-0.14, -0.08, jp), 0.78, 0.15);
      }

      // --- PHASE 5: Briefcase Shakes, Unlocks & Lid Opens Slowly With Glowing Light (4.2s -> 5.45s) ---
      else if (t < 5.45) {
        setPhase('opening');
        const p = (t - 4.2) / 1.25;

        character.root.position.set(recoilEndX, 0, recoilEndZ);
        character.root.rotation.y = 0.54;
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
        eyelidRotX = -0.76;
        browLift = 0.006;

        const shakeAmp = p < 0.28 ? Math.sin(p * 75) * 0.018 * (1 - p / 0.28) : 0;
        briefcase.root.position.set(shakeAmp, 0, 0.25);
        briefcase.root.rotation.set(0, 0.14, shakeAmp * 1.1);

        const latchP = smoothstep(0.18, 0.4, p);
        briefcase.leftLatch.rotation.x = -latchP * 1.1;
        briefcase.rightLatch.rotation.x = -latchP * 1.1;
        briefcase.leftLatch.position.y = 0.113 + latchP * 0.014;
        briefcase.rightLatch.position.y = 0.113 + latchP * 0.014;

        const openP = easeOutCubic(smoothstep(0.32, 1.0, p));
        briefcase.lidPivot.rotation.x = -openP * 1.92;

        // Extend brass hydraulic struts proportionally as lid opens
        briefcase.leftStrut.visible = openP > 0.06;
        briefcase.rightStrut.visible = openP > 0.06;
        briefcase.leftStrut.rotation.x = -openP * 0.56;
        briefcase.rightStrut.rotation.x = -openP * 0.56;
        briefcase.leftStrut.scale.y = 0.35 + openP * 0.65;
        briefcase.rightStrut.scale.y = 0.35 + openP * 0.65;

        briefcase.coreGlowMat.emissiveIntensity = openP * 4.2;
        briefcase.seamGlowMat.emissiveIntensity = 2.4 + openP * 2.5;
        briefcase.light.intensity = openP * 7.8;
        briefcase.beamMesh.visible = openP > 0.05;
        briefcase.beamMat.opacity = openP * 0.32;
        briefcase.particles.visible = openP > 0.1;
        (briefcase.particles.material as THREE.PointsMaterial).opacity = openP * 0.88;

        const camGlide = easeInOutCubic(p);
        _camPos.set(
          THREE.MathUtils.lerp(-0.08, 0, camGlide),
          THREE.MathUtils.lerp(1.45, 1.24, camGlide),
          THREE.MathUtils.lerp(mobileAspect ? 6.25 : 4.7, mobileAspect ? 5.15 : 3.85, camGlide)
        );
        _camLook.set(
          THREE.MathUtils.lerp(-0.08, 0, camGlide),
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

        character.root.position.set(recoilEndX, 0, recoilEndZ);
        character.root.rotation.y = 0.54;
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

        // Realistic natural eyelid blink
        const blinkCycle = t % 3.8;
        if (blinkCycle > 3.66 && blinkCycle < 3.79) {
          eyelidRotX = 0.18;
        }

        briefcase.root.position.set(0, 0, 0.25);
        briefcase.root.rotation.set(0, 0.14, 0);
        briefcase.leftLatch.rotation.x = -1.1;
        briefcase.rightLatch.rotation.x = -1.1;
        briefcase.leftLatch.position.y = 0.127;
        briefcase.rightLatch.position.y = 0.127;
        briefcase.lidPivot.rotation.x = -1.92;
        briefcase.leftStrut.visible = true;
        briefcase.rightStrut.visible = true;
        briefcase.leftStrut.rotation.x = -0.56;
        briefcase.rightStrut.rotation.x = -0.56;
        briefcase.leftStrut.scale.y = 1;
        briefcase.rightStrut.scale.y = 1;

        const pulse = reducedMotionRef.current ? 1 : 0.92 + Math.sin(t * 2.2) * 0.08;
        briefcase.coreGlowMat.emissiveIntensity = 4.2 * pulse;
        briefcase.seamGlowMat.emissiveIntensity = 4.2 * pulse;
        briefcase.light.intensity = 7.6 * pulse;
        briefcase.beamMesh.visible = true;
        briefcase.beamMat.opacity = (0.3 - settleP * 0.08) * pulse;
        briefcase.particles.visible = !reducedMotionRef.current;
        (briefcase.particles.material as THREE.PointsMaterial).opacity = 0.8;

        _camPos.set(0, 1.24, mobileAspect ? 5.15 : 3.85);
        _camLook.set(0, 0.72, 0.22);
      }

      // Apply articulated eyelid & eyebrow positions
      character.leftEyelid.rotation.x = eyelidRotX;
      character.rightEyelid.rotation.x = eyelidRotX;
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

      const parallaxMult = reducedMotionRef.current ? 0 : 1;
      pointer.x = THREE.MathUtils.damp(pointer.x, pointer.targetX * parallaxMult, 4.5, dt);
      pointer.y = THREE.MathUtils.damp(pointer.y, pointer.targetY * parallaxMult, 4.5, dt);

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPos.x + pointer.x, 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPos.y - pointer.y * 0.6, 5.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPos.z, 5.5, dt);
      camera.lookAt(_camLook);

      charShadow.position.set(character.root.position.x, 0.004, character.root.position.z);
      const jumpFade = THREE.MathUtils.clamp(1 - character.root.position.y * 1.1, 0.4, 1);
      charShadow.material.opacity = 0.54 * jumpFade;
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
      maps.dispose();
      vaultCoreTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full pointer-events-none select-none z-0"
      aria-hidden="true"
    />
  );
};
