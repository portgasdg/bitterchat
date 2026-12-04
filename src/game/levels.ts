import type {
  CityEnvStyle,
  CityLandmark,
  CityLevelConfig,
  VehicleSpec,
  VehicleType,
} from '../types/game';

function getLevelLayout(level: number): {
  gridSize: number;
  vehicleCount: number;
  difficultyLabel: string;
} {
  // Progressive difficulty on every single level from 1 (10 vehicles) up to 30 (50 vehicles)
  const gridByLevel = [
    7, 8, 8, 9, 9,
    10, 10, 10, 11, 11,
    11, 12, 12, 12, 12,
    13, 13, 13, 13, 13,
    14, 14, 14, 14, 14,
    14, 14, 14, 14, 14,
  ];
  const countByLevel = [
    10, 12, 14, 16, 18,
    20, 22, 24, 25, 27,
    28, 30, 32, 33, 35,
    36, 38, 39, 41, 42,
    43, 44, 45, 46, 47,
    48, 48, 49, 50, 50,
  ];
  const idx = Math.max(0, Math.min(29, level - 1));
  const difficultyLabel =
    level <= 4
      ? 'Pemula'
      : level <= 10
      ? 'Santai'
      : level <= 17
      ? 'Menengah'
      : level <= 24
      ? 'Menantang'
      : 'Ahli Nusantara';
  return {
    gridSize: gridByLevel[idx],
    vehicleCount: countByLevel[idx],
    difficultyLabel,
  };
}

interface RawCitySeed {
  level: number;
  city: string;
  district: string;
  province: string;
  landmark: CityLandmark;
  envStyle: CityEnvStyle;
  timeLabel: string;
  skyHex: number;
  groundHex: number;
  roadHex: number;
  padColorCss: string;
  accentHex: number;
  isNight: boolean;
}

const RAW_CITIES: RawCitySeed[] = [
  { level: 1, city: 'Jakarta Selatan', district: 'Terminal Blok M', province: 'DKI Jakarta', landmark: 'monas', envStyle: 'metro_day', timeLabel: 'Pagi Cerah', skyHex: 0x7dd3fc, groundHex: 0x4ade80, roadHex: 0x334155, padColorCss: '#475569', accentHex: 0xf59e0b, isNight: false },
  { level: 2, city: 'Jakarta Pusat', district: 'Bundaran HI', province: 'DKI Jakarta', landmark: 'bundaran_hi', envStyle: 'metro_night', timeLabel: 'Malam Lampu Kota', skyHex: 0x172554, groundHex: 0x1e293b, roadHex: 0x0f172a, padColorCss: '#1e293b', accentHex: 0x38bdf8, isNight: true },
  { level: 3, city: 'Bandung', district: 'Jalan Braga', province: 'Jawa Barat', landmark: 'gedung_sate', envStyle: 'highland_pine', timeLabel: 'Sejuk Berkabut', skyHex: 0x93c5fd, groundHex: 0x22c55e, roadHex: 0x3f3f46, padColorCss: '#52525b', accentHex: 0x10b981, isNight: false },
  { level: 4, city: 'Bogor', district: 'Kebun Raya Gate', province: 'Jawa Barat', landmark: 'gedung_sate', envStyle: 'rainforest', timeLabel: 'Hujan Rintik Segar', skyHex: 0x67e8f9, groundHex: 0x16a34a, roadHex: 0x334155, padColorCss: '#3f4c5e', accentHex: 0x4ade80, isNight: false },
  { level: 5, city: 'Yogyakarta', district: 'Malioboro', province: 'DI Yogyakarta', landmark: 'tugu_jogja', envStyle: 'heritage_jogja', timeLabel: 'Senja Emas', skyHex: 0xfdba74, groundHex: 0x84cc16, roadHex: 0x44403c, padColorCss: '#57534e', accentHex: 0xfbbf24, isNight: false },
  { level: 6, city: 'Surabaya', district: 'Tunjungan Plaza', province: 'Jawa Timur', landmark: 'suramadu', envStyle: 'metro_night', timeLabel: 'Senja Pelabuhan', skyHex: 0x1e1b4b, groundHex: 0x1e293b, roadHex: 0x18181b, padColorCss: '#27272a', accentHex: 0x0ea5e9, isNight: true },
  { level: 7, city: 'Semarang', district: 'Simpang Lima', province: 'Jawa Tengah', landmark: 'simpang_lima', envStyle: 'heritage_jogja', timeLabel: 'Siang Terang', skyHex: 0xbae6fd, groundHex: 0x4ade80, roadHex: 0x451a03, padColorCss: '#64544b', accentHex: 0xf97316, isNight: false },
  { level: 8, city: 'Medan', district: 'Lapangan Merdeka', province: 'Sumatera Utara', landmark: 'baiturrahman', envStyle: 'metro_day', timeLabel: 'Pagi Tropis', skyHex: 0xa5f3fc, groundHex: 0x34d399, roadHex: 0x334155, padColorCss: '#475569', accentHex: 0x14b8a6, isNight: false },
  { level: 9, city: 'Makassar', district: 'Pantai Losari', province: 'Sulawesi Selatan', landmark: 'pinisi', envStyle: 'coastal_beach', timeLabel: 'Angin Laut', skyHex: 0x38bdf8, groundHex: 0xfde68a, roadHex: 0x334155, padColorCss: '#475569', accentHex: 0xf43f5e, isNight: false },
  { level: 10, city: 'Denpasar', district: 'Kuta Sentral', province: 'Bali', landmark: 'candi_bentar', envStyle: 'coastal_beach', timeLabel: 'Sunset Pantai', skyHex: 0xfb7185, groundHex: 0xfef08a, roadHex: 0x44403c, padColorCss: '#57534e', accentHex: 0xf59e0b, isNight: false },
  { level: 11, city: 'Surakarta', district: 'Slamet Riyadi', province: 'Jawa Tengah', landmark: 'tugu_jogja', envStyle: 'heritage_jogja', timeLabel: 'Pagi Keraton', skyHex: 0xfde68a, groundHex: 0x65a30d, roadHex: 0x3f3f46, padColorCss: '#52525b', accentHex: 0xeab308, isNight: false },
  { level: 12, city: 'Malang', district: 'Alun-Alun Tugu', province: 'Jawa Timur', landmark: 'tugu_jogja', envStyle: 'highland_pine', timeLabel: 'Udara Pegunungan', skyHex: 0x7dd3fc, groundHex: 0x15803d, roadHex: 0x334155, padColorCss: '#475569', accentHex: 0x22c55e, isNight: false },
  { level: 13, city: 'Palembang', district: 'Jembatan Ampera', province: 'Sumatera Selatan', landmark: 'ampera', envStyle: 'river_water', timeLabel: 'Senja Sungai Musi', skyHex: 0xfca5a5, groundHex: 0x0284c7, roadHex: 0x27272a, padColorCss: '#3f3f46', accentHex: 0xef4444, isNight: false },
  { level: 14, city: 'Bukittinggi', district: 'Jam Gadang', province: 'Sumatera Barat', landmark: 'jam_gadang', envStyle: 'highland_pine', timeLabel: 'Puncak Minang', skyHex: 0x93c5fd, groundHex: 0x16a34a, roadHex: 0x3f3f46, padColorCss: '#52525b', accentHex: 0xf59e0b, isNight: false },
  { level: 15, city: 'Pekanbaru', district: 'Sudirman Hub', province: 'Riau', landmark: 'ampera', envStyle: 'metro_day', timeLabel: 'Siang Cerah', skyHex: 0x60a5fa, groundHex: 0x22c55e, roadHex: 0x1e293b, padColorCss: '#334155', accentHex: 0x10b981, isNight: false },
  { level: 16, city: 'Bandar Lampung', district: 'Tugu Adipura', province: 'Lampung', landmark: 'tugu_jogja', envStyle: 'coastal_beach', timeLabel: 'Selat Sunda', skyHex: 0x7dd3fc, groundHex: 0xfcd34d, roadHex: 0x334155, padColorCss: '#475569', accentHex: 0x0284c7, isNight: false },
  { level: 17, city: 'Bandung Selatan', district: 'Ciwidey Asri', province: 'Jawa Barat', landmark: 'gedung_sate', envStyle: 'highland_pine', timeLabel: 'Kabut Kawah', skyHex: 0xa5f3fc, groundHex: 0x059669, roadHex: 0x334155, padColorCss: '#475569', accentHex: 0x34d399, isNight: false },
  { level: 18, city: 'Depok', district: 'Margonda Raya', province: 'Jawa Barat', landmark: 'monas', envStyle: 'metro_night', timeLabel: 'Sore Ramai', skyHex: 0x312e81, groundHex: 0x1e293b, roadHex: 0x0f172a, padColorCss: '#1e293b', accentHex: 0xfbbf24, isNight: true },
  { level: 19, city: 'Tangerang', district: 'BSD City Terminal', province: 'Banten', landmark: 'bundaran_hi', envStyle: 'metro_day', timeLabel: 'Modern Hub', skyHex: 0x38bdf8, groundHex: 0x4ade80, roadHex: 0x1e293b, padColorCss: '#334155', accentHex: 0x06b6d4, isNight: false },
  { level: 20, city: 'Bekasi', district: 'Summarecon Plaza', province: 'Jawa Barat', landmark: 'monas', envStyle: 'metro_night', timeLabel: 'Malam Sibuk', skyHex: 0x1e293b, groundHex: 0x0f172a, roadHex: 0x18181b, padColorCss: '#27272a', accentHex: 0xf97316, isNight: true },
  { level: 21, city: 'Cirebon', district: 'Stasiun Kejaksan', province: 'Jawa Barat', landmark: 'simpang_lima', envStyle: 'heritage_jogja', timeLabel: 'Pantura Pagi', skyHex: 0xfed7aa, groundHex: 0x65a30d, roadHex: 0x44403c, padColorCss: '#57534e', accentHex: 0xf59e0b, isNight: false },
  { level: 22, city: 'Tasikmalaya', district: 'HZ Mustofa', province: 'Jawa Barat', landmark: 'gedung_sate', envStyle: 'rainforest', timeLabel: 'Lembah Priangan', skyHex: 0x6ee7b7, groundHex: 0x15803d, roadHex: 0x334155, padColorCss: '#475569', accentHex: 0x10b981, isNight: false },
  { level: 23, city: 'Purwokerto', district: 'Alun-Alun Satria', province: 'Jawa Tengah', landmark: 'simpang_lima', envStyle: 'highland_pine', timeLabel: 'Lereng Slamet', skyHex: 0x93c5fd, groundHex: 0x16a34a, roadHex: 0x334155, padColorCss: '#475569', accentHex: 0x22c55e, isNight: false },
  { level: 24, city: 'Kediri', district: 'Simpang Lima Gumul', province: 'Jawa Timur', landmark: 'simpang_lima', envStyle: 'heritage_jogja', timeLabel: 'Senja Jawa Timur', skyHex: 0xfde047, groundHex: 0x4d7c0f, roadHex: 0x3f3f46, padColorCss: '#52525b', accentHex: 0xfbbf24, isNight: false },
  { level: 25, city: 'Banjarmasin', district: 'Menara Pandang Siring', province: 'Kalimantan Selatan', landmark: 'ampera', envStyle: 'river_water', timeLabel: 'Sungai Martapura', skyHex: 0x38bdf8, groundHex: 0x0369a1, roadHex: 0x1e293b, padColorCss: '#334155', accentHex: 0x38bdf8, isNight: false },
  { level: 26, city: 'Balikpapan', district: 'Pantai Klandasan', province: 'Kalimantan Timur', landmark: 'pinisi', envStyle: 'coastal_beach', timeLabel: 'Teluk Borneo', skyHex: 0x60a5fa, groundHex: 0xfef08a, roadHex: 0x1e293b, padColorCss: '#334155', accentHex: 0x0ea5e9, isNight: false },
  { level: 27, city: 'Pontianak', district: 'Tugu Khatulistiwa', province: 'Kalimantan Barat', landmark: 'khatulistiwa', envStyle: 'river_water', timeLabel: 'Garis Ekuator', skyHex: 0xfbbf24, groundHex: 0x0ea5e9, roadHex: 0x27272a, padColorCss: '#3f3f46', accentHex: 0xf59e0b, isNight: false },
  { level: 28, city: 'Manado', district: 'Boulevard Megamas', province: 'Sulawesi Utara', landmark: 'pinisi', envStyle: 'coastal_beach', timeLabel: 'Pesisir Bunaken', skyHex: 0x0284c7, groundHex: 0xfde68a, roadHex: 0x1e293b, padColorCss: '#334155', accentHex: 0x2dd4bf, isNight: false },
  { level: 29, city: 'Jayapura', district: 'Danau Sentani', province: 'Papua', landmark: 'khatulistiwa', envStyle: 'rainforest', timeLabel: 'Timur Nusantara', skyHex: 0x7dd3fc, groundHex: 0x059669, roadHex: 0x1e293b, padColorCss: '#334155', accentHex: 0x34d399, isNight: false },
  { level: 30, city: 'Banda Aceh', district: 'Plaza Baiturrahman', province: 'Aceh', landmark: 'baiturrahman', envStyle: 'metro_night', timeLabel: 'Grand Finale', skyHex: 0x0f172a, groundHex: 0x1e293b, roadHex: 0x09090b, padColorCss: '#18181b', accentHex: 0xfbbf24, isNight: true },
];

export const CITY_LEVELS: CityLevelConfig[] = RAW_CITIES.map((c) => {
  const layout = getLevelLayout(c.level);
  return {
    ...c,
    ...layout,
  };
});

export function getCityConfig(level: number): CityLevelConfig {
  const idx = Math.max(0, Math.min(CITY_LEVELS.length - 1, level - 1));
  return CITY_LEVELS[idx];
}

function createRng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

interface VehicleTemplate {
  type: VehicleType;
  length: 2 | 3;
  liveryName: string;
  colorHex: number;
  accentHex: number;
}

const VEHICLE_PALETTES: VehicleTemplate[] = [
  { type: 'bus_akap', length: 3, liveryName: 'Bus AKAP Biru Emas', colorHex: 0x1d4ed8, accentHex: 0xfacc15 },
  { type: 'bus_akap', length: 3, liveryName: 'Bus AKAP Merah Telolet', colorHex: 0xdc2626, accentHex: 0xfef08a },
  { type: 'bus_akap', length: 3, liveryName: 'Bus AKAP Hijau Daun', colorHex: 0x16a34a, accentHex: 0xffffff },
  { type: 'bus_akap', length: 3, liveryName: 'Bus Pariwisata Oranye', colorHex: 0xea580c, accentHex: 0xfef08a },
  { type: 'bus_sekolah', length: 3, liveryName: 'Bus Sekolah Kuning', colorHex: 0xfacc15, accentHex: 0x1e293b },
  { type: 'transjakarta', length: 3, liveryName: 'Bus TransJakarta', colorHex: 0x0284c7, accentHex: 0xffffff },
  { type: 'angkot', length: 2, liveryName: 'Angkot Biru', colorHex: 0x0ea5e9, accentHex: 0xffffff },
  { type: 'angkot', length: 2, liveryName: 'Angkot Hijau', colorHex: 0x22c55e, accentHex: 0xfef08a },
  { type: 'angkot', length: 2, liveryName: 'Angkot Merah', colorHex: 0xef4444, accentHex: 0xffffff },
  { type: 'bajaj', length: 2, liveryName: 'Bajaj Oranye', colorHex: 0xf97316, accentHex: 0x1e293b },
  { type: 'bajaj', length: 2, liveryName: 'Bajaj Biru', colorHex: 0x2563eb, accentHex: 0xffffff },
];

function getCells(v: Pick<VehicleSpec, 'x' | 'z' | 'orientation' | 'length'>): [number, number][] {
  const cells: [number, number][] = [];
  for (let i = 0; i < v.length; i++) {
    const cx = v.orientation === 'H' ? v.x + i : v.x;
    const cz = v.orientation === 'V' ? v.z + i : v.z;
    cells.push([cx, cz]);
  }
  return cells;
}

export function isVehicleExitClear(
  target: VehicleSpec,
  allVehicles: VehicleSpec[],
  gridSize: number
): { clear: boolean; blocker?: VehicleSpec; stepsToEdge: number } {
  const occupied = new Map<string, VehicleSpec>();
  for (const v of allVehicles) {
    if (v.exited || v.id === target.id) continue;
    for (const [cx, cz] of getCells(v)) {
      occupied.set(`${cx},${cz}`, v);
    }
  }

  let steps = 0;
  if (target.orientation === 'H') {
    const startCol = target.dir === 1 ? target.x + target.length : target.x - 1;
    for (let col = startCol; col >= 0 && col < gridSize; col += target.dir) {
      steps++;
      const hit = occupied.get(`${col},${target.z}`);
      if (hit) {
        return { clear: false, blocker: hit, stepsToEdge: steps };
      }
    }
  } else {
    const startRow = target.dir === 1 ? target.z + target.length : target.z - 1;
    for (let row = startRow; row >= 0 && row < gridSize; row += target.dir) {
      steps++;
      const hit = occupied.get(`${target.x},${row}`);
      if (hit) {
        return { clear: false, blocker: hit, stepsToEdge: steps };
      }
    }
  }

  return { clear: true, stepsToEdge: steps };
}

export function findExitHint(vehicles: VehicleSpec[], gridSize: number): VehicleSpec | null {
  const active = vehicles.filter((v) => !v.exited);
  for (const v of active) {
    if (isVehicleExitClear(v, active, gridSize).clear) {
      return v;
    }
  }
  return null;
}

export function generateLevelVehicles(levelNumber: number): VehicleSpec[] {
  const config = getCityConfig(levelNumber);
  const gridSize = config.gridSize;
  const targetCount = config.vehicleCount;

  // Higher levels increase interlocking density + long-bus mix
  const busBias = Math.min(0.68, 0.45 + levelNumber * 0.008);
  const interlockWeight = 2.2 + levelNumber * 0.14;
  const randomness = Math.max(0.8, 3.0 - levelNumber * 0.07);

  for (let attempt = 0; attempt < 35; attempt++) {
    const rng = createRng(levelNumber * 9973 + attempt * 131 + 77);
    const grid: (string | null)[][] = Array.from({ length: gridSize }, () =>
      Array<string | null>(gridSize).fill(null)
    );
    const placed: VehicleSpec[] = [];

    for (let step = 0; step < targetCount; step++) {
      const wantBus = rng() < busBias;
      const pool = VEHICLE_PALETTES.filter((p) => (wantBus ? p.length === 3 : p.length === 2));
      const tpl = pool[Math.floor(rng() * pool.length)];

      const candidates: {
        x: number;
        z: number;
        orientation: 'H' | 'V';
        dir: 1 | -1;
        blockingScore: number;
      }[] = [];

      for (const orientation of ['H', 'V'] as const) {
        const maxX = orientation === 'H' ? gridSize - tpl.length : gridSize - 1;
        const maxZ = orientation === 'V' ? gridSize - tpl.length : gridSize - 1;

        for (let z = 0; z <= maxZ; z++) {
          for (let x = 0; x <= maxX; x++) {
            let free = true;
            for (let i = 0; i < tpl.length; i++) {
              const cx = orientation === 'H' ? x + i : x;
              const cz = orientation === 'V' ? z + i : z;
              if (grid[cz][cx] !== null) {
                free = false;
                break;
              }
            }
            if (!free) continue;

            for (const dir of [1, -1] as const) {
              let rayClear = true;
              if (orientation === 'H') {
                const start = dir === 1 ? x + tpl.length : x - 1;
                for (let col = start; col >= 0 && col < gridSize; col += dir) {
                  if (grid[z][col] !== null) {
                    rayClear = false;
                    break;
                  }
                }
              } else {
                const start = dir === 1 ? z + tpl.length : z - 1;
                for (let row = start; row >= 0 && row < gridSize; row += dir) {
                  if (grid[row][x] !== null) {
                    rayClear = false;
                    break;
                  }
                }
              }

              if (rayClear) {
                let adj = 0;
                for (let i = 0; i < tpl.length; i++) {
                  const cx = orientation === 'H' ? x + i : x;
                  const cz = orientation === 'V' ? z + i : z;
                  if (cx > 0 && grid[cz][cx - 1]) adj++;
                  if (cx < gridSize - 1 && grid[cz][cx + 1]) adj++;
                  if (cz > 0 && grid[cz - 1][cx]) adj++;
                  if (cz < gridSize - 1 && grid[cz + 1][cx]) adj++;
                }
                const centerDist = Math.abs(x - gridSize / 2) + Math.abs(z - gridSize / 2);
                const blockingScore =
                  adj * interlockWeight - centerDist * 0.35 + rng() * randomness;
                candidates.push({ x, z, orientation, dir, blockingScore });
              }
            }
          }
        }
      }

      if (candidates.length === 0) break;

      candidates.sort((a, b) => b.blockingScore - a.blockingScore);
      const topRatio = Math.max(0.12, 0.32 - levelNumber * 0.006);
      const topSlice = Math.max(1, Math.min(8, Math.floor(candidates.length * topRatio)));
      const pick = candidates[Math.floor(rng() * topSlice)];

      const id = `v_${levelNumber}_${targetCount - step}`;
      const vehicle: VehicleSpec = {
        id,
        type: tpl.type,
        liveryName: tpl.liveryName,
        x: pick.x,
        z: pick.z,
        orientation: pick.orientation,
        dir: pick.dir,
        length: tpl.length,
        colorHex: tpl.colorHex,
        accentHex: tpl.accentHex,
        exited: false,
      };

      for (const [cx, cz] of getCells(vehicle)) {
        grid[cz][cx] = id;
      }
      placed.push(vehicle);
    }

    if (placed.length === targetCount) {
      const result = placed.reverse();
      if (verifyLevelSolvable(result, gridSize)) {
        return result;
      }
    }
  }

  throw new Error(`Failed to generate level ${levelNumber}`);
}

export function verifyLevelSolvable(vehicles: VehicleSpec[], gridSize: number): boolean {
  const sim = vehicles.map((v) => ({ ...v, exited: false }));
  let remaining = sim.length;
  while (remaining > 0) {
    let moved = false;
    for (const v of sim) {
      if (v.exited) continue;
      if (isVehicleExitClear(v, sim, gridSize).clear) {
        v.exited = true;
        remaining--;
        moved = true;
      }
    }
    if (!moved) return false;
  }
  return true;
}

export const LANDMARK_LABELS: Record<CityLandmark, string> = {
  monas: 'Tugu Monas',
  bundaran_hi: 'Bundaran HI',
  gedung_sate: 'Gedung Sate',
  tugu_jogja: 'Tugu Jogja',
  suramadu: 'Jembatan Suramadu',
  ampera: 'Jembatan Ampera',
  jam_gadang: 'Jam Gadang',
  pinisi: 'Kapal Pinisi',
  candi_bentar: 'Gapura Bali',
  khatulistiwa: 'Tugu Khatulistiwa',
  simpang_lima: 'Gapura Kota',
  baiturrahman: 'Kubah Agung',
};
