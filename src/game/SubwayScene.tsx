import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  activateHoverboard,
  createInitialState,
  getUpgradedDurations,
  queueJump,
  queueLaneChange,
  queueRoll,
  setPhase,
  startNewRun,
  stepGame,
} from './engine';
import {
  applyBoardSkin,
  applyRunnerSkin,
  createBarrierModel,
  createCoinMesh,
  createGuardModel,
  createPowerupModel,
  createRampModel,
  createRunnerModel,
  createTrackChunk,
  createTrainModel,
  TRACK_CHUNK_LENGTH,
} from './models';
import { createProceduralTextures } from './textures';
import { SoundEngine } from './audio';
import {
  BOARD_SKINS,
  GamePhase,
  GameState,
  LANE_POSITIONS,
  RUNNER_SKINS,
  SavedProgress,
} from './types';

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  distance: number;
  runCoins: number;
  speed: number;
  hoverboardsStock: number;
  hoverboardTimer: number;
  magnetTimer: number;
  jetpackTimer: number;
  multiplierTimer: number;
  bootsTimer: number;
  stumbleTimer: number;
  deathReason: string;
}

export interface GameController {
  startRun: () => void;
  pauseRun: () => void;
  resumeRun: () => void;
  returnToTitle: () => void;
  triggerHoverboard: () => void;
  setMuted: (muted: boolean) => void;
  triggerLane: (delta: -1 | 1) => void;
  triggerJump: () => void;
  triggerRoll: () => void;
}

interface SubwaySceneProps {
  progress: SavedProgress;
  autostart: boolean;
  controllerRef: React.MutableRefObject<GameController | null>;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunFinished: (result: {
    score: number;
    coins: number;
    distance: number;
    hoverboardsRemaining: number;
  }) => void;
}

// Pre-allocated scratch objects (Zero GC inside render loop)
const _vec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export function SubwayScene({
  progress,
  autostart,
  controllerRef,
  onHudUpdate,
  onRunFinished,
}: SubwaySceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(progress);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onRunFinishedRef = useRef(onRunFinished);
  const autostartRef = useRef(autostart);

  progressRef.current = progress;
  onHudUpdateRef.current = onHudUpdate;
  onRunFinishedRef.current = onRunFinished;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: isSoftwareGl,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.tabIndex = 0;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x5d8fd1);
    scene.background = skyColor;
    scene.fog = new THREE.Fog(0x7aa4d6, 52, 155);

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.2, 220);

    // Mandatory studio environment map for crisp metallic reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Warm/cool 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0xa5d8ff, 0x334155, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d0, 2.1);
    sunLight.position.set(16, 28, 18);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 90;
    sunLight.shadow.camera.left = -24;
    sunLight.shadow.camera.right = 24;
    sunLight.shadow.camera.top = 24;
    sunLight.shadow.camera.bottom = -24;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.7);
    rimLight.position.set(-14, 12, -20);
    scene.add(rimLight);

    // Procedural Textures & Track Chunks
    const textures = createProceduralTextures(
      renderer.capabilities.getMaxAnisotropy(),
    );

    const CHUNK_COUNT = 6;
    const trackChunks: THREE.Group[] = [];
    for (let i = 0; i < CHUNK_COUNT; i++) {
      const chunk = createTrackChunk(textures, i);
      chunk.position.z = 12 - i * TRACK_CHUNK_LENGTH;
      scene.add(chunk);
      trackChunks.push(chunk);
    }

    // Distant horizon silhouette skyline backdrop
    const skylineGroup = new THREE.Group();
    const skylineMat = new THREE.MeshBasicMaterial({ color: 0x3a5a85 });
    for (let i = 0; i < 16; i++) {
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(6 + (i % 3) * 3, 24 + (i % 5) * 8, 6),
        skylineMat,
      );
      const angle = ((i - 7.5) / 8) * 1.1;
      tower.position.set(
        Math.sin(angle) * 58,
        (24 + (i % 5) * 8) * 0.5,
        -135 + Math.cos(angle) * 12,
      );
      skylineGroup.add(tower);
    }
    scene.add(skylineGroup);

    // Player & Guard Rigs + Contact Shadows
    const initialSkin =
      RUNNER_SKINS.find((s) => s.id === progressRef.current.selectedSkinId) ||
      RUNNER_SKINS[0];
    const initialBoard =
      BOARD_SKINS.find((b) => b.id === progressRef.current.selectedBoardId) ||
      BOARD_SKINS[0];

    const runnerRig = createRunnerModel(initialSkin, initialBoard);
    scene.add(runnerRig.root);

    const guardRig = createGuardModel();
    scene.add(guardRig.root);

    const shadowGeo = new THREE.CircleGeometry(0.62, 16);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const playerShadow = new THREE.Mesh(shadowGeo, shadowMat);
    playerShadow.position.y = 0.025;
    scene.add(playerShadow);

    const guardShadow = new THREE.Mesh(shadowGeo, shadowMat);
    guardShadow.position.y = 0.025;
    scene.add(guardShadow);

    // Pooled InstancedMesh Particle Ring Buffer (Zero GC)
    const PARTICLE_COUNT = 120;
    const particleGeo = new THREE.SphereGeometry(0.11, 6, 6);
    const particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const particleMesh = new THREE.InstancedMesh(
      particleGeo,
      particleMat,
      PARTICLE_COUNT,
    );
    particleMesh.frustumCulled = false;
    scene.add(particleMesh);

    const pPos = new Float32Array(PARTICLE_COUNT * 3);
    const pVel = new Float32Array(PARTICLE_COUNT * 3);
    const pLife = new Float32Array(PARTICLE_COUNT);
    const pMaxLife = new Float32Array(PARTICLE_COUNT);
    let pCursor = 0;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      pLife[i] = 0;
      pMaxLife[i] = 1;
      _scale.set(0, 0, 0);
      _mat4.compose(_vec3.set(0, -100, 0), _quat.identity(), _scale);
      particleMesh.setMatrixAt(i, _mat4);
      particleMesh.setColorAt(i, _color.setHex(0xfacc15));
    }
    particleMesh.instanceMatrix.needsUpdate = true;
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

    const spawnBurst = (
      x: number,
      y: number,
      z: number,
      count: number,
      hex: number,
      speedScale = 4.5,
    ) => {
      for (let i = 0; i < count; i++) {
        const idx = pCursor;
        pCursor = (pCursor + 1) % PARTICLE_COUNT;
        pPos[idx * 3] = x + (Math.random() - 0.5) * 0.4;
        pPos[idx * 3 + 1] = y + Math.random() * 0.4;
        pPos[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.4;
        pVel[idx * 3] = (Math.random() - 0.5) * speedScale;
        pVel[idx * 3 + 1] = 1.5 + Math.random() * speedScale;
        pVel[idx * 3 + 2] = (Math.random() - 0.5) * speedScale;
        pMaxLife[idx] = 0.35 + Math.random() * 0.3;
        pLife[idx] = pMaxLife[idx];
        particleMesh.setColorAt(idx, _color.setHex(hex));
      }
      if (particleMesh.instanceColor) {
        particleMesh.instanceColor.needsUpdate = true;
      }
    };

    // Dynamic Entity Mesh Maps (synced cleanly by entity ID)
    const obstacleMeshes = new Map<number, THREE.Group>();
    const coinMeshes = new Map<number, THREE.Group>();
    const powerupMeshes = new Map<number, THREE.Group>();

    const clearDynamicMeshes = () => {
      obstacleMeshes.forEach((m) => scene.remove(m));
      obstacleMeshes.clear();
      coinMeshes.forEach((m) => scene.remove(m));
      coinMeshes.clear();
      powerupMeshes.forEach((m) => scene.remove(m));
      powerupMeshes.clear();
    };

    // Audio
    const sound = new SoundEngine();
    sound.setMuted(progressRef.current.muted);

    const createTitleSceneState = (): GameState => {
      const s = createInitialState(progressRef.current.hoverboards);
      s.obstacles.push({
        id: 9001,
        kind: 'train_static',
        lane: -1,
        z: -8.5,
        length: 13.5,
        width: 2.25,
        height: 3.15,
        speed: 0,
        variant: 1,
        hit: false,
      });
      s.obstacles.push({
        id: 9002,
        kind: 'barrier_low',
        lane: 1,
        z: -11,
        length: 0.9,
        width: 2.15,
        height: 1.08,
        speed: 0,
        variant: 0,
        hit: false,
      });
      for (let i = 0; i < 5; i++) {
        s.coins.push({
          id: 9100 + i,
          lane: 0,
          x: 0,
          y: 0.75,
          z: -4.5 - i * 2.5,
          collected: false,
          magnetized: false,
        });
      }
      return s;
    };

    // Game Simulation State
    let gameState: GameState = autostartRef.current
      ? startNewRun(progressRef.current.hoverboards)
      : createTitleSceneState();
    document.body.dataset.state = gameState.phase;

    const emitHud = () => {
      const p = gameState.player;
      onHudUpdateRef.current({
        phase: gameState.phase,
        score: Math.floor(gameState.score),
        distance: Math.floor(gameState.distance),
        runCoins: gameState.runCoins,
        speed: Math.round(gameState.speed),
        hoverboardsStock: gameState.hoverboardsStock,
        hoverboardTimer: p.hoverboardTimer,
        magnetTimer: p.magnetTimer,
        jetpackTimer: p.jetpackTimer,
        multiplierTimer: p.multiplierTimer,
        bootsTimer: p.bootsTimer,
        stumbleTimer: p.stumbleTimer,
        deathReason: gameState.deathReason,
      });
    };

    const syncSkinAndBoard = () => {
      const skin =
        RUNNER_SKINS.find((s) => s.id === progressRef.current.selectedSkinId) ||
        RUNNER_SKINS[0];
      const board =
        BOARD_SKINS.find((b) => b.id === progressRef.current.selectedBoardId) ||
        BOARD_SKINS[0];
      applyRunnerSkin(runnerRig, skin);
      applyBoardSkin(runnerRig, board);
    };

    const triggerStart = () => {
      clearDynamicMeshes();
      syncSkinAndBoard();
      gameState = startNewRun(progressRef.current.hoverboards);
      document.body.dataset.state = 'playing';
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      renderer.domElement.focus();
      emitHud();
    };

    const triggerPause = () => {
      if (gameState.phase !== 'playing') return;
      setPhase(gameState, 'paused');
      document.body.dataset.state = 'paused';
      emitHud();
    };

    const triggerResume = () => {
      if (gameState.phase !== 'paused') return;
      setPhase(gameState, 'playing');
      document.body.dataset.state = 'playing';
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      renderer.domElement.focus();
      emitHud();
    };

    const triggerTitle = () => {
      clearDynamicMeshes();
      syncSkinAndBoard();
      gameState = createTitleSceneState();
      document.body.dataset.state = 'title';
      emitHud();
    };

    controllerRef.current = {
      startRun: triggerStart,
      pauseRun: triggerPause,
      resumeRun: triggerResume,
      returnToTitle: triggerTitle,
      triggerHoverboard: () => {
        if (activateHoverboard(gameState)) {
          sound.playHoverboardStart();
          emitHud();
        }
      },
      setMuted: (muted: boolean) => {
        sound.setMuted(muted);
      },
      triggerLane: (delta: -1 | 1) => {
        queueLaneChange(gameState, delta);
      },
      triggerJump: () => {
        queueJump(gameState);
      },
      triggerRoll: () => {
        queueRoll(gameState);
      },
    };

    emitHud();

    // Camera state
    const camPos = new THREE.Vector3(2.8, 3.2, 6.8);
    const camTarget = new THREE.Vector3(1.2, 1.4, -8);

    // Input Handling (Keyboard + Touch Swipe)
    const keysDown = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const code = e.code;
      keysDown.add(code);

      if (gameState.phase === 'title') {
        if (code === 'Enter' || code === 'Space') {
          e.preventDefault();
          triggerStart();
        }
        return;
      }

      if (gameState.phase === 'gameover') {
        if (code === 'Enter' || code === 'Space') {
          e.preventDefault();
          triggerStart();
        }
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        e.preventDefault();
        if (gameState.phase === 'playing') triggerPause();
        else if (gameState.phase === 'paused') triggerResume();
        return;
      }

      if (gameState.phase !== 'playing') return;

      if (code === 'ArrowLeft' || code === 'KeyA') {
        e.preventDefault();
        queueLaneChange(gameState, -1);
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        e.preventDefault();
        queueLaneChange(gameState, 1);
      } else if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
        e.preventDefault();
        queueJump(gameState);
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        e.preventDefault();
        queueRoll(gameState);
      } else if (
        code === 'KeyH' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight'
      ) {
        e.preventDefault();
        if (activateHoverboard(gameState)) {
          sound.playHoverboardStart();
          emitHud();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };

    const clearInputs = () => {
      keysDown.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);

    // Touch Swipe Gestures on Canvas
    let touchStartX = 0;
    let touchStartY = 0;
    let touchHandled = false;
    let lastTapTime = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchHandled = false;

      const now = performance.now();
      if (now - lastTapTime < 280 && gameState.phase === 'playing') {
        if (activateHoverboard(gameState)) {
          sound.playHoverboardStart();
          emitHud();
        }
      }
      lastTapTime = now;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchHandled || e.touches.length === 0 || gameState.phase !== 'playing')
        return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = e.touches[0].clientY - touchStartY;
      const threshold = 26;
      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

      touchHandled = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        queueLaneChange(gameState, dx > 0 ? 1 : -1);
      } else if (dy < 0) {
        queueJump(gameState);
      } else {
        queueRoll(gameState);
      }
    };

    renderer.domElement.addEventListener('touchstart', onTouchStart, {
      passive: true,
    });
    renderer.domElement.addEventListener('touchmove', onTouchMove, {
      passive: true,
    });

    // ResizeObserver
    let lastW = width;
    let lastH = height;
    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);

    // Pre-compile shaders on hardware GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Loop State
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let hudTimer = 0;
    let lastSelectedSkin = progressRef.current.selectedSkinId;
    let lastSelectedBoard = progressRef.current.selectedBoardId;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const syncSceneEntities = (elapsed: number) => {
      // Sync Obstacles
      const activeObsIds = new Set<number>();
      for (let i = 0; i < gameState.obstacles.length; i++) {
        const obs = gameState.obstacles[i];
        if (obs.hit) continue;
        activeObsIds.add(obs.id);
        let mesh = obstacleMeshes.get(obs.id);
        if (!mesh) {
          if (obs.kind === 'train_static' || obs.kind === 'train_moving') {
            mesh = createTrainModel(
              textures,
              obs.variant,
              obs.kind === 'train_moving',
            );
          } else if (obs.kind === 'train_ramp') {
            mesh = createRampModel(textures);
          } else {
            mesh = createBarrierModel(textures, obs.kind);
          }
          obstacleMeshes.set(obs.id, mesh);
          scene.add(mesh);
        }
        mesh.position.set(LANE_POSITIONS[obs.lane], 0, obs.z);
      }
      obstacleMeshes.forEach((mesh, id) => {
        if (!activeObsIds.has(id)) {
          scene.remove(mesh);
          obstacleMeshes.delete(id);
        }
      });

      // Sync Coins
      const activeCoinIds = new Set<number>();
      for (let i = 0; i < gameState.coins.length; i++) {
        const c = gameState.coins[i];
        if (c.collected) continue;
        activeCoinIds.add(c.id);
        let mesh = coinMeshes.get(c.id);
        if (!mesh) {
          mesh = createCoinMesh();
          coinMeshes.set(c.id, mesh);
          scene.add(mesh);
        }
        mesh.position.set(c.x, c.y + Math.sin(elapsed * 4 + c.id) * 0.08, c.z);
        mesh.rotation.y = elapsed * 3.2 + c.id * 0.3;
      }
      coinMeshes.forEach((mesh, id) => {
        if (!activeCoinIds.has(id)) {
          scene.remove(mesh);
          coinMeshes.delete(id);
        }
      });

      // Sync Powerups
      const activePuIds = new Set<number>();
      for (let i = 0; i < gameState.powerups.length; i++) {
        const pu = gameState.powerups[i];
        if (pu.collected) continue;
        activePuIds.add(pu.id);
        let mesh = powerupMeshes.get(pu.id);
        if (!mesh) {
          mesh = createPowerupModel(pu.kind);
          powerupMeshes.set(pu.id, mesh);
          scene.add(mesh);
        }
        mesh.position.set(
          LANE_POSITIONS[pu.lane],
          pu.y + Math.sin(elapsed * 3.4 + pu.id) * 0.14,
          pu.z,
        );
        mesh.rotation.y = elapsed * 2.2;
      }
      powerupMeshes.forEach((mesh, id) => {
        if (!activePuIds.has(id)) {
          scene.remove(mesh);
          powerupMeshes.delete(id);
        }
      });
    };

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Sync skin selection if user changed it in Title / Shop
      if (
        lastSelectedSkin !== progressRef.current.selectedSkinId ||
        lastSelectedBoard !== progressRef.current.selectedBoardId
      ) {
        lastSelectedSkin = progressRef.current.selectedSkinId;
        lastSelectedBoard = progressRef.current.selectedBoardId;
        syncSkinAndBoard();
      }

      const prevPhase = gameState.phase;
      const upgrades = getUpgradedDurations(
        progressRef.current.magnetLevel,
        progressRef.current.jetpackLevel,
        progressRef.current.multiplierLevel,
      );

      if (gameState.phase === 'playing') {
        stepGame(gameState, rawDt, upgrades);

        // Process discrete simulation events
        for (let i = 0; i < gameState.events.length; i++) {
          const ev = gameState.events[i];
          if (ev.type === 'coin') {
            sound.playCoin();
            spawnBurst(ev.x, ev.y, ev.z, 6, 0xfacc15, 3.8);
          } else if (ev.type === 'jump') {
            sound.playJump();
            spawnBurst(ev.x, ev.y + 0.1, ev.z, 5, 0xe2e8f0, 2.5);
          } else if (ev.type === 'land') {
            spawnBurst(ev.x, ev.y + 0.08, ev.z, 6, 0xcbd5e1, 3.0);
          } else if (ev.type === 'roll') {
            sound.playRoll();
            spawnBurst(ev.x, ev.y + 0.2, ev.z, 5, 0x94a3b8, 2.8);
          } else if (ev.type === 'lane') {
            sound.playLane();
          } else if (ev.type === 'powerup') {
            sound.playPowerup();
            spawnBurst(ev.x, ev.y, ev.z, 14, 0x38bdf8, 5.5);
            emitHud();
          } else if (ev.type === 'hoverboard_start') {
            spawnBurst(ev.x, ev.y + 0.2, ev.z, 12, 0xf97316, 5.0);
          } else if (ev.type === 'hoverboard_break') {
            sound.playHoverboardBreak();
            spawnBurst(ev.x, ev.y + 0.6, ev.z, 22, 0xf97316, 7.5);
            emitHud();
          } else if (ev.type === 'stumble') {
            sound.playStumble();
            spawnBurst(ev.x, ev.y + 0.6, ev.z, 10, 0xef4444, 4.5);
          } else if (ev.type === 'horn') {
            sound.playTrainHorn();
          } else if (ev.type === 'crash') {
            sound.playCrash();
            spawnBurst(ev.x, ev.y + 0.8, ev.z, 26, 0xef4444, 8.0);
          }
        }

        if (
          prevPhase === 'playing' &&
          (gameState.phase as GamePhase) === 'gameover'
        ) {
          document.body.dataset.state = 'gameover';
          emitHud();
          onRunFinishedRef.current({
            score: Math.floor(gameState.score),
            coins: gameState.runCoins,
            distance: Math.floor(gameState.distance),
            hoverboardsRemaining: gameState.hoverboardsStock,
          });
        }
      }

      const elapsed = now * 0.001;
      const p = gameState.player;

      // Scroll infinite track chunks & skyline smoothly with player Z
      for (let i = 0; i < trackChunks.length; i++) {
        const chunk = trackChunks[i];
        if (chunk.position.z - TRACK_CHUNK_LENGTH * 0.5 > p.z + 26) {
          chunk.position.z -= CHUNK_COUNT * TRACK_CHUNK_LENGTH;
        }
      }
      skylineGroup.position.z = p.z;
      sunLight.position.set(p.x + 16, 28, p.z + 18);
      sunLight.target.position.set(p.x, 0, p.z - 12);

      // Runner Pose & Animation (gait synced to distance traveled)
      runnerRig.root.position.set(p.x, p.y, p.z);
      runnerRig.root.scale.set(p.squashX, p.squashY, p.squashX);

      // Blink briefly during post-hoverboard invulnerability
      runnerRig.root.visible =
        p.invulnerableTimer <= 0 || Math.floor(elapsed * 18) % 2 === 0;

      const onHoverboard = p.hoverboardTimer > 0;
      const onJetpack = p.jetpackTimer > 0;
      runnerRig.hoverboardGroup.visible = onHoverboard;
      runnerRig.jetpackGroup.visible = onJetpack;
      runnerRig.bootsGlowLeft.visible = p.bootsTimer > 0;
      runnerRig.bootsGlowRight.visible = p.bootsTimer > 0;

      // Lateral lean into lane switch
      const laneDelta = LANE_POSITIONS[p.targetLane] - p.x;
      runnerRig.bodyPivot.rotation.z = THREE.MathUtils.clamp(
        -laneDelta * 0.18,
        -0.35,
        0.35,
      );

      if (gameState.phase === 'title') {
        // Live world idle bounce
        const idle = Math.sin(elapsed * 3.2);
        runnerRig.bodyPivot.position.y = Math.abs(idle) * 0.05;
        runnerRig.bodyPivot.rotation.x = 0.04;
        runnerRig.leftLeg.rotation.x = 0.12;
        runnerRig.rightLeg.rotation.x = -0.12;
        runnerRig.leftArm.rotation.x = -0.25 + idle * 0.1;
        runnerRig.rightArm.rotation.x = 0.25 - idle * 0.1;
      } else if (p.rollTimer > 0) {
        // Tuck & roll forward
        runnerRig.bodyPivot.position.y = 0.35;
        runnerRig.bodyPivot.rotation.x = -Math.PI * 0.45;
        runnerRig.leftLeg.rotation.x = 0.9;
        runnerRig.rightLeg.rotation.x = 0.9;
        runnerRig.leftArm.rotation.x = -0.8;
        runnerRig.rightArm.rotation.x = -0.8;
      } else if (onJetpack) {
        runnerRig.bodyPivot.position.y = 0.1 + Math.sin(elapsed * 8) * 0.05;
        runnerRig.bodyPivot.rotation.x = -0.35;
        runnerRig.leftLeg.rotation.x = 0.25;
        runnerRig.rightLeg.rotation.x = 0.35;
        runnerRig.leftArm.rotation.x = -0.4;
        runnerRig.rightArm.rotation.x = -0.4;
        if (Math.random() < 0.6) {
          spawnBurst(p.x, p.y + 0.6, p.z + 0.4, 1, 0xf97316, 2.2);
        }
      } else if (onHoverboard) {
        runnerRig.bodyPivot.position.y = 0.22 + Math.sin(elapsed * 6) * 0.03;
        runnerRig.bodyPivot.rotation.x = -0.1;
        runnerRig.bodyPivot.rotation.y = 0.42;
        runnerRig.leftLeg.rotation.x = 0.18;
        runnerRig.rightLeg.rotation.x = -0.18;
        runnerRig.leftArm.rotation.x = 0.25;
        runnerRig.rightArm.rotation.x = -0.25;
      } else if (!p.grounded) {
        runnerRig.bodyPivot.rotation.y = 0;
        runnerRig.bodyPivot.position.y = 0;
        runnerRig.bodyPivot.rotation.x = -0.15;
        runnerRig.leftLeg.rotation.x = 0.55;
        runnerRig.rightLeg.rotation.x = -0.45;
        runnerRig.leftArm.rotation.x = -0.8;
        runnerRig.rightArm.rotation.x = 0.5;
      } else {
        runnerRig.bodyPivot.rotation.y = 0;
        const gait = p.runDistance * 0.72;
        const swing = Math.sin(gait);
        runnerRig.bodyPivot.position.y = Math.abs(Math.cos(gait)) * 0.08;
        runnerRig.bodyPivot.rotation.x = -0.16;
        runnerRig.leftLeg.rotation.x = swing * 0.85;
        runnerRig.rightLeg.rotation.x = -swing * 0.85;
        runnerRig.leftArm.rotation.x = -swing * 0.75;
        runnerRig.rightArm.rotation.x = swing * 0.75;
      }

      // Guard pursuit rig
      const guardBehind =
        gameState.phase === 'title'
          ? 3.8
          : gameState.phase === 'gameover'
            ? 1.5
            : p.stumbleTimer > 0
              ? 2.4
              : 6.2;
      const guardX =
        gameState.phase === 'title' ? -1.4 : p.x * 0.85;
      const guardZ = p.z + guardBehind;
      guardRig.root.position.set(guardX, p.y * 0.4, guardZ);
      const guardStride =
        gameState.phase === 'title'
          ? Math.sin(elapsed * 2) * 0.1
          : Math.sin(p.runDistance * 0.72 + 1.2) * 0.75;
      guardRig.leftLeg.rotation.x = guardStride;
      guardRig.rightLeg.rotation.x = -guardStride;
      guardRig.leftArm.rotation.x = -guardStride * 0.8;
      guardRig.rightArm.rotation.x = guardStride * 0.8 - 0.5;

      // Contact Shadows
      playerShadow.position.set(p.x, p.onTrainRoof ? p.y + 0.025 : 0.025, p.z);
      const shadowScale = Math.max(0.35, 1 - p.y * 0.11);
      playerShadow.scale.setScalar(shadowScale);
      guardShadow.position.set(guardX, 0.025, guardZ);

      // Update Particle Pool
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        if (pLife[i] <= 0) continue;
        pLife[i] -= rawDt;
        if (pLife[i] <= 0) {
          _scale.set(0, 0, 0);
          _mat4.compose(_vec3.set(0, -100, 0), _quat.identity(), _scale);
        } else {
          pVel[i * 3 + 1] -= 12 * rawDt;
          pPos[i * 3] += pVel[i * 3] * rawDt;
          pPos[i * 3 + 1] += pVel[i * 3 + 1] * rawDt;
          pPos[i * 3 + 2] += pVel[i * 3 + 2] * rawDt;
          const s = pLife[i] / pMaxLife[i];
          _scale.set(s, s, s);
          _mat4.compose(
            _vec3.set(pPos[i * 3], pPos[i * 3 + 1], pPos[i * 3 + 2]),
            _quat.identity(),
            _scale,
          );
        }
        particleMesh.setMatrixAt(i, _mat4);
      }
      particleMesh.instanceMatrix.needsUpdate = true;

      // Sync Obstacles, Coins, Powerups
      syncSceneEntities(elapsed);

      // Camera Rig (Title Tour vs Chase Cam with exponential damping + trauma shake)
      const camDamp = 1 - Math.exp(-9 * rawDt);
      if (gameState.phase === 'title') {
        // Frame runner & train on left half so right side has calm space for RTL Arabic Title Lockup
        const desiredPosX = 1.9 + Math.sin(elapsed * 0.55) * 0.25;
        const desiredPosY = 2.55 + Math.cos(elapsed * 0.45) * 0.12;
        const desiredPosZ = 5.6;
        camPos.x += (desiredPosX - camPos.x) * camDamp;
        camPos.y += (desiredPosY - camPos.y) * camDamp;
        camPos.z += (desiredPosZ - camPos.z) * camDamp;

        camTarget.x += (1.25 - camTarget.x) * camDamp;
        camTarget.y += (1.35 - camTarget.y) * camDamp;
        camTarget.z += (-4.8 - camTarget.z) * camDamp;
      } else {
        const desiredPosX = p.x * 0.68;
        const desiredPosY = p.y + (onJetpack ? 3.2 : 4.25);
        const desiredPosZ = p.z + (onJetpack ? 8.8 : 7.6);
        camPos.x += (desiredPosX - camPos.x) * camDamp;
        camPos.y += (desiredPosY - camPos.y) * camDamp;
        camPos.z += (desiredPosZ - camPos.z) * camDamp;

        camTarget.x += (p.x * 0.45 - camTarget.x) * camDamp;
        camTarget.y += (p.y + 1.55 - camTarget.y) * camDamp;
        camTarget.z += (p.z - 12 - camTarget.z) * camDamp;

        // Subtle speed FOV kick
        const targetFov =
          60 + ((gameState.speed - 17.5) / 20) * 8 + (onJetpack ? 6 : 0);
        if (Math.abs(camera.fov - targetFov) > 0.1) {
          camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-5 * rawDt));
          camera.updateProjectionMatrix();
        }
      }

      const shake = gameState.cameraTrauma * gameState.cameraTrauma;
      camera.position.set(
        camPos.x + (Math.random() - 0.5) * shake * 0.55,
        camPos.y + (Math.random() - 0.5) * shake * 0.45,
        camPos.z,
      );
      camera.lookAt(camTarget);

      // Throttled HUD updates (<= 10Hz)
      if (gameState.phase === 'playing') {
        hudTimer += rawDt;
        if (hudTimer >= 0.1) {
          hudTimer = 0;
          emitHud();
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    // Draw frame 0 synchronously so title screen has zero blank-canvas flash
    syncSceneEntities(0);
    camPos.set(1.9, 2.55, 5.6);
    camTarget.set(1.25, 1.35, -4.8);
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', clearInputs);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      renderer.domElement.removeEventListener('touchmove', onTouchMove);
      clearDynamicMeshes();
      textures.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [controllerRef]);

  return (
    <div
      ref={mountRef}
      data-testid="game-canvas-container"
      className="fixed inset-0 w-full h-full overflow-hidden"
    />
  );
}
