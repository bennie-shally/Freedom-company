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

function createEtchedDialTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d4af5a';
  ctx.fillRect(0, 0, 1024, 128);

  // Precision milled vault dial graduations
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  for (let i = 0; i < 128; i++) {
    const x = i * 8;
    const major = i % 8 === 0;
    ctx.lineWidth = major ? 2.5 : 1;
    ctx.beginPath();
    ctx.moveTo(x, major ? 18 : 34);
    ctx.lineTo(x, major ? 110 : 94);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createCurrencyCoinTexture(symbol: string, accent: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.6, '#d4af5a');
  grad.addColorStop(1, '#854d0e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 112px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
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
  disposeTextures: () => void;
}

function buildFreedomCrest(maps: ProceduralMaps, maxAniso: number): CrestSculpture {
  const root = new THREE.Group();

  const dialTex = createEtchedDialTexture(maxAniso);
  const coinTextures = [
    createCurrencyCoinTexture('$', '#1d4ed8', maxAniso),
    createCurrencyCoinTexture('₱', '#059669', maxAniso),
    createCurrencyCoinTexture('€', '#2563eb', maxAniso),
    createCurrencyCoinTexture('£', '#7c3aed', maxAniso),
  ];

  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x0a101e,
    roughnessMap: maps.floorRoughness,
    roughness: 0.36,
    metalness: 0.58,
  });

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6be72,
    roughness: 0.16,
    metalness: 0.96,
    anisotropy: 0.78,
  });

  const dialRingMat = new THREE.MeshPhysicalMaterial({
    map: dialTex,
    roughness: 0.22,
    metalness: 0.92,
    anisotropy: 0.65,
  });

  const cobaltGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.48,
  });

  const pedestalGlowMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x3b82f6,
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.55,
  });

  // Sculpted LatheGeometry architectural marble/brass pedestal
  const plinthProfile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.76, 0),
    new THREE.Vector2(0.74, 0.08),
    new THREE.Vector2(0.64, 0.11),
    new THREE.Vector2(0.62, 0.14),
    new THREE.Vector2(0.51, 0.24),
    new THREE.Vector2(0.55, 0.28),
    new THREE.Vector2(0.49, 0.3),
    new THREE.Vector2(0.01, 0.3),
  ];
  const plinth = new THREE.Mesh(new THREE.LatheGeometry(plinthProfile, 48), pedestalMat);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.014, 14, 64), goldMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 0.285;
  root.add(trimRing);

  const glowDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.016, 48), pedestalGlowMat);
  glowDisc.position.y = 0.296;
  root.add(glowDisc);

  // Floating Crest & Monogram Group
  const monogramGroup = new THREE.Group();
  monogramGroup.position.y = 1.08;
  root.add(monogramGroup);

  // High-precision beveled 18k gold "F" Monogram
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
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 5,
  });
  fGeo.center();
  const fMesh = new THREE.Mesh(fGeo, goldMat);
  fMesh.castShadow = true;
  monogramGroup.add(fMesh);

  // Faceted sapphire medallion shield behind "F"
  const hexShape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(a) * 0.34;
    const y = Math.sin(a) * 0.41;
    if (i === 0) hexShape.moveTo(x, y);
    else hexShape.lineTo(x, y);
  }
  hexShape.closePath();
  const shieldGeo = new THREE.ExtrudeGeometry(hexShape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  shieldGeo.center();
  const shieldMesh = new THREE.Mesh(shieldGeo, cobaltGlassMat);
  shieldMesh.position.z = -0.06;
  monogramGroup.add(shieldMesh);

  // Dual Etched Gyroscope Orbital Rings
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.022, 18, 72), dialRingMat);
  outerRing.castShadow = true;
  monogramGroup.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.015, 16, 64), pedestalGlowMat);
  monogramGroup.add(innerRing);

  // 4 Sculpted Global Currency Medallions (USD, PHP, EUR, GBP)
  const orbitNodes = new THREE.Group();
  monogramGroup.add(orbitNodes);
  const coinGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.016, 28);
  coinGeo.rotateX(Math.PI / 2);

  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const coinMat = new THREE.MeshPhysicalMaterial({
      map: coinTextures[i],
      roughness: 0.22,
      metalness: 0.85,
      clearcoat: 0.6,
    });
    const coin = new THREE.Mesh(coinGeo, coinMat);
    coin.position.set(Math.cos(angle) * 0.8, Math.sin(angle) * 0.16, Math.sin(angle) * 0.8);
    coin.castShadow = true;
    orbitNodes.add(coin);
  }

  // Volumetric Upward Atrium Light Beam
  const beamGeo = new THREE.CylinderGeometry(0.84, 0.34, 3.2, 36, 1, true);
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
  beamMesh.position.y = 0.3;
  root.add(beamMesh);

  const coreLight = new THREE.PointLight(0x60a5fa, 0, 8.5, 1.5);
  coreLight.position.set(0, 1.18, 0.42);
  root.add(coreLight);

  // Floating Golden/Cobalt Atrium Dust Particles
  const count = 88;
  const particlePos = new Float32Array(count * 3);
  const particleVel = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const rad = 0.35 + Math.random() * 1.45;
    const th = Math.random() * Math.PI * 2;
    particlePos[i * 3] = Math.cos(th) * rad;
    particlePos[i * 3 + 1] = 0.28 + Math.random() * 2.4;
    particlePos[i * 3 + 2] = Math.sin(th) * rad;
    particleVel[i] = 0.18 + Math.random() * 0.38;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
  const pMat = new THREE.PointsMaterial({
    map: maps.sparkle,
    color: 0xfde68a,
    size: 0.058,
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
    disposeTextures: () => {
      dialTex.dispose();
      coinTextures.forEach((t) => t.dispose());
    },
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
    renderer.toneMappingExposure = 1.2;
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
    // Distant fog only — keeps ambassador & sculpted crest sharp
    scene.fog = new THREE.Fog(0x060a13, 10, 28);

    const aspect =
      (mount.clientWidth || window.innerWidth) / Math.max(mount.clientHeight || window.innerHeight, 1);
    const camera = new THREE.PerspectiveCamera(aspect < 0.8 ? 48 : 39, aspect, 0.1, 65);
    camera.position.set(0, 1.5, aspect < 0.8 ? 7.2 : 5.8);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.03);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Studio Lighting + Softboxes
    const hemiLight = new THREE.HemisphereLight(0xc7e0ff, 0x090d16, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffeacc, 2.45);
    keyLight.position.set(3.8, 6.2, 4.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = isSoftwareGl ? 1024 : 2048;
    keyLight.shadow.mapSize.height = isSoftwareGl ? 1024 : 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 18;
    const sd = 4.2;
    keyLight.shadow.camera.left = -sd;
    keyLight.shadow.camera.right = sd;
    keyLight.shadow.camera.top = sd;
    keyLight.shadow.camera.bottom = -sd;
    keyLight.shadow.bias = -0.00035;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x10b981, 1.45);
    rimLight.position.set(-4.5, 3.6, -4.0);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const overheadSoftbox = new THREE.RectAreaLight(0xf1f5f9, 2.2, 3.6, 1.3);
      overheadSoftbox.position.set(0, 4.1, 1.1);
      overheadSoftbox.lookAt(0, 1.0, -0.2);
      scene.add(overheadSoftbox);

      const emeraldFill = new THREE.RectAreaLight(0x34d399, 1.5, 1.5, 2.8);
      emeraldFill.position.set(3.4, 1.8, 1.6);
      emeraldFill.lookAt(0, 1.0, 0);
      scene.add(emeraldFill);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const maps = createStudioTextures(maxAniso);

    // Polished Nero Marquina Marble Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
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

    // Illuminated Atrium Pathway Strips leading to pedestal
    const pathStripMats: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < 6; i++) {
      const stripMat = new THREE.MeshStandardMaterial({
        color: 0xe6be72,
        emissive: 0xe6be72,
        emissiveIntensity: 0,
        roughness: 0.22,
        metalness: 0.88,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      pathStripMats.push(stripMat);

      const zPos = 4.0 - i * 0.7;
      const stripGeo = new THREE.CapsuleGeometry(0.018, 0.36, 4, 8);
      stripGeo.rotateX(Math.PI / 2);

      const leftStrip = new THREE.Mesh(stripGeo, stripMat);
      leftStrip.position.set(-0.92, 0.005, zPos);
      scene.add(leftStrip);

      const rightStrip = new THREE.Mesh(stripGeo, stripMat);
      rightStrip.position.set(0.92, 0.005, zPos);
      scene.add(rightStrip);
    }

    // Sculpted Architectural Rotunda Columns + Luminous Crown Halo
    const colMat = new THREE.MeshStandardMaterial({ color: 0x0b1222, roughness: 0.36, metalness: 0.52 });
    const colTrimMat = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x2563eb,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.85,
    });
    const plinthGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.24, 24);
    const shaftGeo = new THREE.CylinderGeometry(0.24, 0.27, 6.8, 24);
    [-4.2, -2.1, 2.1, 4.2].forEach((px, idx) => {
      const z = -3.6 - (idx % 2) * 0.65;
      const plinth = new THREE.Mesh(plinthGeo, colMat);
      plinth.position.set(px, 0.12, z);
      scene.add(plinth);

      const col = new THREE.Mesh(shaftGeo, colMat);
      col.position.set(px, 3.6, z);
      scene.add(col);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 5.8, 0.032), colTrimMat);
      trim.position.set(px, 2.9, z + 0.26);
      scene.add(trim);
    });

    const overheadHalo = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.024, 12, 72),
      new THREE.MeshStandardMaterial({
        color: 0xe6be72,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.85,
      })
    );
    overheadHalo.rotation.x = Math.PI / 2;
    overheadHalo.position.set(0, 3.8, -0.5);
    scene.add(overheadHalo);

    const crest = buildFreedomCrest(maps, maxAniso);
    crest.root.position.set(0, 0, -0.35);
    scene.add(crest.root);

    const host = buildSculptedExecutive(maps, {
      suitColor: 0x142038,
      lapelColor: 0x0d1526,
      tieColor: 0x059669,
      tieSheenColor: 0x6ee7b7,
      includeLapelPin: true,
    });
    scene.add(host.root);

    const hostShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.86),
      new THREE.MeshBasicMaterial({
        map: maps.shadowDisc,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    );
    hostShadow.rotation.x = -Math.PI / 2;
    hostShadow.position.y = 0.004;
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
      camera.fov = newAspect < 0.8 ? 48 : 39;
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

      if (countryPulseRef.current > 0) {
        countryPulseRef.current = Math.max(0, countryPulseRef.current - dt * 1.8);
      }
      const countryPulse = countryPulseRef.current;

      pathStripMats.forEach((mat, idx) => {
        const trigger = idx * 0.16;
        const lit = smoothstep(trigger, trigger + 0.45, t);
        mat.emissiveIntensity = lit * (0.75 + countryPulse * 1.1);
      });

      const hostFinalX = mobileAspect ? 0.9 : 1.24;
      const hostStartX = mobileAspect ? 2.35 : 3.1;

      let eyelidRotX = -0.68;

      // --- PHASE 1: Grand Atrium Arrival (0.0s -> 1.35s) ---
      if (t < 1.35) {
        setPhase('arrival');
        const p = easeOutCubic(t / 1.35);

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
        host.leftAnkle.rotation.x = -swingL * 0.3;
        host.rightAnkle.rotation.x = -swingR * 0.3;
        host.leftShoulder.rotation.set(swingR * 0.5, 0, -0.08);
        host.leftElbow.rotation.x = -0.2;
        host.rightShoulder.rotation.set(swingL * 0.5, 0, 0.08);
        host.rightElbow.rotation.x = -0.2;

        crest.monogramGroup.position.y = 0.74;
        crest.monogramGroup.scale.setScalar(0.75);
        crest.monogramGroup.rotation.y = -0.6 + p * 0.3;
        crest.pedestalGlowMat.emissiveIntensity = p * 0.8;
        crest.coreLight.intensity = p * 1.6;
        crest.beamMat.opacity = 0;

        _camPos.set(
          0,
          THREE.MathUtils.lerp(1.72, 1.38, p),
          THREE.MathUtils.lerp(mobileAspect ? 7.2 : 6.1, mobileAspect ? 5.65 : 4.5, p)
        );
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
        host.leftAnkle.rotation.x = -0.02;
        host.rightAnkle.rotation.x = -0.02;

        host.spine.rotation.set(bowCurve * 0.14, 0, 0);
        host.headGroup.rotation.set(bowCurve * 0.22, 0.15, 0);

        host.rightShoulder.rotation.set(-0.72 * Math.sin(Math.min(p * 1.4, 1) * Math.PI * 0.5), 0, -0.35);
        host.rightElbow.rotation.x = -1.35 * Math.sin(Math.min(p * 1.4, 1) * Math.PI * 0.5);

        host.leftShoulder.rotation.set(-0.78 * inviteSweep, -0.35 * inviteSweep, -0.55 * inviteSweep);
        host.leftElbow.rotation.x = -0.32;

        crest.monogramGroup.position.y = THREE.MathUtils.lerp(0.74, 1.18, inviteSweep);
        crest.monogramGroup.scale.setScalar(THREE.MathUtils.lerp(0.75, 1.0, inviteSweep));
        crest.monogramGroup.rotation.y = THREE.MathUtils.lerp(-0.3, 0.15, inviteSweep);
        crest.outerRing.rotation.x = inviteSweep * 0.55;
        crest.innerRing.rotation.y = inviteSweep * 0.9;
        crest.pedestalGlowMat.emissiveIntensity = 0.8 + inviteSweep * 2.4;
        crest.coreLight.intensity = 1.6 + inviteSweep * 4.5;
        crest.beamMat.opacity = inviteSweep * 0.2;
        (crest.particles.material as THREE.PointsMaterial).opacity = inviteSweep * 0.72;

        _camPos.set(0, 1.38, mobileAspect ? 5.65 : 4.5);
        _camLook.set(0.12 * (1 - inviteSweep), 1.05, -0.3);
      }

      // --- PHASE 3: Crest Awakening & "Welcome to Freedom Company" Title (2.55s -> 3.9s) ---
      else if (t < 3.9) {
        setPhase('crest');
        const p = (t - 2.55) / 1.35;
        const riseP = easeOutCubic(p);

        host.root.position.set(THREE.MathUtils.lerp(hostFinalX, hostFinalX + 0.24, riseP), 0, 0.18);
        host.root.rotation.y = -0.45;
        host.hips.position.y = 0.92 + Math.sin(t * 2) * 0.005;
        host.spine.rotation.set(0, 0, 0);
        host.headGroup.rotation.set(0.04, 0.12, 0);
        host.rightShoulder.rotation.set(-0.25 * (1 - riseP), 0, 0.12);
        host.rightElbow.rotation.x = -0.35;
        host.leftShoulder.rotation.set(-0.78 + riseP * 0.45, -0.35 * (1 - riseP), -0.55 + riseP * 0.35);
        host.leftElbow.rotation.x = -0.28;

        crest.monogramGroup.position.y = THREE.MathUtils.lerp(1.18, 1.5, riseP);
        crest.monogramGroup.scale.setScalar(1.0 + Math.sin(p * Math.PI) * 0.08);
        crest.monogramGroup.rotation.y = 0.15 + riseP * Math.PI * 2;
        crest.outerRing.rotation.x = 0.55 + t * 0.7;
        crest.outerRing.rotation.z = t * 0.4;
        crest.innerRing.rotation.y = t * 1.1;
        crest.orbitNodes.rotation.y = t * 0.85;

        crest.pedestalGlowMat.emissiveIntensity = 3.2 + Math.sin(p * Math.PI) * 1.8;
        crest.coreLight.intensity = 6.2 + Math.sin(p * Math.PI) * 2.5;
        crest.beamMat.opacity = 0.25;
        (crest.particles.material as THREE.PointsMaterial).opacity = 0.86;

        _camPos.set(
          0,
          THREE.MathUtils.lerp(1.38, 1.52, riseP),
          THREE.MathUtils.lerp(mobileAspect ? 5.65 : 4.5, mobileAspect ? 6.25 : 4.95, riseP)
        );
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

        host.root.position.set(hostFinalX + 0.24, 0, 0.18);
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

        // Articulated natural blink
        const blinkCycle = t % 4.1;
        if (blinkCycle > 3.96 && blinkCycle < 4.08) {
          eyelidRotX = 0.18;
        }

        const targetY = THREE.MathUtils.lerp(1.5, mobileAspect ? 2.15 : 1.95, settleP);
        crest.monogramGroup.position.y =
          targetY + (reducedMotionRef.current ? 0 : Math.sin(t * 1.6) * 0.045);
        crest.monogramGroup.scale.setScalar(1 + countryPulse * 0.08);
        crest.monogramGroup.rotation.y = reducedMotionRef.current ? 0.2 : t * 0.42;
        crest.outerRing.rotation.x = 0.55 + (reducedMotionRef.current ? 0 : t * 0.55);
        crest.outerRing.rotation.z = reducedMotionRef.current ? 0.2 : t * 0.3;
        crest.innerRing.rotation.y = reducedMotionRef.current ? 0.4 : t * 0.85;
        crest.orbitNodes.rotation.y = reducedMotionRef.current ? 0 : t * 0.65;

        const glowPulse =
          (reducedMotionRef.current ? 1 : 0.9 + Math.sin(t * 2) * 0.1) + countryPulse * 1.2;
        crest.pedestalGlowMat.emissiveIntensity = 2.8 * glowPulse;
        crest.coreLight.intensity = 5.8 * glowPulse;
        crest.beamMat.opacity = 0.18 * glowPulse;
        (crest.particles.material as THREE.PointsMaterial).opacity = reducedMotionRef.current ? 0 : 0.76;

        _camPos.set(0, THREE.MathUtils.lerp(1.52, 1.64, settleP), mobileAspect ? 6.35 : 5.05);
        _camLook.set(0, THREE.MathUtils.lerp(1.2, 1.32, settleP), -0.35);
      }

      // Keep currency medallions upright & facing camera smoothly
      crest.orbitNodes.children.forEach((coin) => {
        coin.rotation.y = -crest.orbitNodes.rotation.y - crest.monogramGroup.rotation.y;
      });

      host.leftEyelid.rotation.x = eyelidRotX;
      host.rightEyelid.rotation.x = eyelidRotX;

      if (!reducedMotionRef.current) {
        const pos = crest.particlePos;
        const vel = crest.particleVel;
        for (let i = 0; i < vel.length; i++) {
          pos[i * 3 + 1] += vel[i] * dt;
          if (pos[i * 3 + 1] > 2.85) {
            pos[i * 3 + 1] = 0.28;
          }
        }
        crest.particles.geometry.attributes.position.needsUpdate = true;
      }

      const pScale = reducedMotionRef.current ? 0 : 1;
      pointer.x = THREE.MathUtils.damp(pointer.x, pointer.targetX * pScale, 4.5, dt);
      pointer.y = THREE.MathUtils.damp(pointer.y, pointer.targetY * pScale, 4.5, dt);

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPos.x + pointer.x, 5.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPos.y - pointer.y * 0.5, 5.2, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPos.z, 5.2, dt);
      camera.lookAt(_camLook);

      hostShadow.position.set(host.root.position.x, 0.004, host.root.position.z);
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
      maps.dispose();
      crest.disposeTextures();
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
