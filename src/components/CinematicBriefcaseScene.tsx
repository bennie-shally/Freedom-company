/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type AnimationPhase =
  | 'walking'
  | 'placing'
  | 'jumping'
  | 'unlocking'
  | 'opening'
  | 'emerging'
  | 'ready';

interface CinematicBriefcaseSceneProps {
  reducedMotion: boolean;
  skipIntro: boolean;
  replayKey?: number;
  onPhaseChange?: (phase: AnimationPhase) => void;
  onWebGLFallback?: () => void;
}

// Fast, rhythmic, beat-synced pacing (~2.95s total)
const T_WALK_END = 0.78;
const T_RELEASE_CASE = 1.00;
const T_PLACE_END = 1.16;
const T_JUMP_END = 1.84;
const T_UNLOCK_END = 2.12;
const T_OPEN_END = 2.58;
const T_EMERGE_END = 2.95;

// Minimalist centered stage coordinates matching reference composition
const START_X = -2.45;
const CENTER_X = -0.06;
const FINAL_CHAR_X = -0.58;
const FINAL_CHAR_Z = -0.04;
const CASE_FLOOR_X = 0.34;
const CASE_FLOOR_Z = 0.08;

// Solid Freedom Cobalt Blue background matching reference aesthetic
const STUDIO_BLUE = 0x3154e8;

function easeOutCubic(x: number): number {
  const c = Math.min(1, Math.max(0, x));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(x: number): number {
  const c = Math.min(1, Math.max(0, x));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function createGlowSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 3, 128, 128, 118);
  grad.addColorStop(0, 'rgba(255, 255, 245, 1)');
  grad.addColorStop(0.18, 'rgba(255, 232, 155, 0.95)');
  grad.addColorStop(0.46, 'rgba(245, 190, 72, 0.32)');
  grad.addColorStop(1, 'rgba(245, 190, 72, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle crisp 4-point star glint
  ctx.save();
  ctx.translate(128, 128);
  ctx.fillStyle = 'rgba(255, 254, 244, 0.92)';
  for (let a = 0; a < 2; a++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 5, 52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp 512x512 studio golden-white light beam with zero rectangular border cutoff.
 */
function createVerticalPlumeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const rad = ctx.createRadialGradient(256, 448, 12, 256, 250, 240);
  rad.addColorStop(0, 'rgba(255, 254, 238, 0.96)');
  rad.addColorStop(0.24, 'rgba(255, 236, 166, 0.66)');
  rad.addColorStop(0.58, 'rgba(255, 214, 118, 0.16)');
  rad.addColorStop(1, 'rgba(255, 214, 118, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 512, 512);

  // Softly feathered vertical core shaft (radial vertical falloff prevents any flat top bar)
  ctx.save();
  ctx.translate(256, 290);
  ctx.scale(0.32, 1.0);
  const shaft = ctx.createRadialGradient(0, 0, 8, 0, 0, 220);
  shaft.addColorStop(0, 'rgba(255, 254, 244, 0.58)');
  shaft.addColorStop(0.55, 'rgba(255, 244, 198, 0.22)');
  shaft.addColorStop(1, 'rgba(255, 244, 198, 0)');
  ctx.fillStyle = shaft;
  ctx.beginPath();
  ctx.arc(0, 0, 220, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const vMask = ctx.createLinearGradient(0, 0, 0, 512);
  vMask.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vMask.addColorStop(0.28, 'rgba(0, 0, 0, 0.72)');
  vMask.addColorStop(0.55, 'rgba(0, 0, 0, 1)');
  vMask.addColorStop(0.92, 'rgba(0, 0, 0, 1)');
  vMask.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = vMask;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(10, 20, 68, 0.42)');
  grad.addColorStop(0.5, 'rgba(10, 20, 68, 0.18)');
  grad.addColorStop(1, 'rgba(10, 20, 68, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export const CinematicBriefcaseScene: React.FC<CinematicBriefcaseSceneProps> = ({
  reducedMotion,
  skipIntro,
  replayKey = 0,
  onPhaseChange,
  onWebGLFallback,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef(skipIntro);
  const reducedRef = useRef(reducedMotion);
  const onPhaseRef = useRef(onPhaseChange);
  const onFallbackRef = useRef(onWebGLFallback);

  skipRef.current = skipIntro;
  reducedRef.current = reducedMotion;
  onPhaseRef.current = onPhaseChange;
  onFallbackRef.current = onWebGLFallback;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas');
      const gl =
        probe.getContext('webgl2') ||
        probe.getContext('webgl') ||
        probe.getContext('experimental-webgl');
      if (!gl) {
        onFallbackRef.current?.();
        return;
      }
      const webgl = gl as WebGLRenderingContext;
      const debugInfo = webgl.getExtension('WEBGL_debug_renderer_info');
      const rendererName = debugInfo
        ? String(webgl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '')
        : '';
      if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName)) {
        isSoftwareGl = true;
      }
    } catch {
      onFallbackRef.current?.();
      return;
    }

    const isMobileInit = window.innerWidth < 1024;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      onFallbackRef.current?.();
      return;
    }

    // Crisp Retina resolution on mobile & desktop without bogging down software GL
    const dprCap = isSoftwareGl ? 1.5 : 2.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    const useDynamicShadowMap = !isSoftwareGl;
    renderer.shadowMap.enabled = useDynamicShadowMap;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(STUDIO_BLUE);

    const camera = new THREE.PerspectiveCamera(
      isMobileInit ? 40 : 33,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      30
    );

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.78;

    // Clean invisible shadow-catcher floor plane (preserves pure solid blue backdrop)
    const shadowPlaneGeo = new THREE.PlaneGeometry(18, 18);
    const shadowPlaneMat = new THREE.ShadowMaterial({
      color: 0x09133d,
      opacity: 0.24,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0;
    shadowPlane.receiveShadow = useDynamicShadowMap;
    scene.add(shadowPlane);

    // Crisp 3-point Pixar-style studio lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x3b5ef0, 1.32);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.25);
    keyLight.position.set(2.5, 5.2, 4.2);
    if (useDynamicShadowMap) {
      keyLight.castShadow = true;
      const smSize = isMobileInit ? 512 : 1024;
      keyLight.shadow.mapSize.set(smSize, smSize);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.camera.left = -3.6;
      keyLight.shadow.camera.right = 3.6;
      keyLight.shadow.camera.top = 3.6;
      keyLight.shadow.camera.bottom = -1.5;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0edff, 0.95);
    rimLight.position.set(-3.4, 3.2, -3.2);
    scene.add(rimLight);

    // Soft radial contact shadow discs (guarantees grounded shadow even when ShadowMap is disabled)
    const contactShadowTex = createContactShadowTexture();
    const discGeo = new THREE.PlaneGeometry(0.76, 0.62);
    const discMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const charShadowDisc = new THREE.Mesh(discGeo, discMat);
    charShadowDisc.rotation.x = -Math.PI / 2;
    charShadowDisc.position.set(START_X, 0.004, 0);
    scene.add(charShadowDisc);

    const caseShadowDisc = new THREE.Mesh(discGeo, discMat);
    caseShadowDisc.rotation.x = -Math.PI / 2;
    caseShadowDisc.scale.set(0.68, 0.56, 1);
    caseShadowDisc.position.set(CASE_FLOOR_X, 0.004, CASE_FLOOR_Z);
    caseShadowDisc.visible = false;
    scene.add(caseShadowDisc);

    // Soft feathered golden-white light plume & particles (zero sharp cone edges)
    const glowSpriteTex = createGlowSpriteTexture();
    const plumeTex = createVerticalPlumeTexture();
    const fxGeos: THREE.BufferGeometry[] = [shadowPlaneGeo, discGeo];
    const fxMats: THREE.Material[] = [shadowPlaneMat, discMat];

    const plumeGeo = new THREE.PlaneGeometry(0.88, 1.28);
    const plumeMat = new THREE.MeshBasicMaterial({
      map: plumeTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    fxGeos.push(plumeGeo);
    fxMats.push(plumeMat);
    const plumeMeshA = new THREE.Mesh(plumeGeo, plumeMat);
    plumeMeshA.position.set(0, 0.66, 0.04);
    const plumeMeshB = new THREE.Mesh(plumeGeo, plumeMat);
    plumeMeshB.position.set(0, 0.66, 0.04);
    plumeMeshB.rotation.y = Math.PI / 2;

    const pointLight = new THREE.PointLight(0xfff0be, 0, 5.5, 1.6);
    pointLight.position.set(0, 0.22, 0.04);

    const pCount = 28;
    const particlePositions = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 0.30;
      particlePositions[i * 3 + 1] = 0.10 + Math.random() * 1.1;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 0.22;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const pMat = new THREE.PointsMaterial({
      map: glowSpriteTex,
      size: 0.075,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    fxGeos.push(pGeo);
    fxMats.push(pMat);
    const particles = new THREE.Points(pGeo, pMat);

    // Scene state variables populated once GLBs finish loading
    let isDisposed = false;
    let contextLost = false;
    let rafId = 0;
    let assetsReady = false;
    let isMobile = isMobileInit;

    let execScene: THREE.Object3D | null = null;
    let caseScene: THREE.Object3D | null = null;
    let caseBody: THREE.Object3D | null = null;
    let lidPivot: THREE.Object3D | null = null;
    let claspLatch: THREE.Object3D | null = null;
    let glowPlateMat: THREE.MeshStandardMaterial | null = null;
    let rightHandSocket: THREE.Object3D | null = null;

    let leftBrow: THREE.Object3D | null = null;
    let rightBrow: THREE.Object3D | null = null;
    let leftEyelid: THREE.Object3D | null = null;
    let rightEyelid: THREE.Object3D | null = null;
    let mouthClosed: THREE.Object3D | null = null;
    let mouthSurprised: THREE.Object3D | null = null;

    let mixer: THREE.AnimationMixer | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    let placeAction: THREE.AnimationAction | null = null;
    let jumpAction: THREE.AnimationAction | null = null;
    let idleAction: THREE.AnimationAction | null = null;
    let activeAction: THREE.AnimationAction | null = null;

    let briefcaseInHand = true;
    let elapsed = 0;
    let currentPhase: AnimationPhase = 'walking';
    let lastTime = performance.now();
    let blinkTimer = 1.4;

    const _camPos = new THREE.Vector3();
    const _camLook = new THREE.Vector3();
    const _curCamPos = new THREE.Vector3(isMobile ? -0.82 : -0.88, 1.18, isMobile ? 4.30 : 3.68);
    const _curCamLook = new THREE.Vector3(-0.76, 0.86, 0);

    const setPhase = (next: AnimationPhase) => {
      if (currentPhase !== next) {
        currentPhase = next;
        onPhaseRef.current?.(next);
      }
    };

    const setSurpriseAmount = (amount: number) => {
      const a = THREE.MathUtils.clamp(amount, 0, 1);
      if (leftBrow && rightBrow) {
        leftBrow.position.y = 0.056 + a * 0.022;
        rightBrow.position.y = 0.056 + a * 0.022;
        leftBrow.rotation.z = 0.06 + a * 0.25;
        rightBrow.rotation.z = -0.06 - a * 0.25;
      }
      if (mouthSurprised && mouthClosed) {
        if (a > 0.08) {
          mouthSurprised.visible = true;
          mouthSurprised.scale.set(0.55 + a * 0.65, 0.35 + a * 0.95, 0.85);
          mouthClosed.visible = a < 0.2;
        } else {
          mouthSurprised.visible = false;
          mouthClosed.visible = true;
        }
      }
    };

    const setBlinkAmount = (amount: number) => {
      const b = THREE.MathUtils.clamp(amount, 0, 1);
      const sy = 0.18 + b * 1.45;
      if (leftEyelid) leftEyelid.scale.y = sy;
      if (rightEyelid) rightEyelid.scale.y = sy;
    };

    const switchAction = (next: THREE.AnimationAction | null, fadeSec: number) => {
      if (!next || activeAction === next) return;
      next.reset();
      next.enabled = true;
      next.play();
      activeAction?.crossFadeTo(next, fadeSec, false);
      activeAction = next;
    };

    const attachCaseToHand = () => {
      if (!caseScene || !rightHandSocket) return;
      briefcaseInHand = true;
      rightHandSocket.add(caseScene);
      caseScene.position.set(0.14, -0.04, 0);
      caseScene.rotation.set(0, -Math.PI / 2, 0);
      caseShadowDisc.visible = false;
    };

    const releaseCaseToFloor = () => {
      if (!briefcaseInHand || !caseScene) return;
      briefcaseInHand = false;
      scene.add(caseScene);
      caseScene.position.set(CASE_FLOOR_X, 0, CASE_FLOOR_Z);
      caseScene.rotation.set(0, -0.16, 0);
      caseShadowDisc.visible = true;
    };

    const snapToSettled = () => {
      if (!assetsReady || !execScene || !caseScene || !mixer) return;
      elapsed = T_EMERGE_END + 0.25;
      releaseCaseToFloor();
      switchAction(idleAction, 0.01);
      mixer.update(0.016);

      execScene.position.set(FINAL_CHAR_X, 0, FINAL_CHAR_Z);
      execScene.rotation.set(0, 0.38, 0);
      charShadowDisc.position.set(FINAL_CHAR_X, 0.004, FINAL_CHAR_Z);
      setSurpriseAmount(0.62);
      setBlinkAmount(0);

      if (caseBody) {
        caseBody.position.set(0, 0, 0);
        caseBody.rotation.set(0, 0, 0);
      }
      if (claspLatch) claspLatch.rotation.x = 0.95;
      if (lidPivot) lidPivot.rotation.x = -1.62;
      if (glowPlateMat) glowPlateMat.emissiveIntensity = 1.65;
      plumeMat.opacity = 0.58;
      pointLight.intensity = 2.6;
      pMat.opacity = 0.80;

      if (isMobile) {
        _curCamPos.set(-0.08, 1.24, 5.85);
        _curCamLook.set(-0.08, -0.02, 0.04);
      } else {
        _curCamPos.set(0.32, 1.18, 3.68);
        _curCamLook.set(0.32, 0.88, 0.0);
      }
      setPhase('ready');
    };

    // Load both GLB assets in parallel via GLTFLoader
    const loader = new GLTFLoader();
    Promise.all([
      loader.loadAsync('/models/executive.glb'),
      loader.loadAsync('/models/briefcase.glb'),
    ])
      .then(([execGltf, caseGltf]) => {
        if (isDisposed) return;

        execScene = execGltf.scene;
        execScene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = useDynamicShadowMap;
            obj.receiveShadow = useDynamicShadowMap;
            obj.frustumCulled = false;
          }
        });
        scene.add(execScene);

        rightHandSocket = execScene.getObjectByName('RightHandSocket') || null;
        leftBrow = execScene.getObjectByName('LeftBrow') || null;
        rightBrow = execScene.getObjectByName('RightBrow') || null;
        leftEyelid = execScene.getObjectByName('LeftEyelid') || null;
        rightEyelid = execScene.getObjectByName('RightEyelid') || null;
        mouthClosed = execScene.getObjectByName('MouthClosed') || null;
        mouthSurprised = execScene.getObjectByName('MouthSurprised') || null;

        caseScene = caseGltf.scene;
        caseScene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = useDynamicShadowMap;
            obj.receiveShadow = useDynamicShadowMap;
          }
        });
        caseBody = caseScene.getObjectByName('BriefcaseBody') || caseScene;
        lidPivot = caseScene.getObjectByName('LidPivot') || null;
        claspLatch = caseScene.getObjectByName('ClaspLatch') || null;
        const glowMesh = caseScene.getObjectByName('GlowPlate') as THREE.Mesh | undefined;
        if (glowMesh && (glowMesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          glowPlateMat = glowMesh.material as THREE.MeshStandardMaterial;
        }

        caseBody.add(plumeMeshA);
        caseBody.add(plumeMeshB);
        caseBody.add(pointLight);
        caseBody.add(particles);

        mixer = new THREE.AnimationMixer(execScene);
        const clipWalk = THREE.AnimationClip.findByName(execGltf.animations, 'walk');
        const clipPlace = THREE.AnimationClip.findByName(execGltf.animations, 'place');
        const clipJump = THREE.AnimationClip.findByName(execGltf.animations, 'jumpBack');
        const clipIdle = THREE.AnimationClip.findByName(execGltf.animations, 'amazedIdle');

        if (clipWalk) walkAction = mixer.clipAction(clipWalk);
        if (clipPlace) {
          placeAction = mixer.clipAction(clipPlace);
          placeAction.setLoop(THREE.LoopOnce, 1);
          placeAction.clampWhenFinished = true;
        }
        if (clipJump) {
          jumpAction = mixer.clipAction(clipJump);
          jumpAction.setLoop(THREE.LoopOnce, 1);
          jumpAction.clampWhenFinished = true;
        }
        if (clipIdle) idleAction = mixer.clipAction(clipIdle);

        attachCaseToHand();
        if (walkAction) {
          activeAction = walkAction;
          walkAction.play();
        }

        assetsReady = true;
        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }
        lastTime = performance.now();

        if (reducedRef.current || skipRef.current) {
          snapToSettled();
        } else {
          onPhaseRef.current?.('walking');
        }
      })
      .catch(() => {
        if (!isDisposed) onFallbackRef.current?.();
      });

    // Resize, visibility, and context loss handling
    const handleResize = () => {
      if (!container || isDisposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      isMobile = w < 1024;
      camera.fov = isMobile ? 40 : 33;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.5 : 2.5));
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      cancelAnimationFrame(rafId);
      onFallbackRef.current?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const renderLoop = (now: number) => {
      if (isDisposed || contextLost) return;
      rafId = requestAnimationFrame(renderLoop);

      if (document.hidden) return;

      if (!assetsReady || !execScene || !caseScene || !mixer) {
        renderer.render(scene, camera);
        return;
      }

      const rawDt = Math.min((now - lastTime) / 1000, isSoftwareGl ? 0.22 : 0.08);
      lastTime = now;

      if ((skipRef.current || reducedRef.current) && currentPhase !== 'ready') {
        snapToSettled();
      } else if (!skipRef.current && !reducedRef.current) {
        elapsed += rawDt;
      }

      mixer.update(rawDt);

      // Natural blinking
      blinkTimer -= rawDt;
      if (blinkTimer <= 0) {
        if (blinkTimer > -0.14) {
          setBlinkAmount(Math.sin(((-blinkTimer) / 0.14) * Math.PI));
        } else {
          setBlinkAmount(0);
          blinkTimer = 2.4 + Math.random() * 2.0;
        }
      }

      let shakeX = 0;
      let shakeY = 0;

      if (elapsed < T_WALK_END) {
        // Fast brisk walk from left to center
        setPhase('walking');
        switchAction(walkAction, 0.10);
        const u = easeInOutCubic(elapsed / T_WALK_END);
        execScene.position.set(
          THREE.MathUtils.lerp(START_X, CENTER_X, u),
          0,
          THREE.MathUtils.lerp(0.06, 0.02, u)
        );
        execScene.rotation.y = Math.PI / 2 - u * 0.35;
        charShadowDisc.position.set(execScene.position.x, 0.004, execScene.position.z);
        charShadowDisc.scale.setScalar(1);
        setSurpriseAmount(0);

        _camPos.set(execScene.position.x * 0.42, 1.18, isMobile ? 4.35 : 3.68);
        _camLook.set(execScene.position.x * 0.65 + 0.12, 0.86, 0);
      } else if (elapsed < T_PLACE_END) {
        // Snappy crouch & place brown briefcase on floor
        setPhase('placing');
        switchAction(placeAction, 0.08);
        const u = easeInOutCubic((elapsed - T_WALK_END) / (T_PLACE_END - T_WALK_END));
        execScene.position.set(CENTER_X, 0, 0.02);
        execScene.rotation.y = THREE.MathUtils.lerp(Math.PI / 2 - 0.35, 0.42, u);
        charShadowDisc.position.set(CENTER_X, 0.004, 0.02);
        charShadowDisc.scale.setScalar(1);
        setSurpriseAmount(0);

        if (elapsed >= T_RELEASE_CASE && briefcaseInHand) {
          releaseCaseToFloor();
        }

        _camPos.set(0.02, 1.16, isMobile ? 4.25 : 3.55);
        _camLook.set(0.06, 0.74, 0.04);
      } else if (elapsed < T_JUMP_END) {
        // Fast explosive 360° backflip backwards in shock!
        setPhase('jumping');
        switchAction(jumpAction, 0.05);
        const u = (elapsed - T_PLACE_END) / (T_JUMP_END - T_PLACE_END);
        const stepEase = easeOutCubic(Math.min(1, u * 1.05));
        execScene.position.set(
          THREE.MathUtils.lerp(CENTER_X, FINAL_CHAR_X, stepEase),
          0,
          THREE.MathUtils.lerp(0.02, FINAL_CHAR_Z, stepEase)
        );
        execScene.rotation.y = THREE.MathUtils.lerp(0.42, 0.38, stepEase);
        charShadowDisc.position.set(execScene.position.x, 0.004, execScene.position.z);
        // Shrink ground shadow slightly at apex of backflip for crisp airborne height cue
        const airArc = Math.sin(Math.min(1, u) * Math.PI);
        charShadowDisc.scale.setScalar(1 - airArc * 0.40);
        setSurpriseAmount(easeOutCubic(Math.min(1, u * 3.0)));

        if (u > 0.74 && u < 0.96) {
          const decay = 1 - (u - 0.74) / 0.22;
          shakeX = Math.sin(u * 54) * 0.014 * decay;
          shakeY = Math.cos(u * 62) * 0.012 * decay;
        }

        _camPos.set(-0.08, 1.24, isMobile ? 4.65 : 3.85);
        _camLook.set(-0.08, 0.92, 0.02);
      } else if (elapsed < T_UNLOCK_END) {
        // Briefcase shakes crisply & front brass clasp unlocks
        setPhase('unlocking');
        switchAction(idleAction, 0.20);
        execScene.position.set(FINAL_CHAR_X, 0, FINAL_CHAR_Z);
        execScene.rotation.y = 0.38;
        charShadowDisc.position.set(FINAL_CHAR_X, 0.004, FINAL_CHAR_Z);
        charShadowDisc.scale.setScalar(1);
        setSurpriseAmount(0.84);

        const u = (elapsed - T_JUMP_END) / (T_UNLOCK_END - T_JUMP_END);
        const vib = u < 0.68 ? Math.sin(u * Math.PI) * 0.009 : 0;
        if (caseBody) {
          caseBody.position.set(
            Math.sin(elapsed * 66) * vib,
            Math.abs(Math.cos(elapsed * 80)) * vib * 0.4,
            Math.cos(elapsed * 58) * vib * 0.5
          );
          caseBody.rotation.z = Math.sin(elapsed * 56) * vib * 1.3;
        }
        if (u > 0.60) {
          const cl = easeOutCubic((u - 0.60) / 0.40);
          if (claspLatch) claspLatch.rotation.x = cl * 0.95;
          if (glowPlateMat) glowPlateMat.emissiveIntensity = cl * 1.1;
          pointLight.intensity = cl * 2.0;
        }

        _camPos.set(isMobile ? -0.10 : -0.05, 1.18, isMobile ? 4.45 : 3.65);
        _camLook.set(-0.08, 0.78, 0.04);
      } else if (elapsed < T_OPEN_END) {
        // Briefcase opens with crisp golden-white light beam
        setPhase('opening');
        switchAction(idleAction, 0.18);
        execScene.position.set(FINAL_CHAR_X, 0, FINAL_CHAR_Z);
        execScene.rotation.y = 0.38;
        charShadowDisc.position.set(FINAL_CHAR_X, 0.004, FINAL_CHAR_Z);
        charShadowDisc.scale.setScalar(1);
        setSurpriseAmount(0.72);

        const u = easeInOutCubic((elapsed - T_UNLOCK_END) / (T_OPEN_END - T_UNLOCK_END));
        if (caseBody) {
          caseBody.position.set(0, 0, 0);
          caseBody.rotation.set(0, 0, 0);
        }
        if (claspLatch) claspLatch.rotation.x = 0.95;
        if (lidPivot) lidPivot.rotation.x = -u * 1.62;

        const glowU = easeOutCubic(u);
        if (glowPlateMat) glowPlateMat.emissiveIntensity = 0.6 + glowU * 1.05;
        plumeMat.opacity = glowU * 0.58;
        plumeMeshA.scale.set(0.7 + glowU * 0.3, 0.4 + glowU * 0.6, 1);
        plumeMeshB.scale.set(0.7 + glowU * 0.3, 0.4 + glowU * 0.6, 1);
        pointLight.intensity = 0.9 + glowU * 1.7;
        pMat.opacity = glowU * 0.80;

        if (isMobile) {
          _camPos.set(-0.08, 1.22, 5.65);
          _camLook.set(-0.08, 0.06, 0.04);
        } else {
          _camPos.set(0.24, 1.18, 3.68);
          _camLook.set(0.24, 0.85, 0.02);
        }
      } else {
        // Login card emerges & businessman stays amazed beside open glowing briefcase
        setPhase(elapsed < T_EMERGE_END ? 'emerging' : 'ready');
        switchAction(idleAction, 0.18);
        execScene.position.set(FINAL_CHAR_X, 0, FINAL_CHAR_Z);
        execScene.rotation.y = 0.38;
        charShadowDisc.position.set(FINAL_CHAR_X, 0.004, FINAL_CHAR_Z);
        charShadowDisc.scale.setScalar(1);
        setSurpriseAmount(0.62);

        if (lidPivot) lidPivot.rotation.x = -1.62;
        const shimmer = 1 + Math.sin(elapsed * 2.2) * 0.08;
        if (glowPlateMat) glowPlateMat.emissiveIntensity = 1.65 * shimmer;
        plumeMat.opacity = 0.58 * shimmer;
        pointLight.intensity = 2.6 * shimmer;
        pMat.opacity = 0.80;

        if (isMobile) {
          _camPos.set(-0.08, 1.24, 5.85);
          _camLook.set(-0.08, -0.02, 0.04);
        } else {
          _camPos.set(0.32, 1.18, 3.68);
          _camLook.set(0.32, 0.88, 0.0);
        }
      }

      // Floating golden motes
      if (elapsed >= T_UNLOCK_END) {
        for (let i = 0; i < pCount; i++) {
          const idx = i * 3;
          particlePositions[idx + 1] += rawDt * (0.28 + (i % 5) * 0.04);
          particlePositions[idx] += Math.sin(elapsed * 2.1 + i) * rawDt * 0.04;
          if (particlePositions[idx + 1] > 1.35) {
            particlePositions[idx + 1] = 0.12;
            particlePositions[idx] = ((i * 73) % 100) / 100 * 0.30 - 0.15;
          }
        }
        pGeo.attributes.position.needsUpdate = true;
      }

      const alpha = 1 - Math.exp(-rawDt * 7.5);
      _curCamPos.lerp(_camPos, alpha);
      _curCamLook.lerp(_camLook, alpha);
      camera.position.set(_curCamPos.x + shakeX, _curCamPos.y + shakeY, _curCamPos.z);
      camera.lookAt(_curCamLook);

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(renderLoop);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      mixer?.stopAllAction();
      execScene?.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m?.dispose());
        }
      });
      caseScene?.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m?.dispose());
        }
      });
      fxGeos.forEach((g) => g.dispose());
      fxMats.forEach((m) => m.dispose());
      glowSpriteTex.dispose();
      plumeTex.dispose();
      contactShadowTex.dispose();
      roomEnv.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [replayKey]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
    />
  );
};
