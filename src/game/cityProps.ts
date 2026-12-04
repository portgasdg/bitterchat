import * as THREE from 'three';
import type { CityLevelConfig } from '../types/game';
import {
  createParkingPadTextureSet,
  createRingRoadTextureSet,
  createSkyscraperTextures,
  createTerrainTextureSet,
  createWaterTextureSet,
  getCarvedBrickTextureSet,
  getCorrugatedRoofTexture,
  getFoliageTextureSet,
  getStoneTextureSet,
  getStripedUmbrellaTexture,
  getWoodBarkTextureSet,
} from './proceduralTextures';
import { CELL_UNIT } from './vehicleModels';

function buildCityLandmark(
  config: CityLevelConfig,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const g = new THREE.Group();
  const stoneTex = getStoneTextureSet(maxAnisotropy);
  const brickTex = getCarvedBrickTextureSet(maxAnisotropy);
  const woodTex = getWoodBarkTextureSet(maxAnisotropy);

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.58,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.68,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: config.isNight ? 0.65 : 0.28,
    metalness: 0.88,
    roughness: 0.18,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentHex,
    map: config.landmark === 'candi_bentar' ? brickTex.map : stoneTex.map,
    bumpMap: config.landmark === 'candi_bentar' ? brickTex.bumpMap : stoneTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.52,
  });
  const waterTex = createWaterTextureSet(maxAnisotropy);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    map: waterTex.map,
    bumpMap: waterTex.bumpMap,
    bumpScale: 0.05,
    emissive: 0x0284c7,
    emissiveIntensity: config.isNight ? 0.65 : 0.2,
    roughness: 0.16,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.72,
  });

  disposables.push(stoneMat, darkMat, goldMat, accentMat, waterMat, woodMat);

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.6, 3.6), darkMat);
  base.position.y = 0.3;
  g.add(base);

  if (config.landmark === 'bundaran_hi') {
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 0.45, 20), waterMat);
    pool.position.y = 0.7;
    g.add(pool);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 4.6, 12), stoneMat);
    column.position.y = 3.1;
    g.add(column);
    const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.14, 10, 18), goldMat);
    topRing.position.y = 5.6;
    g.add(topRing);
  } else if (config.landmark === 'candi_bentar') {
    for (const sx of [-1.05, 1.05]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.4, 0.95), accentMat);
      pillar.position.set(sx, 2.8, 0);
      g.add(pillar);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.4, 4), stoneMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(sx, 5.7, 0);
      g.add(cap);
    }
  } else if (config.landmark === 'monas' || config.landmark === 'tugu_jogja') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 2.4), stoneMat);
    deck.position.y = 1.0;
    g.add(deck);
    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 5.2, 4), stoneMat);
    obelisk.rotation.y = Math.PI / 4;
    obelisk.position.y = 4.0;
    g.add(obelisk);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.05, 6), goldMat);
    flame.position.y = 7.1;
    g.add(flame);
  } else if (config.landmark === 'gedung_sate' || config.landmark === 'jam_gadang') {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.6, 2.0), stoneMat);
    tower.position.y = 2.4;
    g.add(tower);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.65, 4), accentMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 5.0;
    g.add(roof);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.5, 6), goldMat);
    spire.position.y = 6.3;
    g.add(spire);
  } else if (config.landmark === 'ampera' || config.landmark === 'suramadu') {
    for (const sx of [-1.0, 1.0]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.2, 0.75), accentMat);
      pylon.position.set(sx, 3.2, 0);
      g.add(pylon);
    }
    const bridgeBar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.65), stoneMat);
    bridgeBar.position.set(0, 4.4, 0);
    g.add(bridgeBar);
  } else if (config.landmark === 'pinisi') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 3.2), woodMat);
    hull.position.y = 1.1;
    g.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 8), darkMat);
    mast.position.y = 3.4;
    g.add(mast);
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 1.8), stoneMat);
    sail.position.set(0, 3.6, 0.2);
    g.add(sail);
  } else {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 2.2, 10), stoneMat);
    drum.position.y = 1.7;
    g.add(drum);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      accentMat
    );
    dome.position.y = 2.8;
    g.add(dome);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 20), goldMat);
    ring.position.y = 4.4;
    ring.rotation.x = Math.PI / 6;
    g.add(ring);
  }

  g.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
      disposables.push((c as THREE.Mesh).geometry);
    }
  });
  return g;
}

function buildSkyscraper(
  height: number,
  colorHex: number,
  isNight: boolean,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const g = new THREE.Group();
  const facadeTex = createSkyscraperTextures(colorHex, isNight, maxAnisotropy);
  const facadeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: facadeTex.map,
    bumpMap: facadeTex.bumpMap,
    bumpScale: 0.05,
    emissive: isNight ? 0xfacc15 : 0x000000,
    emissiveMap: isNight ? facadeTex.map : null,
    emissiveIntensity: isNight ? 0.55 : 0,
    roughness: 0.36,
    metalness: 0.25,
  });
  const bodyGeo = new THREE.BoxGeometry(2.85, height, 2.85);
  const body = new THREE.Mesh(bodyGeo, facadeMat);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Rooftop mechanical crown
  const crownGeo = new THREE.BoxGeometry(1.9, 0.6, 1.9);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
  const crown = new THREE.Mesh(crownGeo, crownMat);
  crown.position.y = height + 0.3;
  g.add(crown);

  disposables.push(facadeTex.map, facadeTex.bumpMap, facadeMat, bodyGeo, crownGeo, crownMat);
  return g;
}

function buildTreeByStyle(
  style: CityLevelConfig['envStyle'],
  scale: number,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const tree = new THREE.Group();
  const barkTex = getWoodBarkTextureSet(maxAnisotropy);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.9,
  });
  disposables.push(trunkMat);

  if (style === 'highland_pine') {
    const pineTex = getFoliageTextureSet('pine', maxAnisotropy);
    const pineMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pineTex.map,
      bumpMap: pineTex.bumpMap,
      bumpScale: 0.05,
      roughness: 0.78,
    });
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.8, 7);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.9;
    tree.add(trunk);
    disposables.push(pineMat, trunkGeo);

    for (let i = 0; i < 3; i++) {
      const coneGeo = new THREE.ConeGeometry(1.15 - i * 0.25, 1.9, 7);
      const cone = new THREE.Mesh(coneGeo, pineMat);
      cone.position.y = 2.1 + i * 1.1;
      cone.castShadow = true;
      tree.add(cone);
      disposables.push(coneGeo);
    }
  } else if (style === 'rainforest') {
    const canopyTex = getFoliageTextureSet('canopy', maxAnisotropy);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: canopyTex.map,
      bumpMap: canopyTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.72,
    });
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.6, 7);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.3;
    tree.add(trunk);
    const domeGeo = new THREE.DodecahedronGeometry(1.45, 1);
    const dome = new THREE.Mesh(domeGeo, canopyMat);
    dome.position.y = 3.2;
    dome.castShadow = true;
    tree.add(dome);
    disposables.push(canopyMat, trunkGeo, domeGeo);
  } else {
    const palmTex = getFoliageTextureSet('palm', maxAnisotropy);
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: palmTex.map,
      bumpMap: palmTex.bumpMap,
      bumpScale: 0.04,
      roughness: 0.68,
    });
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 3.3, 7);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.65;
    trunk.castShadow = true;
    tree.add(trunk);
    disposables.push(leafMat, trunkGeo);

    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const frondGeo = new THREE.ConeGeometry(0.6, 2.0, 5);
      const frond = new THREE.Mesh(frondGeo, leafMat);
      frond.position.set(Math.cos(angle) * 0.72, 3.3, Math.sin(angle) * 0.72);
      frond.rotation.z = -Math.cos(angle) * 1.05;
      frond.rotation.x = Math.sin(angle) * 1.05;
      frond.castShadow = true;
      tree.add(frond);
      disposables.push(frondGeo);
    }
  }

  tree.scale.setScalar(scale);
  return tree;
}

export function buildCityEnvironment(
  config: CityLevelConfig,
  maxAnisotropy: number
): {
  envGroup: THREE.Group;
  trafficLightMats: THREE.MeshStandardMaterial[];
  disposables: Array<{ dispose: () => void }>;
} {
  const envGroup = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const trafficLightMats: THREE.MeshStandardMaterial[] = [];

  const gridSpan = config.gridSize * CELL_UNIT;
  const half = gridSpan / 2;

  // 1. Detailed Biome Ground Terrain (grass, coastal sand, urban concrete tiles, or Javanese cobbles)
  const terrainTex = createTerrainTextureSet(config, maxAnisotropy);
  const terrainGeo = new THREE.PlaneGeometry(190, 190);
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: terrainTex.map,
    bumpMap: terrainTex.bumpMap,
    bumpScale: 0.14,
    roughness: config.envStyle === 'river_water' ? 0.32 : 0.88,
    metalness: config.envStyle === 'river_water' ? 0.15 : 0.02,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.08;
  terrain.receiveShadow = true;
  envGroup.add(terrain);
  disposables.push(terrainTex.map, terrainTex.bumpMap, terrainGeo, terrainMat);

  // 2. Coastal ocean strip or River channel with wave caustic & bump textures
  if (config.envStyle === 'coastal_beach' || config.envStyle === 'river_water') {
    const waterTex = createWaterTextureSet(maxAnisotropy);
    const waterGeo = new THREE.PlaneGeometry(190, 68);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      map: waterTex.map,
      bumpMap: waterTex.bumpMap,
      bumpScale: 0.09,
      roughness: 0.14,
      metalness: 0.32,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.04, -half - 40);
    envGroup.add(water);
    disposables.push(waterGeo, waterMat);
  }

  // 3. Textured 2-Lane Indonesian Jalan Raya Ring Road (asphalt grain + tire tracks + curb + lane dividers + zebra cross)
  const roadSpan = gridSpan + 13.0;
  const roadCurbGeo = new THREE.BoxGeometry(roadSpan + 0.35, 0.05, roadSpan + 0.35);
  const roadCurbMat = new THREE.MeshStandardMaterial({
    color: config.isNight ? 0x334155 : 0x94a3b8,
    roughness: 0.85,
  });
  const roadCurb = new THREE.Mesh(roadCurbGeo, roadCurbMat);
  roadCurb.position.y = -0.045;
  roadCurb.receiveShadow = true;
  envGroup.add(roadCurb);
  disposables.push(roadCurbGeo, roadCurbMat);

  const ringRoadTex = createRingRoadTextureSet(config, maxAnisotropy);
  const roadTopGeo = new THREE.PlaneGeometry(roadSpan, roadSpan);
  const roadTopMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ringRoadTex.map,
    bumpMap: ringRoadTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadTop = new THREE.Mesh(roadTopGeo, roadTopMat);
  roadTop.rotation.x = -Math.PI / 2;
  roadTop.position.y = -0.012;
  roadTop.receiveShadow = true;
  envGroup.add(roadTop);
  disposables.push(ringRoadTex.map, ringRoadTex.bumpMap, roadTopGeo, roadTopMat);

  // 4. Inner Parking Bay Pad (Conblock paving blocks or coarse terminal asphalt + bump)
  const padTex = createParkingPadTextureSet(config, maxAnisotropy);
  const padGeo = new THREE.PlaneGeometry(gridSpan, gridSpan);
  const padMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: padTex.map,
    bumpMap: padTex.bumpMap,
    bumpScale: 0.055,
    roughness: 0.8,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.008;
  pad.receiveShadow = true;
  envGroup.add(pad);
  disposables.push(padTex.map, padTex.bumpMap, padGeo, padMat);

  // 5. Corner Traffic Light Poles (Lampu Lalu Lintas)
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.13, 3.2, 8);
  const boxGeo = new THREE.BoxGeometry(0.45, 1.0, 0.45);
  const bulbGeo = new THREE.SphereGeometry(0.22, 10, 10);
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.4,
  });
  disposables.push(poleGeo, boxGeo, bulbGeo, poleMat);

  const cornerCoords = [
    [-half - 0.9, -half - 0.9],
    [half + 0.9, -half - 0.9],
    [-half - 0.9, half + 0.9],
    [half + 0.9, half + 0.9],
  ];

  cornerCoords.forEach(([cx, cz]) => {
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(cx, 1.6, cz);
    pole.castShadow = true;
    envGroup.add(pole);

    const head = new THREE.Mesh(boxGeo, poleMat);
    head.position.set(cx, 3.25, cz);
    envGroup.add(head);

    const sigMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.4,
    });
    trafficLightMats.push(sigMat);
    disposables.push(sigMat);

    const bulb = new THREE.Mesh(bulbGeo, sigMat);
    bulb.position.set(cx, 3.9, cz);
    envGroup.add(bulb);
  });

  // 6. Landmark monument on the far-left plaza
  const landmark = buildCityLandmark(config, maxAnisotropy, disposables);
  landmark.position.set(-half - 6.8, 0, -half - 6.8);
  envGroup.add(landmark);

  // 7. City-specific outer buildings / props
  if (config.envStyle === 'metro_day' || config.envStyle === 'metro_night') {
    const towerPositions: [number, number, number, number][] = [
      [half + 8.5, -half - 5.5, 9.5, 0x475569],
      [half + 9.2, 2.0, 7.2, 0x64748b],
      [-half - 8.8, 3.5, 8.2, 0x334155],
      [-3.5, -half - 9.2, 10.5, 0x475569],
    ];
    towerPositions.forEach(([bx, bz, bh, col]) => {
      const b = buildSkyscraper(bh, col, config.isNight, maxAnisotropy, disposables);
      b.position.set(bx, 0, bz);
      envGroup.add(b);
    });
  } else if (config.envStyle === 'coastal_beach') {
    const umbColors = [0xf43f5e, 0xf59e0b, 0x0ea5e9, 0x10b981];
    umbColors.forEach((col, i) => {
      const umb = new THREE.Group();
      const poleGeoU = new THREE.CylinderGeometry(0.06, 0.06, 2.0, 6);
      const poleMatU = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
      const pole = new THREE.Mesh(poleGeoU, poleMatU);
      pole.position.y = 1.0;
      umb.add(pole);
      const topGeoU = new THREE.ConeGeometry(1.3, 0.6, 10);
      const topMatU = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getStripedUmbrellaTexture(col, maxAnisotropy),
        roughness: 0.65,
      });
      const top = new THREE.Mesh(topGeoU, topMatU);
      top.position.y = 2.1;
      top.castShadow = true;
      umb.add(top);
      umb.position.set(-half + 3 + i * 5.2, 0, -half - 7.8);
      envGroup.add(umb);
      disposables.push(poleGeoU, poleMatU, topGeoU, topMatU);
    });
  } else if (config.envStyle === 'heritage_jogja') {
    for (let i = -1; i <= 1; i++) {
      const lan = new THREE.Group();
      const postGeoL = new THREE.CylinderGeometry(0.1, 0.12, 2.8, 6);
      const post = new THREE.Mesh(postGeoL, poleMat);
      post.position.y = 1.4;
      lan.add(post);
      const glowGeoL = new THREE.BoxGeometry(0.5, 0.65, 0.5);
      const glowMatL = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
      });
      const glow = new THREE.Mesh(glowGeoL, glowMatL);
      glow.position.y = 3.0;
      lan.add(glow);
      lan.position.set(i * 6.5, 0, -half - 7.4);
      envGroup.add(lan);
      disposables.push(postGeoL, glowGeoL, glowMatL);
    }
  }

  // 8. Biome-matched trees around the outer boulevard
  const treePositions = [
    [half + 7.2, -half - 4.8],
    [half + 7.6, half + 5.8],
    [-half - 7.2, half + 6.0],
    [-half - 7.8, -1.5],
    [half + 7.9, -2.5],
    [3.5, -half - 7.8],
    [-3.5, half + 7.8],
  ];

  treePositions.forEach(([tx, tz], idx) => {
    const tree = buildTreeByStyle(
      config.envStyle,
      0.92 + (idx % 3) * 0.18,
      maxAnisotropy,
      disposables
    );
    tree.position.set(tx, 0, tz);
    envGroup.add(tree);
  });

  // 9. Indonesian Halte / Warung shelter on +X, -Z corner with corrugated roof & wooden bench
  const halte = new THREE.Group();
  const roofTex = getCorrugatedRoofTexture(config.accentHex, maxAnisotropy);
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: roofTex,
    bumpMap: roofTex,
    bumpScale: 0.04,
    roughness: 0.45,
    metalness: 0.2,
  });
  const woodTex = getWoodBarkTextureSet(maxAnisotropy);
  const benchMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.65,
  });
  const shelterGeo = new THREE.BoxGeometry(3.4, 0.22, 2.2);
  const shelterRoof = new THREE.Mesh(shelterGeo, roofMat);
  shelterRoof.position.y = 2.1;
  shelterRoof.castShadow = true;
  halte.add(shelterRoof);
  const benchGeo = new THREE.BoxGeometry(2.8, 0.75, 0.9);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.y = 0.375;
  bench.castShadow = true;
  halte.add(bench);
  halte.position.set(half + 6.4, 0, -half - 6.4);
  halte.rotation.y = -Math.PI / 4;
  envGroup.add(halte);
  disposables.push(roofMat, benchMat, shelterGeo, benchGeo);

  return { envGroup, trafficLightMats, disposables };
}
