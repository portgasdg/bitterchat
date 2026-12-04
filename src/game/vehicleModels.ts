import * as THREE from 'three';
import type { VehicleSpec } from '../types/game';
import {
  getAlloyRimTexture,
  getBumperGrilleTexture,
  getCabinWindowTexture,
  getCorrugatedRoofTexture,
  getLedBoardTexture,
  getTireTexture,
  getVehicleBodyTexture,
} from './proceduralTextures';

export const CELL_UNIT = 1.95; // Roomy world units per grid cell

const tireBumpTex = getTireTexture(4);
const rimTex = getAlloyRimTexture(4);
const busWinTex = getCabinWindowTexture('bus', 4);
const angkotWinTex = getCabinWindowTexture('angkot', 4);
const bajajWinTex = getCabinWindowTexture('bajaj', 4);
const grilleTex = getBumperGrilleTexture(4);

const tireMat = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  bumpMap: tireBumpTex,
  bumpScale: 0.04,
  roughness: 0.9,
  metalness: 0.05,
});

const rimMat = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  map: rimTex,
  roughness: 0.24,
  metalness: 0.85,
});

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0x0f172a,
  map: angkotWinTex,
  roughness: 0.1,
  metalness: 0.28,
  clearcoat: 1.0,
  clearcoatRoughness: 0.08,
});

const busWindowMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  map: busWinTex,
  emissive: 0x1e3a8a,
  emissiveIntensity: 0.12,
  roughness: 0.1,
  metalness: 0.25,
  clearcoat: 1.0,
  clearcoatRoughness: 0.08,
});

const bajajWindowMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  map: bajajWinTex,
  roughness: 0.14,
  metalness: 0.2,
  clearcoat: 0.85,
});

const bumperMat = new THREE.MeshStandardMaterial({
  color: 0x64748b,
  map: grilleTex,
  bumpMap: grilleTex,
  bumpScale: 0.03,
  roughness: 0.55,
  metalness: 0.35,
});

const headlightMat = new THREE.MeshStandardMaterial({
  color: 0xfef9c3,
  emissive: 0xfde047,
  emissiveIntensity: 0.95,
  roughness: 0.15,
  metalness: 0.3,
});

const taillightMat = new THREE.MeshStandardMaterial({
  color: 0xef4444,
  emissive: 0xdc2626,
  emissiveIntensity: 0.8,
  roughness: 0.2,
});

const chevronMat = new THREE.MeshStandardMaterial({
  color: 0xfef08a,
  emissive: 0xf59e0b,
  emissiveIntensity: 0.65,
  roughness: 0.25,
});

const chromeMat = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  metalness: 0.9,
  roughness: 0.14,
});

const goldHornMat = new THREE.MeshStandardMaterial({
  color: 0xfbbf24,
  emissive: 0xd97706,
  emissiveIntensity: 0.25,
  metalness: 0.85,
  roughness: 0.18,
});

const contactShadowGeo = new THREE.PlaneGeometry(1, 1);
const contactShadowMat = new THREE.MeshBasicMaterial({
  color: 0x0f172a,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
});

const wheelGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.19, 16);
wheelGeo.rotateZ(Math.PI / 2);

const rimGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.205, 14);
rimGeo.rotateZ(Math.PI / 2);

const hornBellGeo = new THREE.ConeGeometry(0.08, 0.28, 10);
hornBellGeo.rotateX(Math.PI / 2);

function createChevronGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.34);
  shape.lineTo(0.27, -0.16);
  shape.lineTo(0.1, -0.07);
  shape.lineTo(0.1, -0.3);
  shape.lineTo(-0.1, -0.3);
  shape.lineTo(-0.1, -0.07);
  shape.lineTo(-0.27, -0.16);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: false,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

const sharedChevronGeo = createChevronGeometry();

function addWheel(
  group: THREE.Group,
  wheels: THREE.Group[],
  x: number,
  y: number,
  z: number,
  scale = 1
) {
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(x, y, z);
  wheelGroup.scale.setScalar(scale);

  const w = new THREE.Mesh(wheelGeo, tireMat);
  w.castShadow = true;
  wheelGroup.add(w);

  const r = new THREE.Mesh(rimGeo, rimMat);
  wheelGroup.add(r);

  group.add(wheelGroup);
  wheels.push(wheelGroup);
}

function buildTeloletHornRack(yPos: number, zPos: number): THREE.Group {
  const rack = new THREE.Group();
  rack.position.set(0, yPos, zPos);

  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 0.12), chromeMat);
  rack.add(bar);

  // Iconic 6-trumpet Basuri Telolet horns on Indonesian bus roof
  const offsets = [-0.4, -0.24, -0.08, 0.08, 0.24, 0.4];
  offsets.forEach((ox, idx) => {
    const horn = new THREE.Mesh(hornBellGeo, idx % 2 === 0 ? goldHornMat : chromeMat);
    const lenScale = 0.85 + (idx % 3) * 0.18;
    horn.scale.set(1, 1, lenScale);
    horn.position.set(ox, 0.07, 0.08);
    rack.add(horn);
  });

  return rack;
}

export interface BuiltVehicle {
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
}

export function buildVehicleGroup(
  spec: VehicleSpec,
  castShadows: boolean,
  maxAnisotropy = 4
): BuiltVehicle {
  const group = new THREE.Group();
  const totalLen = spec.length * CELL_UNIT - 0.36;
  const width = spec.type === 'bajaj' ? 1.18 : spec.length === 3 ? 1.48 : 1.36;
  const wheels: THREE.Group[] = [];
  let teloletGroup: THREE.Group | null = null;

  const bodyMap = getVehicleBodyTexture(
    spec.type,
    spec.colorHex,
    spec.accentHex,
    maxAnisotropy
  );

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: bodyMap,
    roughness: 0.26,
    metalness: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const roofTex = getCorrugatedRoofTexture(
    spec.type === 'bus_sekolah' ? spec.colorHex : spec.accentHex,
    maxAnisotropy
  );
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: roofTex,
    bumpMap: roofTex,
    bumpScale: 0.025,
    roughness: 0.42,
    metalness: 0.22,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex,
    roughness: 0.32,
    metalness: 0.22,
  });

  // Per-vehicle strobe materials for Indonesian bus strobo / dim flash animation
  const strobeLeftMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  const strobeRightMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });

  // Ground contact shadow plane
  const shadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  shadow.scale.set(width * 1.16, totalLen * 1.06, 1);
  group.add(shadow);

  let arrowMesh!: THREE.Mesh;
  let arrowBaseY = 1.8;

  if (spec.type === 'bus_akap' || spec.type === 'bus_sekolah') {
    const h = 1.98;

    // 1. Lower textured body chassis & bagasi panels
    const lowerHull = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.84, totalLen),
      bodyMat
    );
    lowerHull.position.y = 0.65;
    group.add(lowerHull);

    // 2. Chrome belt molding stripe
    const beltTrim = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.03, 0.07, totalLen * 0.96),
      chromeMat
    );
    beltTrim.position.y = 1.07;
    group.add(beltTrim);

    // 3. Upper panoramic passenger cabin with realistic tinted window mullions & seats
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.04, 0.84, totalLen - 0.06),
      busWindowMat
    );
    cabin.position.y = 1.48;
    group.add(cabin);

    // 4. Indonesian Jetbus "Topi" Visor dividing upper & lower front windshield
    const topiBar = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.02, 0.14, 0.14),
      bodyMat
    );
    topiBar.position.set(0, 1.44, totalLen / 2 - 0.01);
    group.add(topiBar);

    // 5. Pixel-Matrix Front Destination LED Board ("JKT - SOLO" / "BUS SEKOLAH")
    const ledTex = getLedBoardTexture(spec.type, maxAnisotropy);
    const ledSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.2, 0.07),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: ledTex,
        emissiveMap: ledTex,
        emissive: 0xffffff,
        emissiveIntensity: 1.15,
      })
    );
    ledSign.position.set(0, 1.76, totalLen / 2 - 0.005);
    group.add(ledSign);

    // 6. Ribbed Metallic Roof Cap
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.14, totalLen - 0.06),
      roofMat
    );
    roof.position.y = h - 0.04;
    group.add(roof);

    // 7. Rooftop Denso AC Pods with louver grille
    const acGeo = new THREE.BoxGeometry(0.76, 0.18, 1.15);
    const acMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      bumpMap: grilleTex,
      bumpScale: 0.02,
      roughness: 0.4,
    });
    const ac1 = new THREE.Mesh(acGeo, acMat);
    ac1.position.set(0, h + 0.11, -totalLen * 0.18);
    group.add(ac1);

    // 8. 6-Corong Klakson Telolet Basuri on front roof
    teloletGroup = buildTeloletHornRack(h + 0.06, totalLen * 0.28);
    group.add(teloletGroup);

    // 9. Flashing Indonesian Strobo LEDs on front brow
    const strobeL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.08), strobeLeftMat);
    strobeL.position.set(-0.34, 1.18, totalLen / 2 + 0.01);
    group.add(strobeL);

    const strobeR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.08), strobeRightMat);
    strobeR.position.set(0.34, 1.18, totalLen / 2 + 0.01);
    group.add(strobeR);

    // 10. Front Grille Bumper, Headlights, Taillights & License Plate
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.2, 0.14), bumperMat);
    fBumper.position.set(0, 0.3, totalLen / 2 + 0.02);
    group.add(fBumper);

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.12, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    plate.position.set(0, 0.32, totalLen / 2 + 0.08);
    group.add(plate);

    for (const sx of [-0.48, 0.48]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.06), headlightMat);
      hl.position.set(sx, 0.54, totalLen / 2 + 0.01);
      group.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.06), taillightMat);
      tl.position.set(sx, 0.62, -totalLen / 2 - 0.01);
      group.add(tl);
    }

    // 6-wheel AKAP stance with alloy spokes & tire tread
    for (const sx of [-width / 2 + 0.03, width / 2 - 0.03]) {
      addWheel(group, wheels, sx, 0.31, totalLen * 0.33, 1.1);
      addWheel(group, wheels, sx, 0.31, -totalLen * 0.22, 1.1);
      addWheel(group, wheels, sx, 0.31, -totalLen * 0.39, 1.1);
    }

    arrowBaseY = h + 0.36;
    arrowMesh = new THREE.Mesh(sharedChevronGeo, chevronMat);
    arrowMesh.scale.setScalar(1.18);
    arrowMesh.position.set(0, arrowBaseY, 0.05);
    group.add(arrowMesh);
  } else if (spec.type === 'transjakarta') {
    const h = 1.88;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(width, 0.78, totalLen), bodyMat);
    lower.position.y = 0.61;
    group.add(lower);

    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.03, 0.82, totalLen - 0.04),
      busWindowMat
    );
    upper.position.y = 1.39;
    group.add(upper);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.15, totalLen - 0.02),
      roofMat
    );
    roof.position.y = h - 0.04;
    group.add(roof);

    // Side BRT boarding door frame accent
    const doorMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      map: busWinTex,
      roughness: 0.22,
      clearcoat: 0.8,
    });
    const door = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 1.15, 0.95), doorMat);
    door.position.set(0, 1.0, 0.3);
    group.add(door);

    const ledTex = getLedBoardTexture('transjakarta', maxAnisotropy);
    const ledSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.2, 0.07),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: ledTex,
        emissiveMap: ledTex,
        emissive: 0xffffff,
        emissiveIntensity: 1.15,
      })
    );
    ledSign.position.set(0, 1.72, totalLen / 2 + 0.01);
    group.add(ledSign);

    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.18, totalLen * 0.45),
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        bumpMap: grilleTex,
        bumpScale: 0.02,
        roughness: 0.42,
      })
    );
    hvac.position.set(0, h + 0.11, -0.25);
    group.add(hvac);

    teloletGroup = buildTeloletHornRack(h + 0.05, totalLen * 0.28);
    group.add(teloletGroup);

    const strobeL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.07), strobeLeftMat);
    strobeL.position.set(-0.34, 1.12, totalLen / 2 + 0.01);
    group.add(strobeL);

    const strobeR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.07), strobeRightMat);
    strobeR.position.set(0.34, 1.12, totalLen / 2 + 0.01);
    group.add(strobeR);

    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.03, 0.16, 0.12), bumperMat);
    fBumper.position.set(0, 0.28, totalLen / 2 + 0.02);
    group.add(fBumper);

    for (const sx of [-0.46, 0.46]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.06), headlightMat);
      hl.position.set(sx, 0.5, totalLen / 2 + 0.01);
      group.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.06), taillightMat);
      tl.position.set(sx, 0.56, -totalLen / 2 - 0.01);
      group.add(tl);
    }

    for (const sx of [-width / 2 + 0.03, width / 2 - 0.03]) {
      addWheel(group, wheels, sx, 0.29, totalLen * 0.32, 1.05);
      addWheel(group, wheels, sx, 0.29, -totalLen * 0.32, 1.05);
    }

    arrowBaseY = h + 0.34;
    arrowMesh = new THREE.Mesh(sharedChevronGeo, chevronMat);
    arrowMesh.scale.setScalar(1.15);
    arrowMesh.position.set(0, arrowBaseY, 0.08);
    group.add(arrowMesh);
  } else if (spec.type === 'angkot') {
    const lower = new THREE.Mesh(new THREE.BoxGeometry(width - 0.06, 0.58, totalLen), bodyMat);
    lower.position.y = 0.5;
    group.add(lower);

    const band = new THREE.Mesh(new THREE.BoxGeometry(width - 0.02, 0.15, totalLen * 0.96), accentMat);
    band.position.y = 0.64;
    group.add(band);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.12, 0.52, totalLen * 0.84),
      glassMat
    );
    cabin.position.set(0, 1.02, -0.06);
    group.add(cabin);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.1, 0.12, totalLen * 0.86),
      roofMat
    );
    roof.position.set(0, 1.32, -0.06);
    group.add(roof);

    const rack = new THREE.Mesh(new THREE.BoxGeometry(width - 0.26, 0.1, totalLen * 0.55), bumperMat);
    rack.position.set(0, 1.42, -0.1);
    group.add(rack);

    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.14, 0.1), bumperMat);
    fBumper.position.set(0, 0.26, totalLen / 2 + 0.02);
    group.add(fBumper);

    for (const sx of [-0.4, 0.4]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.06), headlightMat);
      hl.position.set(sx, 0.48, totalLen / 2 + 0.01);
      group.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.06), taillightMat);
      tl.position.set(sx, 0.48, -totalLen / 2 - 0.01);
      group.add(tl);
    }

    for (const sx of [-width / 2 + 0.08, width / 2 - 0.08]) {
      addWheel(group, wheels, sx, 0.25, totalLen * 0.3, 0.92);
      addWheel(group, wheels, sx, 0.25, -totalLen * 0.3, 0.92);
    }

    arrowBaseY = 1.56;
    arrowMesh = new THREE.Mesh(sharedChevronGeo, chevronMat);
    arrowMesh.scale.setScalar(0.95);
    arrowMesh.position.set(0, arrowBaseY, 0);
    group.add(arrowMesh);
  } else {
    const rearHull = new THREE.Mesh(new THREE.BoxGeometry(width, 0.54, totalLen * 0.68), bodyMat);
    rearHull.position.set(0, 0.48, -totalLen * 0.14);
    group.add(rearHull);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.52, totalLen * 0.34), bodyMat);
    nose.position.set(0, 0.47, totalLen * 0.32);
    group.add(nose);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.46, 0.08),
      bajajWindowMat
    );
    windshield.position.set(0, 0.96, totalLen * 0.18);
    group.add(windshield);

    const canopyTex = getCorrugatedRoofTexture(
      spec.colorHex === 0xf97316 ? 0x1e293b : 0xe2e8f0,
      maxAnisotropy
    );
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: canopyTex,
      bumpMap: canopyTex,
      bumpScale: 0.025,
      roughness: 0.78,
    });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.12, totalLen * 0.78), canopyMat);
    canopy.position.set(0, 1.24, -0.08);
    group.add(canopy);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(width - 0.2, 0.2, 0.5), accentMat);
    seat.position.set(0, 0.78, -totalLen * 0.26);
    group.add(seat);

    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 12), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.6, totalLen * 0.49);
    group.add(hl);

    for (const sx of [-0.36, 0.36]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), taillightMat);
      tl.position.set(sx, 0.48, -totalLen * 0.49);
      group.add(tl);
    }

    addWheel(group, wheels, 0, 0.24, totalLen * 0.36, 0.85);
    addWheel(group, wheels, -width / 2 + 0.06, 0.24, -totalLen * 0.3, 0.85);
    addWheel(group, wheels, width / 2 - 0.06, 0.24, -totalLen * 0.3, 0.85);

    arrowBaseY = 1.42;
    arrowMesh = new THREE.Mesh(sharedChevronGeo, chevronMat);
    arrowMesh.scale.setScalar(0.9);
    arrowMesh.position.set(0, arrowBaseY, -0.04);
    group.add(arrowMesh);
  }

  if (castShadows) {
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && child !== shadow) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.26, 2.2, totalLen + 0.24),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 1.05;
  hitbox.layers.set(1);
  hitbox.userData.vehicleId = spec.id;
  group.add(hitbox);

  return {
    group,
    hitbox,
    bodyMat,
    wheels,
    teloletGroup,
    arrowMesh,
    arrowBaseY,
    strobeLeftMat,
    strobeRightMat,
    rearZ: -totalLen / 2 - 0.15,
  };
}

export function gridToWorldTransform(spec: VehicleSpec, gridSize: number): {
  x: number;
  z: number;
  rotY: number;
} {
  const half = (gridSize * CELL_UNIT) / 2;
  const centerCellX =
    spec.orientation === 'H' ? spec.x + spec.length / 2 : spec.x + 0.5;
  const centerCellZ =
    spec.orientation === 'V' ? spec.z + spec.length / 2 : spec.z + 0.5;

  const worldX = centerCellX * CELL_UNIT - half;
  const worldZ = centerCellZ * CELL_UNIT - half;

  let rotY = 0;
  if (spec.orientation === 'H') {
    rotY = spec.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
  } else {
    rotY = spec.dir === 1 ? 0 : Math.PI;
  }

  return { x: worldX, z: worldZ, rotY };
}
