export type RainModeId = 'heavy' | 'storm' | 'flash';

export type ToolType = 'drain' | 'basin' | 'pump' | 'barrier' | 'garden';

export type ZoneId = 'west' | 'center' | 'east';

export type CameraPresetId = 'aerial' | 'street' | 'drain';

export type SimSpeed = 0 | 1 | 2;

export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type WaterStatus = 'normal' | 'warning' | 'critical';

export type GradeLetter = 'S' | 'A' | 'B' | 'C';

export interface RainModeConfig {
  id: RainModeId;
  name: string;
  subtitle: string;
  description: string;
  initialBudget: number;
  roundDurationSec: number;
  prepDurationSec: number;
  peakRainfallMmHr: number;
  baseRainfallMmHr: number;
  /** Multiplier applied to raw catchment inflow to match game time scale */
  inflowScale: number;
  /** Ideal optimal number of structures before extra units count as redundant */
  optimalStructuresPerType: Record<ToolType, number>;
  /** Maximum depth allowed before instant structural failure warning */
  criticalThresholdCm: number;
  /** Warning water threshold in cm */
  warningThresholdCm: number;
  accentColor: string;
}

export interface ToolConfig {
  type: ToolType;
  name: string;
  shortName: string;
  roleSummary: string;
  cost: number;
  buildTimeSec: number;
  hotkey: string;
  accentHex: string;
  /** Outflow contribution in cm/s when fully operational (drain pipes) */
  drainageCmPerSec: number;
  /** Active pump removal rate in cm/s */
  pumpCmPerSec: number;
  /** Underground storage buffer capacity in equivalent road-depth cm */
  basinCapacityCm: number;
  /** Rate at which basin absorbs excess road depth (cm/s) */
  basinAbsorbCmPerSec: number;
  /** Rate at which basin releases stored water back to outfall (cm/s) */
  basinReleaseCmPerSec: number;
  /** Surface runoff infiltration rate reduction (cm/s) */
  infiltrationCmPerSec: number;
  /** Building protection bonus depth in cm (barrier shields shops) */
  barrierProtectionCm: number;
  /** Redundancy score penalty if built beyond optimal threshold or duplicate side */
  redundancyPenalty: number;
}

export interface BuildSlotDef {
  id: string;
  type: ToolType;
  zone: ZoneId;
  side: 'north' | 'south';
  x: number;
  z: number;
  label: string;
  recommended: boolean;
}

export interface BuildSlotState extends BuildSlotDef {
  status: 'empty' | 'building' | 'active';
  buildProgress: number; // 0..1
  builtAtSec: number | null;
  clogFactor: number; // 0..1 (1 = fully clear, 0.35 = heavily clogged initial drain)
  redundancyFlagged: boolean;
  /** Visual fill ratio for retention basins (0..1) */
  storedWaterCm: number;
}

export interface VehicleState {
  id: number;
  lane: number; // 0,1 (+X), 2,3 (-X)
  x: number;
  z: number;
  speed: number;
  baseSpeed: number;
  length: number;
  kind: 'sedan' | 'suv' | 'van';
  colorHex: number;
  stalled: boolean;
  damaged: boolean;
  stalledTimer: number;
}

export interface ScoreDeltaEvent {
  id: number;
  delta: number;
  reason: string;
  createdAtMs: number;
}

export interface ScoreBreakdown {
  drainageBonus: number;
  trafficBonus: number;
  protectionBonus: number;
  budgetBonus: number;
  floodPenalty: number;
  trafficPenalty: number;
  damagePenalty: number;
  redundancyPenalty: number;
  totalScore: number;
  grade: GradeLetter;
  stars: number;
  survived: boolean;
  summaryText: string;
}

export interface RoadZoneState {
  id: ZoneId;
  depthCm: number;
  elevationOffsetCm: number;
  peakDepthCm: number;
  protectedShopDepthCm: number;
}

export interface SimulationState {
  mode: RainModeId;
  elapsedSec: number;
  roundDurationSec: number;
  prepDurationSec: number;
  timeRemainingSec: number;
  phaseLabel: string;
  isRaining: boolean;
  rainfallMmHr: number;
  inflowCmPerSec: number;
  outflowCmPerSec: number;
  netRateCmPerSec: number;
  budget: number;
  initialBudget: number;
  spentBudget: number;
  zones: Record<ZoneId, RoadZoneState>;
  maxDepthCm: number;
  avgDepthCm: number;
  historicalMaxDepthCm: number;
  waterStatus: WaterStatus;
  basinFillPercent: number;
  basinStoredCm: number;
  basinCapacityCm: number;
  slots: BuildSlotState[];
  vehicles: VehicleState[];
  stalledVehicles: number;
  damagedVehicles: number;
  buildingDamageEvents: number;
  trafficFlowPercent: number;
  score: number;
  drainageBonusAcc: number;
  trafficBonusAcc: number;
  protectionBonusAcc: number;
  floodPenaltyAcc: number;
  trafficPenaltyAcc: number;
  damagePenaltyAcc: number;
  redundancyPenaltyAcc: number;
  recentEvents: ScoreDeltaEvent[];
  nextEventId: number;
  severeFloodDurationSec: number;
  ended: boolean;
  survived: boolean;
}
