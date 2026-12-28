import type { BuildSlotDef, RainModeConfig, RainModeId, ToolConfig, ToolType } from './types';

export const AUTHOR_NAME = 'นายทัศนัย ทองโยง';
export const GAME_TITLE = 'แก้ไขปัญหาน้ำท่วมขังบนถนนเมื่อฝนตกหนัก';

export const RAIN_MODE_ORDER: RainModeId[] = ['heavy', 'storm', 'flash'];

export const RAIN_MODES: Record<RainModeId, RainModeConfig> = {
  heavy: {
    id: 'heavy',
    name: 'ฝนตกหนัก',
    subtitle: 'ระดับมาตรฐาน',
    description: 'ฝนตกต่อเนื่องยาวนาน เหมาะสำหรับเรียนรู้การวางระบบระบายน้ำและบริหารงบประมาณ',
    initialBudget: 520000,
    roundDurationSec: 95,
    prepDurationSec: 18,
    peakRainfallMmHr: 95,
    baseRainfallMmHr: 28,
    inflowScale: 0.041,
    optimalStructuresPerType: {
      drain: 4,
      basin: 2,
      pump: 2,
      barrier: 2,
      garden: 2,
    },
    warningThresholdCm: 15,
    criticalThresholdCm: 30,
    accentColor: '#38bdf8',
  },
  storm: {
    id: 'storm',
    name: 'พายุฤดูร้อน',
    subtitle: 'ระดับท้าทาย',
    description: 'ฝนกระโชกเป็นระลอกพร้อมลมแรง ปริมาณน้ำสะสมเร็ว ต้องผสมผสานบ่อหน่วงน้ำและเครื่องสูบน้ำ',
    initialBudget: 620000,
    roundDurationSec: 95,
    prepDurationSec: 15,
    peakRainfallMmHr: 145,
    baseRainfallMmHr: 38,
    inflowScale: 0.040,
    optimalStructuresPerType: {
      drain: 5,
      basin: 3,
      pump: 2,
      barrier: 2,
      garden: 2,
    },
    warningThresholdCm: 15,
    criticalThresholdCm: 30,
    accentColor: '#f59e0b',
  },
  flash: {
    id: 'flash',
    name: 'น้ำท่วมฉับพลัน',
    subtitle: 'ระดับวิกฤต',
    description: 'พายุฝนสุดขั้วระดับประวัติการณ์ น้ำหลากเข้าสู่แอ่งถนนกลางอย่างรวดเร็ว ต้องวางแผนเฉียบคม',
    initialBudget: 740000,
    roundDurationSec: 95,
    prepDurationSec: 14,
    peakRainfallMmHr: 195,
    baseRainfallMmHr: 52,
    inflowScale: 0.036,
    optimalStructuresPerType: {
      drain: 6,
      basin: 3,
      pump: 3,
      barrier: 4,
      garden: 3,
    },
    warningThresholdCm: 15,
    criticalThresholdCm: 30,
    accentColor: '#f43f5e',
  },
};

export const TOOL_ORDER: ToolType[] = ['drain', 'basin', 'pump', 'barrier', 'garden'];

export const TOOLS: Record<ToolType, ToolConfig> = {
  drain: {
    type: 'drain',
    name: 'ขยายท่อระบายน้ำ / ลอกท่อ',
    shortName: 'ลอก/ขยายท่อ',
    roleSummary: 'เปิดทางน้ำหลัก เพิ่มอัตราการระบายลงท่อใต้ดิน',
    cost: 65000,
    buildTimeSec: 2.2,
    hotkey: '1',
    accentHex: '#0ea5e9',
    drainageCmPerSec: 0.58,
    pumpCmPerSec: 0,
    basinCapacityCm: 0,
    basinAbsorbCmPerSec: 0,
    basinReleaseCmPerSec: 0,
    infiltrationCmPerSec: 0,
    barrierProtectionCm: 0,
    redundancyPenalty: 45,
  },
  basin: {
    type: 'basin',
    name: 'บ่อหน่วงน้ำ / แก้มลิงใต้ดิน',
    shortName: 'แก้มลิงใต้ดิน',
    roleSummary: 'กักเก็บน้ำส่วนเกินช่วงฝนพีก แล้วค่อยปล่อยออก',
    cost: 115000,
    buildTimeSec: 3.4,
    hotkey: '2',
    accentHex: '#14b8a6',
    drainageCmPerSec: 0,
    pumpCmPerSec: 0,
    basinCapacityCm: 28,
    basinAbsorbCmPerSec: 1.55,
    basinReleaseCmPerSec: 0.62,
    infiltrationCmPerSec: 0.08,
    barrierProtectionCm: 0,
    redundancyPenalty: 75,
  },
  pump: {
    type: 'pump',
    name: 'เครื่องสูบน้ำแรงดันสูง',
    shortName: 'เครื่องสูบน้ำ',
    roleSummary: 'สูบน้ำท่วมขังออกสู่คลองหลักด้วยกำลังสูง',
    cost: 105000,
    buildTimeSec: 2.6,
    hotkey: '3',
    accentHex: '#f59e0b',
    drainageCmPerSec: 0,
    pumpCmPerSec: 1.28,
    basinCapacityCm: 0,
    basinAbsorbCmPerSec: 0,
    basinReleaseCmPerSec: 0,
    infiltrationCmPerSec: 0,
    barrierProtectionCm: 0,
    redundancyPenalty: 85,
  },
  barrier: {
    type: 'barrier',
    name: 'ทางลาด / แนวกั้นน้ำชั่วคราว',
    shortName: 'แนวกั้นน้ำ',
    roleSummary: 'ป้องกันน้ำไหลเข้าร้านค้าและนำทางน้ำลงท่อ',
    cost: 50000,
    buildTimeSec: 1.8,
    hotkey: '4',
    accentHex: '#fb923c',
    drainageCmPerSec: 0.14,
    pumpCmPerSec: 0,
    basinCapacityCm: 0,
    basinAbsorbCmPerSec: 0,
    basinReleaseCmPerSec: 0,
    infiltrationCmPerSec: 0,
    barrierProtectionCm: 24,
    redundancyPenalty: 40,
  },
  garden: {
    type: 'garden',
    name: 'พื้นซึมน้ำ / สวนฝน',
    shortName: 'สวนฝน/ซึมน้ำ',
    roleSummary: 'ดูดซับน้ำฝนบริเวณฟุตบาท ลดน้ำหลากลงผิวถนน',
    cost: 70000,
    buildTimeSec: 2.4,
    hotkey: '5',
    accentHex: '#22c55e',
    drainageCmPerSec: 0,
    pumpCmPerSec: 0,
    basinCapacityCm: 0,
    basinAbsorbCmPerSec: 0,
    basinReleaseCmPerSec: 0,
    infiltrationCmPerSec: 0.44,
    barrierProtectionCm: 0,
    redundancyPenalty: 50,
  },
};

export const ROAD_HALF_LENGTH = 44;
export const LANE_CENTERS_Z = [2.0, 5.0, -2.0, -5.0] as const;

export const INITIAL_BUILD_SLOTS: BuildSlotDef[] = [
  // 6 Drain pipe hotspots along both curbs (center ones are lowest risk spots)
  { id: 'drain-c-n', type: 'drain', zone: 'center', side: 'north', x: 0, z: -6.0, label: 'ท่อระบายกลาง (เหนือ)', recommended: true },
  { id: 'drain-c-s', type: 'drain', zone: 'center', side: 'south', x: 0, z: 6.0, label: 'ท่อระบายกลาง (ใต้)', recommended: true },
  { id: 'drain-w-n', type: 'drain', zone: 'west', side: 'north', x: -20, z: -6.0, label: 'ท่อระบายตะวันตก (เหนือ)', recommended: true },
  { id: 'drain-w-s', type: 'drain', zone: 'west', side: 'south', x: -20, z: 6.0, label: 'ท่อระบายตะวันตก (ใต้)', recommended: true },
  { id: 'drain-e-n', type: 'drain', zone: 'east', side: 'north', x: 20, z: -6.0, label: 'ท่อระบายตะวันออก (เหนือ)', recommended: false },
  { id: 'drain-e-s', type: 'drain', zone: 'east', side: 'south', x: 20, z: 6.0, label: 'ท่อระบายตะวันออก (ใต้)', recommended: false },

  // 4 Retention Basins under sidewalk plazas
  { id: 'basin-w-s', type: 'basin', zone: 'west', side: 'south', x: -14, z: 8.85, label: 'แก้มลิงใต้ดิน A (ตะวันตก)', recommended: true },
  { id: 'basin-e-n', type: 'basin', zone: 'east', side: 'north', x: 14, z: -8.85, label: 'แก้มลิงใต้ดิน B (ตะวันออก)', recommended: true },
  { id: 'basin-w-n', type: 'basin', zone: 'west', side: 'north', x: -14, z: -8.85, label: 'แก้มลิงใต้ดิน C (เสริม)', recommended: false },
  { id: 'basin-e-s', type: 'basin', zone: 'east', side: 'south', x: 14, z: 8.85, label: 'แก้มลิงใต้ดิน D (เสริม)', recommended: false },

  // 4 High-Capacity Pump Stations along the central low dip
  { id: 'pump-c-s', type: 'pump', zone: 'center', side: 'south', x: -7.5, z: 7.4, label: 'สถานีสูบน้ำหลัก 1 (ใต้)', recommended: true },
  { id: 'pump-c-n', type: 'pump', zone: 'center', side: 'north', x: 7.5, z: -7.4, label: 'สถานีสูบน้ำหลัก 2 (เหนือ)', recommended: true },
  { id: 'pump-c2-n', type: 'pump', zone: 'center', side: 'north', x: -7.5, z: -7.4, label: 'สถานีสูบน้ำเสริม 3 (เหนือ)', recommended: false },
  { id: 'pump-c2-s', type: 'pump', zone: 'center', side: 'south', x: 7.5, z: 7.4, label: 'สถานีสูบน้ำเสริม 4 (ใต้)', recommended: false },

  // 4 Flood Barriers protecting the shophouse facades
  { id: 'barrier-c-s', type: 'barrier', zone: 'center', side: 'south', x: 0, z: 9.85, label: 'แนวกั้นน้ำร้านค้ากลาง (ใต้)', recommended: true },
  { id: 'barrier-c-n', type: 'barrier', zone: 'center', side: 'north', x: 0, z: -9.85, label: 'แนวกั้นน้ำร้านค้ากลาง (เหนือ)', recommended: true },
  { id: 'barrier-w-s', type: 'barrier', zone: 'west', side: 'south', x: -20, z: 9.85, label: 'แนวกั้นน้ำร้านค้าตะวันตก', recommended: false },
  { id: 'barrier-e-n', type: 'barrier', zone: 'east', side: 'north', x: 20, z: -9.85, label: 'แนวกั้นน้ำร้านค้าตะวันออก', recommended: false },

  // 4 Permeable Pavement / Rain Gardens
  { id: 'garden-w-n', type: 'garden', zone: 'west', side: 'north', x: -26, z: -8.8, label: 'สวนฝน/พื้นซึมน้ำ A', recommended: true },
  { id: 'garden-e-s', type: 'garden', zone: 'east', side: 'south', x: 26, z: 8.8, label: 'สวนฝน/พื้นซึมน้ำ B', recommended: true },
  { id: 'garden-w-s', type: 'garden', zone: 'west', side: 'south', x: -26, z: 8.8, label: 'สวนฝน/พื้นซึมน้ำ C', recommended: false },
  { id: 'garden-e-n', type: 'garden', zone: 'east', side: 'north', x: 26, z: -8.8, label: 'สวนฝน/พื้นซึมน้ำ D', recommended: false },
];

export const VEHICLE_PALETTE = [
  0xe2e8f0, // pearl white
  0x334155, // slate dark
  0x2563eb, // civic blue
  0xdc2626, // ruby red
  0x0f766e, // teal metallic
  0xd97706, // amber bronze
  0x64748b, // silver steel
  0x475569, // charcoal
];

export const ZONE_ELEVATION_CM = {
  west: 7,
  center: 0,
  east: 5,
} as const;

export const VEHICLE_STALL_DEPTH_CM = 25;
export const VEHICLE_SLOW_DEPTH_CM = 8;
export const SHOP_DAMAGE_DEPTH_CM = 20;
export const FAILURE_DEPTH_CM = 48;
export const FAILURE_DURATION_SEC = 10;
export const BASE_CLOGGED_DRAINAGE_CM_PER_SEC = 0.24; // Per un-upgraded drain (6 * 0.24 = 1.44 total baseline)
