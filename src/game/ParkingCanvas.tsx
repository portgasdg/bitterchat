import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CityLevelConfig, VehicleSpec } from '../types/game';
import { buildCityEnvironment } from './cityProps';
import { getCabinWindowTexture, getVehicleBodyTexture } from './proceduralTextures';
import { buildVehicleGroup, CELL_UNIT, gridToWorldTransform } from './vehicleModels';

export type CameraPreset = 'iso' | 'top' | 'street';

export interface BumpEventPayload {
  vehicleId: string;
  blockerId?: string;
  gapCells: number;
  nonce: number;
}

interface ParkingCanvasProps {
  cityConfig: CityLevelConfig;
  vehicles: VehicleSpec[];
  congestionProgress: number; // 0 = heavy jam, 1 = completely smooth flowing road
  cameraPreset: CameraPreset;
  hintVehicleId: string | null;
  locked: boolean;
  onVehicleClick: (vehicleId: string) => void;
  bumpEvent: BumpEventPayload | null;
  exitEvent: { vehicleId: string; nonce: number } | null;
}

interface VehicleRuntime {
  spec: VehicleSpec;
  group: THREE.Group;
  hitbox: THREE.Mesh;
  bodyMat: THREE.MeshPhysicalMaterial;
  wheels: THREE.Group[];
  teloletGroup: THREE.Group | null;
  arrowMesh: THREE.Mesh;
  arrowBaseY: number;
  strobeLeftMat: THREE.MeshStandardMaterial;
  strobeRightMat: THREE.MeshStandardMaterial;
  rearZ: number;
  basePos: THREE.Vector3;
  baseRotY: number;
  forwardDir: THREE.Vector3;
  turnDir: THREE.Vector3;
  idlePhase: number;
  animState: 'idle' | 'driving_out' | 'turning' | 'cruising' | 'bumping_forward' | 'bumping_back' | 'jiggling';
  animTime: number;
  bumpDistance: number;
  bumpStartPos: THREE.Vector3;
  squashTime: number;
  teloletTimer: number;
  exhaustCooldown: number;
}

interface AmbientTrafficCar {
  group: THREE.Group;
  brakeMat: THREE.MeshStandardMaterial;
  laneIndex: number;
  perimeterS: number; // normalized 0..1 around clockwise square perimeter
  exitingOffroad: boolean;
  exitDist: number;
}

interface TeloletWave {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

interface ExhaustPuff {
  mesh: THREE.Mesh;
  age: number;
  velY: number;
}

const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3(0, 0, 0);
const _rayMouse = new THREE.Vector2();
const _tempVec = new THREE.Vector3();
const _sigColor = new THREE.Color();

const AMBIENT_TOTAL = 18;

function getCameraOffset(preset: CameraPreset, gridSize: number): [number, number, number] {
  const scale = gridSize / 9.2;
  if (preset === 'top') return [0.01, 28 * scale, 4.2 * scale];
  if (preset === 'street') return [12.5 * scale, 7.8 * scale, 16.5 * scale];
  return [15.0 * scale, 17.0 * scale, 17.0 * scale];
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function buildMiniTrafficCar(
  colorHex: number,
  isBus: boolean,
  maxAnisotropy: number
): {
  group: THREE.Group;
  brakeMat: THREE.MeshStandardMaterial;
} {
  const g = new THREE.Group();
  const len = isBus ? 2.4 : 1.35;
  const h = isBus ? 1.15 : 0.65;
  const w = 0.85;

  const bodyTex = getVehicleBodyTexture(
    isBus ? 'bus_akap' : 'angkot',
    colorHex,
    0xfacc15,
    maxAnisotropy
  );
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, len),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: bodyTex,
      roughness: 0.32,
      metalness: 0.16,
      clearcoat: 0.75,
    })
  );
  body.position.y = h / 2 + 0.16;
  body.castShadow = true;
  g.add(body);

  const cabinWinTex = getCabinWindowTexture(isBus ? 'bus' : 'angkot', maxAnisotropy);
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.1, isBus ? 0.42 : 0.28, len * 0.76),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cabinWinTex,
      roughness: 0.18,
      metalness: 0.25,
    })
  );
  roof.position.y = h + (isBus ? 0.08 : 0.18);
  g.add(roof);

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
  const wheelG = new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10);
  wheelG.rotateZ(Math.PI / 2);
  for (const sx of [-w / 2 + 0.02, w / 2 - 0.02]) {
    for (const sz of [len * 0.3, -len * 0.3]) {
      const wh = new THREE.Mesh(wheelG, wheelMat);
      wh.position.set(sx, 0.16, sz);
      g.add(wh);
    }
  }

  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.2,
  });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.14, 0.06), brakeMat);
  tail.position.set(0, 0.42, -len / 2 - 0.02);
  g.add(tail);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.14, 0.12, 0.06),
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfde047,
      emissiveIntensity: 0.9,
    })
  );
  head.position.set(0, 0.38, len / 2 + 0.02);
  g.add(head);

  return { group: g, brakeMat };
}

function positionOnPerimeter(
  sNorm: number,
  radius: number,
  outPos: THREE.Vector3
): number {
  const s = ((sNorm % 1) + 1) % 1;
  const seg = s * 4;
  if (seg < 1) {
    // Top edge: -X -> +X at Z = -radius, heading +X (rotY = Math.PI/2)
    outPos.set(-radius + seg * 2 * radius, 0, -radius);
    return Math.PI / 2;
  }
  if (seg < 2) {
    // Right edge: -Z -> +Z at X = +radius, heading +Z (rotY = 0)
    const t = seg - 1;
    outPos.set(radius, 0, -radius + t * 2 * radius);
    return 0;
  }
  if (seg < 3) {
    // Bottom edge: +X -> -X at Z = +radius, heading -X (rotY = -Math.PI/2)
    const t = seg - 2;
    outPos.set(radius - t * 2 * radius, 0, radius);
    return -Math.PI / 2;
  }
  // Left edge: +Z -> -Z at X = -radius, heading -Z (rotY = Math.PI)
  const t = seg - 3;
  outPos.set(-radius, 0, radius - t * 2 * radius);
  return Math.PI;
}

export const ParkingCanvas: React.FC<ParkingCanvasProps> = ({
  cityConfig,
  vehicles,
  congestionProgress,
  cameraPreset,
  hintVehicleId,
  locked,
  onVehicleClick,
  bumpEvent,
  exitEvent,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  const onVehicleClickRef = useRef(onVehicleClick);
  onVehicleClickRef.current = onVehicleClick;

  const lockedRef = useRef(locked);
  lockedRef.current = locked;

  const hintIdRef = useRef<string | null>(hintVehicleId);
  hintIdRef.current = hintVehicleId;

  const progressRef = useRef(congestionProgress);
  progressRef.current = congestionProgress;

  const gridSizeRef = useRef(cityConfig.gridSize);
  gridSizeRef.current = cityConfig.gridSize;

  const cameraTransitionRef = useRef<{ active: boolean; preset: CameraPreset }>({
    active: true,
    preset: cameraPreset,
  });

  const runtimeMapRef = useRef<Map<string, VehicleRuntime>>(new Map());
  const ambientTrafficRef = useRef<AmbientTrafficCar[]>([]);
  const trafficLightMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const impactRingRef = useRef<{ mesh: THREE.Mesh; age: number; active: boolean } | null>(null);
  const teloletWavesRef = useRef<TeloletWave[]>([]);
  const exhaustPuffsRef = useRef<ExhaustPuff[]>([]);

  const sceneContainerRef = useRef<{
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    worldGroup: THREE.Group;
    trafficGroup: THREE.Group;
    hemiLight: THREE.HemisphereLight;
    sunLight: THREE.DirectionalLight;
    envGroup: THREE.Group | null;
    envDisposables: Array<{ dispose: () => void }>;
  } | null>(null);

  useEffect(() => {
    cameraTransitionRef.current = { active: true, preset: cameraPreset };
  }, [cameraPreset, cityConfig.gridSize]);

  useEffect(() => {
    if (!bumpEvent) return;
    const rt = runtimeMapRef.current.get(bumpEvent.vehicleId);
    if (rt && rt.animState === 'idle') {
      rt.animState = 'bumping_forward';
      rt.animTime = 0;
      rt.squashTime = 0.001;
      rt.bumpDistance = Math.max(0.42, bumpEvent.gapCells * CELL_UNIT + 0.36);
      rt.bumpStartPos.copy(rt.basePos);
    }
    if (bumpEvent.blockerId) {
      const blocker = runtimeMapRef.current.get(bumpEvent.blockerId);
      if (blocker && blocker.animState === 'idle') {
        blocker.animState = 'jiggling';
        blocker.animTime = 0;
      }
    }
  }, [bumpEvent]);

  useEffect(() => {
    if (!exitEvent) return;
    const rt = runtimeMapRef.current.get(exitEvent.vehicleId);
    const ctx = sceneContainerRef.current;
    if (rt) {
      rt.animState = 'driving_out';
      rt.animTime = 0;
      rt.squashTime = 0.001;
      rt.teloletTimer = 0.9;
      rt.exhaustCooldown = 0;

      if (ctx && (rt.spec.type === 'bus_akap' || rt.spec.type === 'bus_sekolah' || rt.spec.type === 'transjakarta')) {
        [0, 0.16].forEach((offsetAge) => {
          const wGeo = new THREE.RingGeometry(0.32, 0.48, 20);
          wGeo.rotateX(-Math.PI / 2);
          const wMat = new THREE.MeshBasicMaterial({
            color: rt.spec.type === 'bus_sekolah' ? 0xfacc15 : 0x38bdf8,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const wMesh = new THREE.Mesh(wGeo, wMat);
          wMesh.position.set(rt.group.position.x, 2.35, rt.group.position.z);
          ctx.scene.add(wMesh);
          teloletWavesRef.current.push({ mesh: wMesh, age: -offsetAge, maxAge: 0.65 });
        });
      }
    }
  }, [exitEvent]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(cityConfig.skyHex);
    scene.fog = new THREE.FogExp2(cityConfig.skyHex, 0.0085);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.5,
      180
    );
    const initPreset = getCameraOffset(cameraPreset, cityConfig.gridSize);
    camera.position.set(initPreset[0], initPreset[1], initPreset[2]);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 11;
    controls.maxDistance = 46;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.target.set(0, 0, 0);

    controls.addEventListener('start', () => {
      cameraTransitionRef.current.active = false;
    });

    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x4ade80, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 2.0);
    sunLight.position.set(18, 30, 18);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 2048;
      sunLight.shadow.mapSize.height = 2048;
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 85;
      const d = 26;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.55);
    rimLight.position.set(-16, 15, -18);
    scene.add(rimLight);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const trafficGroup = new THREE.Group();
    scene.add(trafficGroup);

    const impactGeo = new THREE.RingGeometry(0.32, 0.68, 20);
    impactGeo.rotateX(-Math.PI / 2);
    const impactMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const impactMesh = new THREE.Mesh(impactGeo, impactMat);
    impactMesh.visible = false;
    scene.add(impactMesh);
    impactRingRef.current = { mesh: impactMesh, age: 0, active: false };

    const puffGeo = new THREE.SphereGeometry(0.18, 8, 8);

    sceneContainerRef.current = {
      scene,
      renderer,
      worldGroup,
      trafficGroup,
      hemiLight,
      sunLight,
      envGroup: null,
      envDisposables: [],
    };

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let pointerDownPos = { x: 0, y: 0 };
    let hoveredVehicleId: string | null = null;
    let lastHoverCheck = 0;

    const getHitboxes = (): THREE.Mesh[] => {
      const list: THREE.Mesh[] = [];
      runtimeMapRef.current.forEach((rt) => {
        if (rt.group.visible && rt.animState === 'idle') {
          list.push(rt.hitbox);
        }
      });
      return list;
    };

    const updateMouseNDC = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;
      if (lockedRef.current) {
        renderer.domElement.style.cursor = 'default';
        return;
      }
      updateMouseNDC(e.clientX, e.clientY);
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(getHitboxes(), false);
      if (hits.length > 0) {
        hoveredVehicleId = String(hits[0].object.userData.vehicleId || '');
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoveredVehicleId = null;
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (lockedRef.current) return;
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 10) return;

      updateMouseNDC(e.clientX, e.clientY);
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(getHitboxes(), false);
      if (hits.length > 0) {
        const vid = String(hits[0].object.userData.vehicleId || '');
        if (vid) {
          onVehicleClickRef.current(vid);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => setWebglError(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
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

    function spinWheels(wheels: THREE.Group[], dist: number) {
      const angle = dist / 0.29;
      for (let i = 0; i < wheels.length; i++) {
        wheels[i].rotation.x += angle;
      }
    }

    function spawnExhaustPuff(rt: VehicleRuntime) {
      const puffMat = new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.72,
      });
      const mesh = new THREE.Mesh(puffGeo, puffMat);
      _tempVec.copy(rt.forwardDir).multiplyScalar(rt.rearZ);
      mesh.position.set(
        rt.group.position.x + _tempVec.x,
        0.35,
        rt.group.position.z + _tempVec.z
      );
      scene.add(mesh);
      exhaustPuffsRef.current.push({ mesh, age: 0, velY: 1.4 });
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.06);
      const elapsed = clock.elapsedTime;
      const gridSpan = gridSizeRef.current * CELL_UNIT;
      const ringThreshold = gridSpan / 2 + 2.6;
      const progress = Math.max(0, Math.min(1, progressRef.current));

      if (cameraTransitionRef.current.active) {
        const [tx, ty, tz] = getCameraOffset(
          cameraTransitionRef.current.preset,
          gridSizeRef.current
        );
        _camGoalPos.set(tx, ty, tz);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, 5.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, 5.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, 5.5, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, 6, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, 6, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, 6, delta);
        if (camera.position.distanceTo(_camGoalPos) < 0.08) {
          cameraTransitionRef.current.active = false;
        }
      }

      controls.update();

      // Update Corner Traffic Light Signal based on road flow progress
      if (progress < 0.4) {
        _sigColor.setHex(0xef4444); // Red - Macet
      } else if (progress < 0.8) {
        _sigColor.setHex(0xf59e0b); // Amber - Mulai Lancar
      } else {
        _sigColor.setHex(0x22c55e); // Green - Lancar!
      }
      for (let i = 0; i < trafficLightMatsRef.current.length; i++) {
        trafficLightMatsRef.current[i].color.copy(_sigColor);
        trafficLightMatsRef.current[i].emissive.copy(_sigColor);
      }

      // Update Dense Outer Road Traffic:
      // Starts dense (18 vehicles crawling stop-and-go), clears smoothly to 4 fast vehicles as puzzles are solved!
      const targetVisibleCars = Math.max(4, Math.round(AMBIENT_TOTAL - progress * 14));
      const basePerimeterSpeed = 0.02 + progress * 0.14; // normalized perimeter units/sec
      const innerLaneR = gridSpan / 2 + 2.55;
      const outerLaneR = gridSpan / 2 + 4.3;

      for (let i = 0; i < ambientTrafficRef.current.length; i++) {
        const car = ambientTrafficRef.current[i];
        if (i >= targetVisibleCars && !car.exitingOffroad) {
          car.exitingOffroad = true;
        } else if (i < targetVisibleCars && car.exitingOffroad) {
          car.exitingOffroad = false;
          car.exitDist = 0;
          car.group.visible = true;
          car.group.scale.setScalar(1);
        }

        if (!car.group.visible) continue;

        if (car.exitingOffroad) {
          car.exitDist += delta * 12;
          const r = (car.laneIndex === 0 ? innerLaneR : outerLaneR) + car.exitDist;
          const rotY = positionOnPerimeter(car.perimeterS, r, _tempVec);
          car.group.position.copy(_tempVec);
          car.group.rotation.y = rotY;
          const sc = Math.max(0.01, 1 - car.exitDist / 8);
          car.group.scale.setScalar(sc);
          car.brakeMat.emissiveIntensity = 0.1;
          if (car.exitDist >= 8) {
            car.group.visible = false;
          }
        } else {
          // Stop-and-go pulse when congested (progress < 0.5), smooth flow when clear
          const jamWave =
            progress < 0.5
              ? Math.max(0.12, 0.55 + 0.45 * Math.sin(elapsed * 2.6 + i * 0.9))
              : 1.0;
          car.perimeterS = (car.perimeterS + basePerimeterSpeed * jamWave * delta) % 1;
          const r = car.laneIndex === 0 ? innerLaneR : outerLaneR;
          const rotY = positionOnPerimeter(car.perimeterS, r, _tempVec);
          car.group.position.copy(_tempVec);
          car.group.rotation.y = rotY;
          car.group.position.y = Math.abs(Math.sin(elapsed * 18 + i)) * (0.015 + progress * 0.02);
          // Red brake lights glow brightly during traffic jam, dim when flowing smoothly
          car.brakeMat.emissiveIntensity = progress < 0.45 && jamWave < 0.65 ? 1.5 : 0.25;
        }
      }

      // Telolet soundwave rings
      for (let i = teloletWavesRef.current.length - 1; i >= 0; i--) {
        const w = teloletWavesRef.current[i];
        w.age += delta;
        if (w.age < 0) {
          w.mesh.visible = false;
          continue;
        }
        w.mesh.visible = true;
        const p = w.age / w.maxAge;
        if (p >= 1) {
          scene.remove(w.mesh);
          w.mesh.geometry.dispose();
          (w.mesh.material as THREE.Material).dispose();
          teloletWavesRef.current.splice(i, 1);
        } else {
          const sc = 0.8 + p * 3.8;
          w.mesh.scale.set(sc, 1, sc);
          w.mesh.position.y += delta * 2.2;
          (w.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.9;
        }
      }

      // Exhaust puffs
      for (let i = exhaustPuffsRef.current.length - 1; i >= 0; i--) {
        const puff = exhaustPuffsRef.current[i];
        puff.age += delta;
        const p = puff.age / 0.45;
        if (p >= 1) {
          scene.remove(puff.mesh);
          (puff.mesh.material as THREE.Material).dispose();
          exhaustPuffsRef.current.splice(i, 1);
        } else {
          puff.mesh.position.y += puff.velY * delta;
          const sc = 0.6 + p * 1.4;
          puff.mesh.scale.setScalar(sc);
          (puff.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.68;
        }
      }

      const ring = impactRingRef.current;
      if (ring && ring.active) {
        ring.age += delta;
        const p = ring.age / 0.42;
        if (p >= 1) {
          ring.active = false;
          ring.mesh.visible = false;
        } else {
          const s = 0.75 + p * 2.6;
          ring.mesh.scale.set(s, 1, s);
          (ring.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.95;
        }
      }

      runtimeMapRef.current.forEach((rt) => {
        if (!rt.group.visible) return;

        rt.arrowMesh.position.y =
          rt.arrowBaseY + Math.sin(elapsed * 4.2 + rt.idlePhase) * 0.06;

        if (rt.squashTime > 0) {
          rt.squashTime += delta;
          if (rt.squashTime >= 0.28) {
            rt.squashTime = 0;
            rt.group.scale.set(1, 1, 1);
          } else {
            const p = rt.squashTime / 0.28;
            const wave = Math.sin(p * Math.PI * 2) * (1 - p) * 0.11;
            rt.group.scale.set(1 + wave, 1 - wave * 1.15, 1 + wave);
          }
        }

        if (rt.teloletTimer > 0) {
          rt.teloletTimer = Math.max(0, rt.teloletTimer - delta);
          const flashA = Math.sin(elapsed * 32) > 0;
          rt.strobeLeftMat.emissiveIntensity = flashA ? 1.8 : 0.15;
          rt.strobeRightMat.emissiveIntensity = flashA ? 0.15 : 1.8;
          if (rt.teloletGroup) {
            const bounce = Math.abs(Math.sin(elapsed * 24)) * 0.18;
            rt.teloletGroup.scale.set(1 + bounce * 0.4, 1 + bounce, 1 + bounce * 0.5);
          }
        } else {
          rt.strobeLeftMat.emissiveIntensity = 0.35;
          rt.strobeRightMat.emissiveIntensity = 0.35;
          if (rt.teloletGroup) {
            rt.teloletGroup.scale.set(1, 1, 1);
          }
        }

        if (rt.animState === 'idle') {
          rt.group.position.y = Math.sin(elapsed * 11 + rt.idlePhase) * 0.01;
          rt.group.rotation.x = 0;
        } else if (rt.animState === 'driving_out') {
          rt.animTime += delta;
          rt.teloletTimer = Math.max(rt.teloletTimer, 0.2);
          const speed = 13.5 + rt.animTime * 14;
          const stepDist = speed * delta;
          rt.group.position.addScaledVector(rt.forwardDir, stepDist);
          spinWheels(rt.wheels, stepDist);

          rt.group.rotation.x = -0.045 * Math.max(0, 1 - rt.animTime * 1.8);
          rt.group.position.y = Math.abs(Math.sin(rt.animTime * 22)) * 0.045;

          rt.exhaustCooldown -= delta;
          if (rt.exhaustCooldown <= 0 && rt.animTime < 0.45) {
            spawnExhaustPuff(rt);
            rt.exhaustCooldown = 0.12;
          }

          const reachedOuterRoad =
            Math.abs(rt.group.position.x) >= ringThreshold ||
            Math.abs(rt.group.position.z) >= ringThreshold;
          if (reachedOuterRoad) {
            rt.animState = 'turning';
            rt.animTime = 0;
            rt.group.rotation.x = 0;
          }
        } else if (rt.animState === 'turning') {
          rt.animTime += delta;
          rt.teloletTimer = Math.max(rt.teloletTimer, 0.2);
          const turnDur = 0.3;
          const t = Math.min(1, rt.animTime / turnDur);
          const smoothT = t * (2 - t);

          rt.group.rotation.y = rt.baseRotY - smoothT * (Math.PI / 2);
          rt.group.rotation.z = Math.sin(t * Math.PI) * 0.095;
          const stepF = (1 - smoothT * 0.65) * 14 * delta;
          const stepT = smoothT * 15 * delta;
          rt.group.position.addScaledVector(rt.forwardDir, stepF);
          rt.group.position.addScaledVector(rt.turnDir, stepT);
          spinWheels(rt.wheels, stepF + stepT);
          rt.group.position.y = Math.abs(Math.sin(rt.animTime * 22)) * 0.04;

          if (t >= 1) {
            rt.group.rotation.y = rt.baseRotY - Math.PI / 2;
            rt.group.rotation.z = 0;
            rt.animState = 'cruising';
            rt.animTime = 0;
          }
        } else if (rt.animState === 'cruising') {
          rt.animTime += delta;
          const speed = 20 + rt.animTime * 12;
          const stepDist = speed * delta;
          rt.group.position.addScaledVector(rt.turnDir, stepDist);
          spinWheels(rt.wheels, stepDist);
          rt.group.position.y = Math.abs(Math.sin(rt.animTime * 22)) * 0.04;

          const distFromCenter = Math.max(
            Math.abs(rt.group.position.x),
            Math.abs(rt.group.position.z)
          );
          if (distFromCenter > ringThreshold + 10) {
            const fadeT = Math.min(1, (distFromCenter - (ringThreshold + 10)) / 5);
            const sc = Math.max(0.01, 1 - fadeT);
            rt.group.scale.setScalar(sc);
            if (fadeT >= 1) {
              rt.group.visible = false;
              rt.group.scale.set(1, 1, 1);
              rt.animState = 'idle';
            }
          }
        } else if (rt.animState === 'bumping_forward') {
          rt.animTime += delta;
          const dur = Math.min(0.32, 0.14 + rt.bumpDistance * 0.045);
          const t = Math.min(1, rt.animTime / dur);
          const ease = t * t;
          rt.group.position
            .copy(rt.bumpStartPos)
            .addScaledVector(rt.forwardDir, ease * rt.bumpDistance);
          spinWheels(rt.wheels, rt.bumpDistance * delta * 3);

          if (t >= 1) {
            rt.animState = 'bumping_back';
            rt.animTime = 0;
            if (ring) {
              ring.mesh.position
                .copy(rt.group.position)
                .addScaledVector(rt.forwardDir, 1.25);
              ring.mesh.position.y = 0.22;
              ring.mesh.visible = true;
              ring.age = 0;
              ring.active = true;
            }
          }
        } else if (rt.animState === 'bumping_back') {
          rt.animTime += delta;
          const dur = 0.28;
          const t = Math.min(1, rt.animTime / dur);
          const easeOut = 1 - Math.pow(1 - t, 3);
          rt.group.position
            .copy(rt.bumpStartPos)
            .addScaledVector(rt.forwardDir, (1 - easeOut) * rt.bumpDistance);
          spinWheels(rt.wheels, -rt.bumpDistance * delta * 3);
          rt.group.rotation.z = Math.sin(t * Math.PI * 4) * 0.06 * (1 - t);

          if (t >= 1) {
            rt.group.position.copy(rt.basePos);
            rt.group.rotation.z = 0;
            rt.animState = 'idle';
          }
        } else if (rt.animState === 'jiggling') {
          rt.animTime += delta;
          const dur = 0.36;
          if (rt.animTime >= dur) {
            rt.group.position.copy(rt.basePos);
            rt.group.rotation.z = 0;
            rt.animState = 'idle';
          } else {
            const t = rt.animTime / dur;
            rt.group.rotation.z = Math.sin(t * Math.PI * 5) * 0.09 * (1 - t);
            rt.group.position.y = Math.sin(t * Math.PI) * 0.1;
          }
        }

        const isHint = hintIdRef.current === rt.spec.id;
        const isHover = hoveredVehicleId === rt.spec.id;
        if (isHint) {
          const pulse = 0.42 + Math.sin(elapsed * 6) * 0.24;
          rt.bodyMat.emissive.setHex(0xf59e0b);
          rt.bodyMat.emissiveIntensity = pulse;
        } else if (isHover && rt.animState === 'idle') {
          rt.bodyMat.emissive.setHex(0xffffff);
          rt.bodyMat.emissiveIntensity = 0.18;
        } else {
          rt.bodyMat.emissive.setHex(0x000000);
          rt.bodyMat.emissiveIntensity = 0;
        }
      });

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      envRT.dispose();
      impactGeo.dispose();
      impactMat.dispose();
      puffGeo.dispose();
      sceneContainerRef.current?.envDisposables.forEach((d) => d.dispose());
      renderer.dispose();
      sceneContainerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const ctx = sceneContainerRef.current;
    if (!ctx) return;
    const { scene, renderer, worldGroup, trafficGroup, hemiLight, sunLight } = ctx;

    scene.background = new THREE.Color(cityConfig.skyHex);
    scene.fog = new THREE.FogExp2(cityConfig.skyHex, cityConfig.isNight ? 0.012 : 0.0082);
    hemiLight.intensity = cityConfig.isNight ? 0.65 : 0.95;
    sunLight.intensity = cityConfig.isNight ? 1.15 : 2.0;

    if (ctx.envGroup) {
      scene.remove(ctx.envGroup);
      ctx.envDisposables.forEach((d) => d.dispose());
    }
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const { envGroup, trafficLightMats, disposables } = buildCityEnvironment(
      cityConfig,
      maxAniso
    );
    scene.add(envGroup);
    ctx.envGroup = envGroup;
    ctx.envDisposables = disposables;
    trafficLightMatsRef.current = trafficLightMats;

    // Rebuild ambient outer road traffic fleet for this city's grid size
    while (trafficGroup.children.length > 0) {
      trafficGroup.remove(trafficGroup.children[0]);
    }
    const colors = [0xf59e0b, 0x0ea5e9, 0xef4444, 0x10b981, 0x3b82f6, 0xf97316];
    const fleet: AmbientTrafficCar[] = [];
    for (let i = 0; i < AMBIENT_TOTAL; i++) {
      const isBus = i % 4 === 0;
      const built = buildMiniTrafficCar(colors[i % colors.length], isBus, maxAniso);
      trafficGroup.add(built.group);
      fleet.push({
        group: built.group,
        brakeMat: built.brakeMat,
        laneIndex: i % 2,
        perimeterS: (i / AMBIENT_TOTAL) % 1,
        exitingOffroad: false,
        exitDist: 0,
      });
    }
    ambientTrafficRef.current = fleet;

    while (worldGroup.children.length > 0) {
      worldGroup.remove(worldGroup.children[0]);
    }
    runtimeMapRef.current.clear();

    const castShadows = renderer.shadowMap.enabled;
    vehicles.forEach((v, idx) => {
      const built = buildVehicleGroup(v, castShadows, maxAniso);
      const { x, z, rotY } = gridToWorldTransform(v, cityConfig.gridSize);
      built.group.position.set(x, 0, z);
      built.group.rotation.y = rotY;
      built.group.visible = !v.exited;
      worldGroup.add(built.group);

      const forwardDir = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY)).normalize();
      const turnRotY = rotY - Math.PI / 2;
      const turnDir = new THREE.Vector3(Math.sin(turnRotY), 0, Math.cos(turnRotY)).normalize();

      runtimeMapRef.current.set(v.id, {
        spec: v,
        group: built.group,
        hitbox: built.hitbox,
        bodyMat: built.bodyMat,
        wheels: built.wheels,
        teloletGroup: built.teloletGroup,
        arrowMesh: built.arrowMesh,
        arrowBaseY: built.arrowBaseY,
        strobeLeftMat: built.strobeLeftMat,
        strobeRightMat: built.strobeRightMat,
        rearZ: built.rearZ,
        basePos: new THREE.Vector3(x, 0, z),
        baseRotY: rotY,
        forwardDir,
        turnDir,
        idlePhase: idx * 0.7,
        animState: 'idle',
        animTime: 0,
        bumpDistance: 0.5,
        bumpStartPos: new THREE.Vector3(x, 0, z),
        squashTime: 0,
        teloletTimer: 0,
        exhaustCooldown: 0,
      });
    });
  }, [cityConfig, vehicles]);

  useEffect(() => {
    for (const v of vehicles) {
      const rt = runtimeMapRef.current.get(v.id);
      if (!rt) continue;
      rt.spec = v;
      if (!v.exited && rt.animState === 'idle') {
        rt.group.visible = true;
        rt.group.position.copy(rt.basePos);
        rt.group.rotation.set(0, rt.baseRotY, 0);
        rt.group.scale.set(1, 1, 1);
      }
    }
  }, [vehicles]);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-sky-50 p-6 text-center">
        <div className="max-w-md rounded-2xl border border-sky-200 bg-white p-6 shadow-sm">
          <h3 className="font-display text-base font-bold text-slate-900">
            Layar 3D Tidak Tersedia
          </h3>
          <p className="mt-2 text-xs text-slate-600">
            Browser membatasi grafis 3D WebGL. Silakan aktifkan akselerasi grafis atau muat ulang halaman.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="h-full w-full touch-none select-none overflow-hidden"
      data-cell-unit={CELL_UNIT}
    />
  );
};
