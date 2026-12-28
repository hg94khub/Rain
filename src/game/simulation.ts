import {
  BASE_CLOGGED_DRAINAGE_CM_PER_SEC,
  FAILURE_DEPTH_CM,
  FAILURE_DURATION_SEC,
  INITIAL_BUILD_SLOTS,
  LANE_CENTERS_Z,
  RAIN_MODES,
  ROAD_HALF_LENGTH,
  SHOP_DAMAGE_DEPTH_CM,
  TOOLS,
  VEHICLE_PALETTE,
  VEHICLE_SLOW_DEPTH_CM,
  VEHICLE_STALL_DEPTH_CM,
  ZONE_ELEVATION_CM,
} from './config';
import type {
  GradeLetter,
  RainModeId,
  ScoreBreakdown,
  SimulationState,
  ToolType,
  VehicleState,
  WaterStatus,
  ZoneId,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function createInitialVehicles(): VehicleState[] {
  const vehicles: VehicleState[] = [];
  const kinds: Array<'sedan' | 'suv' | 'van'> = ['sedan', 'suv', 'van', 'sedan'];
  let id = 1;
  for (let lane = 0; lane < 4; lane++) {
    const count = lane % 2 === 0 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const dir = lane < 2 ? 1 : -1;
      const spread = (ROAD_HALF_LENGTH * 2) / count;
      const x = -ROAD_HALF_LENGTH + i * spread + lane * 4.5 + 3;
      const clampedX = ((x + ROAD_HALF_LENGTH) % (ROAD_HALF_LENGTH * 2)) - ROAD_HALF_LENGTH;
      const kind = kinds[(lane + i) % kinds.length];
      vehicles.push({
        id: id++,
        lane,
        x: clampedX,
        z: LANE_CENTERS_Z[lane],
        speed: (kind === 'van' ? 7.2 : kind === 'suv' ? 8.6 : 9.8) * dir,
        baseSpeed: kind === 'van' ? 7.2 : kind === 'suv' ? 8.6 : 9.8,
        length: kind === 'van' ? 4.8 : kind === 'suv' ? 4.4 : 4.1,
        kind,
        colorHex: VEHICLE_PALETTE[(id * 3 + lane) % VEHICLE_PALETTE.length],
        stalled: false,
        damaged: false,
        stalledTimer: 0,
      });
    }
  }
  return vehicles;
}

export function createInitialState(mode: RainModeId = 'heavy'): SimulationState {
  const cfg = RAIN_MODES[mode];
  return {
    mode,
    elapsedSec: 0,
    roundDurationSec: cfg.roundDurationSec,
    prepDurationSec: cfg.prepDurationSec,
    timeRemainingSec: cfg.roundDurationSec,
    phaseLabel: 'เตรียมพร้อมก่อนฝนตก',
    isRaining: false,
    rainfallMmHr: 0,
    inflowCmPerSec: 0,
    outflowCmPerSec: 0,
    netRateCmPerSec: 0,
    budget: cfg.initialBudget,
    initialBudget: cfg.initialBudget,
    spentBudget: 0,
    zones: {
      west: { id: 'west', depthCm: 0, elevationOffsetCm: ZONE_ELEVATION_CM.west, peakDepthCm: 0, protectedShopDepthCm: 0 },
      center: { id: 'center', depthCm: 0, elevationOffsetCm: ZONE_ELEVATION_CM.center, peakDepthCm: 0, protectedShopDepthCm: 0 },
      east: { id: 'east', depthCm: 0, elevationOffsetCm: ZONE_ELEVATION_CM.east, peakDepthCm: 0, protectedShopDepthCm: 0 },
    },
    maxDepthCm: 0,
    avgDepthCm: 0,
    historicalMaxDepthCm: 0,
    waterStatus: 'normal',
    basinFillPercent: 0,
    basinStoredCm: 0,
    basinCapacityCm: 0,
    slots: INITIAL_BUILD_SLOTS.map((s) => ({
      ...s,
      status: 'empty',
      buildProgress: 0,
      builtAtSec: null,
      clogFactor: s.type === 'drain' ? (s.zone === 'center' ? 0.35 : 0.55) : 1,
      redundancyFlagged: false,
      storedWaterCm: 0,
    })),
    vehicles: createInitialVehicles(),
    stalledVehicles: 0,
    damagedVehicles: 0,
    buildingDamageEvents: 0,
    trafficFlowPercent: 100,
    score: 100,
    drainageBonusAcc: 0,
    trafficBonusAcc: 0,
    protectionBonusAcc: 0,
    floodPenaltyAcc: 0,
    trafficPenaltyAcc: 0,
    damagePenaltyAcc: 0,
    redundancyPenaltyAcc: 0,
    recentEvents: [],
    nextEventId: 1,
    severeFloodDurationSec: 0,
    ended: false,
    survived: true,
  };
}

function addScoreEvent(state: SimulationState, delta: number, reason: string, nowMs: number): void {
  const rounded = Math.round(delta);
  if (rounded === 0) return;
  state.score = Math.max(0, state.score + rounded);
  state.recentEvents.push({
    id: state.nextEventId++,
    delta: rounded,
    reason,
    createdAtMs: nowMs,
  });
  if (state.recentEvents.length > 6) {
    state.recentEvents.shift();
  }
}

export function getRainfallProfile(
  mode: RainModeId,
  elapsedSec: number,
  roundDurationSec: number,
  prepDurationSec: number
): { mmHr: number; phaseLabel: string; isRaining: boolean } {
  if (elapsedSec < prepDurationSec) {
    return { mmHr: 0, phaseLabel: 'เตรียมพร้อมก่อนฝนตก', isRaining: false };
  }

  const cfg = RAIN_MODES[mode];
  const stormDuration = Math.max(10, roundDurationSec - prepDurationSec);
  const t = clamp((elapsedSec - prepDurationSec) / stormDuration, 0, 1);

  if (mode === 'heavy') {
    // Smooth build-up -> steady heavy -> taper off
    if (t < 0.25) {
      const k = t / 0.25;
      return {
        mmHr: cfg.baseRainfallMmHr + (cfg.peakRainfallMmHr * 0.72 - cfg.baseRainfallMmHr) * k,
        phaseLabel: 'ฝนเริ่มตกหนัก',
        isRaining: true,
      };
    }
    if (t < 0.72) {
      const wave = Math.sin((t - 0.25) * Math.PI * 3.1) * 0.12;
      return {
        mmHr: cfg.peakRainfallMmHr * (0.9 + wave),
        phaseLabel: 'ฝนตกหนักต่อเนื่อง',
        isRaining: true,
      };
    }
    const k = (t - 0.72) / 0.28;
    return {
      mmHr: cfg.peakRainfallMmHr * (1 - k * 0.85),
      phaseLabel: 'ฝนเริ่มซาลง',
      isRaining: t < 0.96,
    };
  }

  if (mode === 'storm') {
    // Double intense squall peaks
    const p1 = Math.exp(-Math.pow((t - 0.28) / 0.14, 2));
    const p2 = Math.exp(-Math.pow((t - 0.66) / 0.15, 2));
    const base = cfg.baseRainfallMmHr * (1 - t * 0.45);
    const peak = Math.max(p1, p2 * 1.05);
    const mmHr = base + (cfg.peakRainfallMmHr - base) * peak;
    const phaseLabel =
      peak > 0.72 ? 'พายุฤดูร้อนพีก' : t < 0.8 ? 'ฝนฟ้าคะนองกระโชก' : 'พายุอ่อนกำลัง';
    return { mmHr, phaseLabel, isRaining: t < 0.97 };
  }

  // Flash flood: dramatic wall of rain early, huge sustained surge, slow recede
  const surge = Math.exp(-Math.pow((t - 0.36) / 0.22, 2));
  const afterSurge = Math.exp(-Math.pow((t - 0.72) / 0.14, 2)) * 0.72;
  const envelope = clamp(Math.max(surge, afterSurge), 0, 1);
  const mmHr = cfg.baseRainfallMmHr * (1 - t * 0.6) + (cfg.peakRainfallMmHr - cfg.baseRainfallMmHr * 0.4) * envelope;
  const phaseLabel =
    envelope > 0.78 ? 'น้ำท่วมฉับพลันวิกฤต' : t < 0.2 ? 'กลุ่มเมฆฝนถล่ม' : t < 0.82 ? 'ฝนตกหนักมาก' : 'คลี่คลายหลังพายุ';
  return { mmHr, phaseLabel, isRaining: t < 0.97 };
}

export function getToolPlacementError(
  state: SimulationState,
  slotId: string,
  toolType: ToolType
): string | null {
  if (state.ended) return 'รอบการจำลองจบแล้ว';
  const slot = state.slots.find((s) => s.id === slotId);
  if (!slot) return 'ไม่พบตำแหน่งติดตั้ง';
  if (slot.type !== toolType) {
    return `ตำแหน่งนี้รองรับเฉพาะ "${TOOLS[slot.type].shortName}"`;
  }
  if (slot.status === 'building') return 'กำลังติดตั้งอยู่';
  if (slot.status === 'active') return 'ติดตั้งเรียบร้อยแล้ว';
  const cost = TOOLS[toolType].cost;
  if (state.budget < cost) {
    return `งบประมาณไม่เพียงพอ (ขาด ${(cost - state.budget).toLocaleString('th-TH')} บาท)`;
  }
  return null;
}

export function isPlacementRedundant(
  state: SimulationState,
  slotId: string,
  toolType: ToolType
): boolean {
  const cfg = RAIN_MODES[state.mode];
  const existingCount = state.slots.filter(
    (s) => s.type === toolType && (s.status === 'building' || s.status === 'active')
  ).length;
  if (existingCount >= cfg.optimalStructuresPerType[toolType]) {
    return true;
  }
  const slot = state.slots.find((s) => s.id === slotId);
  if (!slot) return false;
  // Two pumps on the exact same side or same type beyond needed on heavy rain
  if (toolType === 'pump' && state.mode === 'heavy') {
    const sameSide = state.slots.some(
      (s) =>
        s.type === 'pump' &&
        s.zone === slot.zone &&
        s.side === slot.side &&
        (s.status === 'building' || s.status === 'active')
    );
    if (sameSide) return true;
  }
  return false;
}

export function placeStructure(
  state: SimulationState,
  slotId: string,
  toolType: ToolType,
  nowMs = Date.now()
): { ok: boolean; error?: string; redundant?: boolean } {
  const err = getToolPlacementError(state, slotId, toolType);
  if (err) return { ok: false, error: err };

  const slot = state.slots.find((s) => s.id === slotId)!;
  const tool = TOOLS[toolType];
  const redundant = isPlacementRedundant(state, slotId, toolType);

  state.budget -= tool.cost;
  state.spentBudget += tool.cost;
  slot.status = 'building';
  slot.buildProgress = 0;
  slot.builtAtSec = state.elapsedSec;
  slot.redundancyFlagged = redundant;

  if (redundant) {
    state.redundancyPenaltyAcc += tool.redundancyPenalty;
    addScoreEvent(state, -tool.redundancyPenalty, `สร้างซ้ำซ้อน (${tool.shortName})`, nowMs);
  } else {
    // Immediate small planning bonus for proactive installation before storm peak
    const bonus = state.elapsedSec < state.prepDurationSec ? 25 : 15;
    state.drainageBonusAcc += bonus;
    addScoreEvent(state, bonus, `วางระบบ ${tool.shortName}`, nowMs);
  }

  return { ok: true, redundant };
}

export function skipPrepPhase(state: SimulationState): void {
  if (state.ended) return;
  if (state.elapsedSec < state.prepDurationSec) {
    const delta = state.prepDurationSec - state.elapsedSec;
    state.elapsedSec = state.prepDurationSec;
    state.timeRemainingSec = Math.max(0, state.timeRemainingSec - delta);
  }
}

function getZoneDepthForX(state: SimulationState, x: number): number {
  if (x < -10) return state.zones.west.depthCm;
  if (x > 10) return state.zones.east.depthCm;
  return state.zones.center.depthCm;
}

function stepVehicles(state: SimulationState, dt: number, nowMs: number): void {
  let activeSpeedRatioSum = 0;
  let stalled = 0;
  let newlyDamaged = 0;

  for (const v of state.vehicles) {
    const depth = getZoneDepthForX(state, v.x);
    const dir = v.lane < 2 ? 1 : -1;

    if (depth >= VEHICLE_STALL_DEPTH_CM) {
      v.stalled = true;
      v.stalledTimer += dt;
      v.speed = 0;
      if (v.stalledTimer > 2.8 && !v.damaged) {
        v.damaged = true;
        state.damagedVehicles += 1;
        newlyDamaged += 1;
      }
    } else {
      // Recover stalled cars slowly once water recedes below 18cm
      if (v.stalled && depth < 18) {
        v.stalled = false;
        v.stalledTimer = 0;
      }
      if (!v.stalled) {
        // Compute speed reduction due to water depth
        let factor = 1;
        if (depth > VEHICLE_SLOW_DEPTH_CM) {
          factor = clamp(1 - (depth - VEHICLE_SLOW_DEPTH_CM) / (VEHICLE_STALL_DEPTH_CM - VEHICLE_SLOW_DEPTH_CM) * 0.72, 0.28, 1);
        }

        // Simple car-following spacing so cars queue up behind stalled vehicles!
        let blocked = false;
        for (const other of state.vehicles) {
          if (other.id === v.id || other.lane !== v.lane) continue;
          const dx = (other.x - v.x) * dir;
          const minGap = (v.length + other.length) * 0.5 + 3.2;
          if (dx > 0 && dx < minGap) {
            blocked = true;
            break;
          }
          if (dx > 0 && dx < minGap + 4.0) {
            factor = Math.min(factor, 0.35);
          }
        }

        v.speed = blocked ? 0 : v.baseSpeed * factor * dir;
      }
    }

    v.x += v.speed * dt;
    // Wrap vehicles cleanly around road corridor
    if (dir > 0 && v.x > ROAD_HALF_LENGTH + 4) {
      v.x = -ROAD_HALF_LENGTH - 4;
      v.damaged = false;
      v.stalled = false;
      v.stalledTimer = 0;
    } else if (dir < 0 && v.x < -ROAD_HALF_LENGTH - 4) {
      v.x = ROAD_HALF_LENGTH + 4;
      v.damaged = false;
      v.stalled = false;
      v.stalledTimer = 0;
    }

    if (v.stalled) stalled += 1;
    activeSpeedRatioSum += Math.abs(v.speed) / Math.max(0.01, v.baseSpeed);
  }

  state.stalledVehicles = stalled;
  state.trafficFlowPercent = Math.round(
    clamp((activeSpeedRatioSum / Math.max(1, state.vehicles.length)) * 100, 0, 100)
  );

  if (newlyDamaged > 0) {
    const pen = newlyDamaged * 55;
    state.damagePenaltyAcc += pen;
    addScoreEvent(state, -pen, `รถดับ/เสียหายจากน้ำท่วม ${newlyDamaged} คัน`, nowMs);
  }
}

export function stepSimulation(
  state: SimulationState,
  rawDt: number,
  nowMs = Date.now()
): void {
  if (state.ended) return;
  const dt = clamp(rawDt, 0, 0.1);
  if (dt <= 0) return;

  const cfg = RAIN_MODES[state.mode];
  state.elapsedSec += dt;
  state.timeRemainingSec = Math.max(0, state.roundDurationSec - state.elapsedSec);

  // 1. Update build progress on installing structures
  for (const slot of state.slots) {
    if (slot.status === 'building') {
      const tool = TOOLS[slot.type];
      slot.buildProgress = clamp(slot.buildProgress + dt / Math.max(0.1, tool.buildTimeSec), 0, 1);
      if (slot.buildProgress >= 1) {
        slot.status = 'active';
        slot.clogFactor = 1;
        addScoreEvent(state, 10, `ติดตั้ง ${tool.shortName} เสร็จสิ้น`, nowMs);
      }
    }
  }

  // 2. Compute rainfall intensity
  const profile = getRainfallProfile(
    state.mode,
    state.elapsedSec,
    state.roundDurationSec,
    state.prepDurationSec
  );
  state.rainfallMmHr = profile.mmHr;
  state.phaseLabel = profile.phaseLabel;
  state.isRaining = profile.isRaining;

  const baseInflow = profile.mmHr * cfg.inflowScale;

  // 3. Aggregate hydraulic capacities
  let drainOutflow = 0;
  let pumpOutflow = 0;
  let infiltrationOutflow = 0;
  let totalBasinCap = 0;
  let totalBasinStored = 0;
  let barrierProtectionByZone: Record<ZoneId, number> = { west: 0, center: 0, east: 0 };

  for (const slot of state.slots) {
    const tool = TOOLS[slot.type];
    if (slot.type === 'drain') {
      if (slot.status === 'active') {
        drainOutflow += tool.drainageCmPerSec;
      } else {
        drainOutflow += BASE_CLOGGED_DRAINAGE_CM_PER_SEC * slot.clogFactor;
      }
    } else if (slot.type === 'pump' && slot.status === 'active') {
      pumpOutflow += tool.pumpCmPerSec;
    } else if (slot.type === 'garden' && slot.status === 'active') {
      infiltrationOutflow += tool.infiltrationCmPerSec;
    } else if (slot.type === 'barrier' && slot.status === 'active') {
      barrierProtectionByZone[slot.zone] = Math.max(
        barrierProtectionByZone[slot.zone],
        tool.barrierProtectionCm
      );
    } else if (slot.type === 'basin' && slot.status === 'active') {
      totalBasinCap += tool.basinCapacityCm;
      totalBasinStored += slot.storedWaterCm;
    }
  }

  // 4. Water mass balance using weighted surface depth (center dip accumulates faster)
  const centerDepth = state.zones.center.depthCm;
  const effectiveInflow = Math.max(0, baseInflow - (profile.isRaining ? infiltrationOutflow * 0.45 : 0));

  // Hydraulic head increases gravity pipe efficiency slightly as depth rises
  const headFactor = 0.72 + clamp(centerDepth / 25, 0, 0.75);
  const gravityDrain = drainOutflow * headFactor;
  const activePump = centerDepth > 0.6 ? pumpOutflow * clamp(centerDepth / 4, 0.25, 1) : 0;
  const extraInfiltration = centerDepth > 0.3 ? infiltrationOutflow * 0.55 : 0;

  let basinDelta = 0; // positive = absorbing road floodwater into tank
  let avgRoadDepth = (state.zones.west.depthCm + state.zones.center.depthCm + state.zones.east.depthCm) / 3;

  const preBasinNet = effectiveInflow - (gravityDrain + activePump + extraInfiltration);

  // Basins actively absorb peak excess when road water > 1.8 cm, and release slowly once rain eases
  if (totalBasinCap > 0) {
    for (const slot of state.slots) {
      if (slot.type !== 'basin' || slot.status !== 'active') continue;
      const tool = TOOLS.basin;
      if (avgRoadDepth > 1.8 && slot.storedWaterCm < tool.basinCapacityCm && preBasinNet > -0.2) {
        const room = tool.basinCapacityCm - slot.storedWaterCm;
        const absorb = Math.min(room, tool.basinAbsorbCmPerSec * dt, Math.max(0, avgRoadDepth - 1.5));
        slot.storedWaterCm += absorb;
        basinDelta += absorb / dt;
      } else if (profile.mmHr < 30 && slot.storedWaterCm > 0) {
        const release = Math.min(slot.storedWaterCm, tool.basinReleaseCmPerSec * dt);
        slot.storedWaterCm -= release;
      }
    }
    totalBasinStored = state.slots
      .filter((s) => s.type === 'basin' && s.status === 'active')
      .reduce((sum, s) => sum + s.storedWaterCm, 0);
  }

  state.basinCapacityCm = totalBasinCap;
  state.basinStoredCm = totalBasinStored;
  state.basinFillPercent = totalBasinCap > 0 ? Math.round((totalBasinStored / totalBasinCap) * 100) : 0;

  const totalOutflow = gravityDrain + activePump + extraInfiltration + basinDelta;
  state.inflowCmPerSec = effectiveInflow;
  state.outflowCmPerSec = totalOutflow;
  state.netRateCmPerSec = effectiveInflow - totalOutflow;

  // Apply water depth change to the 3 road elevation segments (center is lowest dip)
  const deltaAvgCm = state.netRateCmPerSec * dt * 1.12;
  const centerTarget = Math.max(0, state.zones.center.depthCm + deltaAvgCm * 1.35);
  state.zones.center.depthCm = clamp(centerTarget, 0, 62);

  // Water spills outward from center dip into west & east once it rises above elevation difference
  const westFromSpill = Math.max(0, state.zones.center.depthCm - state.zones.west.elevationOffsetCm * 1.3);
  const eastFromSpill = Math.max(0, state.zones.center.depthCm - state.zones.east.elevationOffsetCm * 1.3);
  const westLocal = Math.max(0, state.zones.west.depthCm + deltaAvgCm * 0.72);
  const eastLocal = Math.max(0, state.zones.east.depthCm + deltaAvgCm * 0.72);
  state.zones.west.depthCm = clamp(Math.max(westLocal, westFromSpill), 0, 56);
  state.zones.east.depthCm = clamp(Math.max(eastLocal, eastFromSpill), 0, 56);

  // Track peaks and shophouse exposure (reduced by flood barriers)
  let maxDepth = 0;
  let sumDepth = 0;
  (['west', 'center', 'east'] as ZoneId[]).forEach((zId) => {
    const z = state.zones[zId];
    if (z.depthCm > z.peakDepthCm) z.peakDepthCm = z.depthCm;
    z.protectedShopDepthCm = Math.max(0, z.depthCm - barrierProtectionByZone[zId]);
    if (z.depthCm > maxDepth) maxDepth = z.depthCm;
    sumDepth += z.depthCm;
  });

  state.maxDepthCm = maxDepth;
  state.avgDepthCm = sumDepth / 3;
  if (maxDepth > state.historicalMaxDepthCm) {
    state.historicalMaxDepthCm = maxDepth;
  }

  let status: WaterStatus = 'normal';
  if (maxDepth >= cfg.criticalThresholdCm) status = 'critical';
  else if (maxDepth >= cfg.warningThresholdCm) status = 'warning';
  state.waterStatus = status;

  // 5. Update vehicles & traffic flow
  stepVehicles(state, dt, nowMs);

  // 6. Real-time continuous scoring (only once storm begins so idle prep doesn't inflate/deflate)
  if (state.elapsedSec >= state.prepDurationSec) {
    // (+) Fast drainage & low water level reward
    if (maxDepth < cfg.warningThresholdCm) {
      const gain = (profile.isRaining ? 4.8 : 2.2) * dt;
      state.drainageBonusAcc += gain;
      state.score += gain;
    } else if (state.netRateCmPerSec < -0.15) {
      const gain = 2.6 * dt;
      state.drainageBonusAcc += gain;
      state.score += gain;
    }

    // (+) Smooth traffic flow reward
    if (state.trafficFlowPercent >= 78) {
      const gain = 3.2 * dt;
      state.trafficBonusAcc += gain;
      state.score += gain;
    }

    // (+) Building protection reward (barrier actively keeping shops dry!)
    const anyShopExposed =
      state.zones.center.protectedShopDepthCm >= SHOP_DAMAGE_DEPTH_CM ||
      state.zones.west.protectedShopDepthCm >= SHOP_DAMAGE_DEPTH_CM ||
      state.zones.east.protectedShopDepthCm >= SHOP_DAMAGE_DEPTH_CM;

    if (!anyShopExposed && maxDepth >= SHOP_DAMAGE_DEPTH_CM) {
      const gain = 4.2 * dt;
      state.protectionBonusAcc += gain;
      state.score += gain;
    } else if (anyShopExposed) {
      const pen = 5.4 * dt;
      state.damagePenaltyAcc += pen;
      state.score = Math.max(0, state.score - pen);
      if (Math.floor(state.elapsedSec * 0.5) !== Math.floor((state.elapsedSec - dt) * 0.5)) {
        state.buildingDamageEvents += 1;
        addScoreEvent(state, -18, 'น้ำท่วมเข้าอาคารร้านค้า', nowMs);
      }
    }

    // (-) Flood level exceeding warning / critical threshold
    if (maxDepth >= cfg.criticalThresholdCm) {
      const pen = 7.2 * dt;
      state.floodPenaltyAcc += pen;
      state.score = Math.max(0, state.score - pen);
    } else if (maxDepth >= cfg.warningThresholdCm) {
      const pen = 2.8 * dt;
      state.floodPenaltyAcc += pen;
      state.score = Math.max(0, state.score - pen);
    }

    // (-) Traffic jam penalty
    if (state.stalledVehicles > 0 || state.trafficFlowPercent < 55) {
      const pen = (1.8 + state.stalledVehicles * 1.4) * dt;
      state.trafficPenaltyAcc += pen;
      state.score = Math.max(0, state.score - pen);
    }
  }

  // Prune old floating events (> 1.8s)
  state.recentEvents = state.recentEvents.filter((e) => nowMs - e.createdAtMs < 1800);

  // 7. Severe flood defeat condition
  if (maxDepth >= FAILURE_DEPTH_CM) {
    state.severeFloodDurationSec += dt;
    if (state.severeFloodDurationSec >= FAILURE_DURATION_SEC) {
      state.ended = true;
      state.survived = false;
      return;
    }
  } else {
    state.severeFloodDurationSec = Math.max(0, state.severeFloodDurationSec - dt * 0.5);
  }

  // 8. Round completion
  if (state.timeRemainingSec <= 0) {
    state.ended = true;
    state.survived = true;
  }
}

export function computeGrade(totalScore: number, survived: boolean, peakDepthCm: number): {
  grade: GradeLetter;
  stars: number;
  summaryText: string;
} {
  if (!survived) {
    return {
      grade: 'C',
      stars: 1,
      summaryText: 'ระดับน้ำท่วมขังสูงเกินวิกฤตต่อเนื่อง ลองเพิ่มการลอกท่อและเครื่องสูบน้ำก่อนพายุพีก',
    };
  }
  if (totalScore >= 900 && peakDepthCm < 24) {
    return {
      grade: 'S',
      stars: 4,
      summaryText: 'ยอดเยี่ยมมาก! ระบบระบายน้ำทำงานสมดุล คุ้มค่างบประมาณ และปกป้องถนนได้สมบูรณ์แบบ',
    };
  }
  if (totalScore >= 650 && peakDepthCm < 32) {
    return {
      grade: 'A',
      stars: 3,
      summaryText: 'ทำได้ดีมาก การระบายน้ำและการจราจรไหลลื่น มีจุดปรับปรุงเล็กน้อยช่วงฝนพีก',
    };
  }
  if (totalScore >= 380) {
    return {
      grade: 'B',
      stars: 2,
      summaryText: 'ผ่านเกณฑ์มาตรฐาน แต่ยังมีน้ำท่วมขังบางช่วง ลองผสมผสานแก้มลิงใต้ดินและแนวกั้นน้ำ',
    };
  }
  return {
    grade: 'C',
    stars: 1,
    summaryText: 'ผ่านแบบเฉียดฉิว ควรเร่งลอกท่อจุดต่ำสุดกลางถนนและลดการสร้างโครงสร้างซ้ำซ้อน',
  };
}

export function calculateFinalScoreBreakdown(state: SimulationState): ScoreBreakdown {
  const budgetRatio = state.initialBudget > 0 ? clamp(state.budget / state.initialBudget, 0, 1) : 0;
  // Budget efficiency bonus only applies properly when player survived and kept water reasonable
  const budgetBonus = state.survived ? Math.round(budgetRatio * 260) : 0;

  const drainageBonus = Math.round(state.drainageBonusAcc);
  const trafficBonus = Math.round(state.trafficBonusAcc);
  const protectionBonus = Math.round(state.protectionBonusAcc);
  const floodPenalty = Math.round(state.floodPenaltyAcc);
  const trafficPenalty = Math.round(state.trafficPenaltyAcc);
  const damagePenalty = Math.round(state.damagePenaltyAcc);
  const redundancyPenalty = Math.round(state.redundancyPenaltyAcc);

  const rawTotal =
    100 +
    drainageBonus +
    trafficBonus +
    protectionBonus +
    budgetBonus -
    floodPenalty -
    trafficPenalty -
    damagePenalty -
    redundancyPenalty;

  const totalScore = Math.max(0, Math.round(rawTotal));
  const { grade, stars, summaryText } = computeGrade(
    totalScore,
    state.survived,
    state.historicalMaxDepthCm
  );

  return {
    drainageBonus,
    trafficBonus,
    protectionBonus,
    budgetBonus,
    floodPenalty,
    trafficPenalty,
    damagePenalty,
    redundancyPenalty,
    totalScore,
    grade,
    stars,
    survived: state.survived,
    summaryText,
  };
}
