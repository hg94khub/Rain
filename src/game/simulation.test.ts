import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFinalScoreBreakdown,
  createInitialState,
  getRainfallProfile,
  getToolPlacementError,
  placeStructure,
  skipPrepPhase,
  stepSimulation,
} from './simulation';
import { TOOLS } from './config';

test('initial state starts clean with full budget, zero water, and 22 build slots', () => {
  const s = createInitialState('heavy');
  assert.equal(s.mode, 'heavy');
  assert.equal(s.maxDepthCm, 0);
  assert.equal(s.slots.length, 22);
  assert.equal(s.trafficFlowPercent, 100);
  assert.equal(s.budget, s.initialBudget);
  assert.equal(s.isRaining, false);
});

test('placing a matching structure deducts budget, builds over time, and becomes active', () => {
  const s = createInitialState('heavy');
  const startBudget = s.budget;
  const res = placeStructure(s, 'drain-c-n', 'drain', 1000);
  assert.equal(res.ok, true);
  assert.equal(res.redundant, false);
  assert.equal(s.budget, startBudget - TOOLS.drain.cost);

  // Advance half build time -> still building
  for (let i = 0; i < 11; i++) stepSimulation(s, 0.1, 1100 + i * 100);
  const slotMid = s.slots.find((x) => x.id === 'drain-c-n')!;
  assert.equal(slotMid.status, 'building');

  // Advance past completion
  for (let i = 0; i < 15; i++) stepSimulation(s, 0.1, 2200 + i * 100);
  const slotDone = s.slots.find((x) => x.id === 'drain-c-n')!;
  assert.equal(slotDone.status, 'active');
  assert.equal(slotDone.clogFactor, 1);
});

test('wrong slot type or insufficient funds returns Thai error message', () => {
  const s = createInitialState('heavy');
  const wrongErr = getToolPlacementError(s, 'drain-c-n', 'pump');
  assert.ok(wrongErr && wrongErr.length > 0);

  s.budget = 1000;
  const poorErr = getToolPlacementError(s, 'drain-c-n', 'drain');
  assert.ok(poorErr && poorErr.includes('งบประมาณ'));
});

test('building beyond optimal threshold triggers redundancy penalty', () => {
  const s = createInitialState('heavy');
  // optimal pump count for heavy mode = 2
  assert.equal(placeStructure(s, 'pump-c-s', 'pump', 1000).redundant, false);
  assert.equal(placeStructure(s, 'pump-c-n', 'pump', 1100).redundant, false);
  const extra = placeStructure(s, 'pump-c2-n', 'pump', 1200);
  assert.equal(extra.ok, true);
  assert.equal(extra.redundant, true);
  assert.ok(s.redundancyPenaltyAcc > 0);
});

test('engineered defenses significantly reduce peak flood depth compared to doing nothing', () => {
  const baseline = createInitialState('storm');
  const engineered = createInitialState('storm');

  // Install balanced engineering defenses in prep phase
  placeStructure(engineered, 'drain-c-n', 'drain', 0);
  placeStructure(engineered, 'drain-c-s', 'drain', 0);
  placeStructure(engineered, 'drain-w-n', 'drain', 0);
  placeStructure(engineered, 'basin-w-s', 'basin', 0);
  placeStructure(engineered, 'pump-c-s', 'pump', 0);
  placeStructure(engineered, 'pump-c-n', 'pump', 0);
  placeStructure(engineered, 'barrier-c-s', 'barrier', 0);
  placeStructure(engineered, 'garden-w-n', 'garden', 0);

  // Let structures finish building
  for (let i = 0; i < 60; i++) {
    stepSimulation(baseline, 0.1, i * 100);
    stepSimulation(engineered, 0.1, i * 100);
  }

  skipPrepPhase(baseline);
  skipPrepPhase(engineered);

  // Run full storm
  for (let i = 0; i < 900; i++) {
    stepSimulation(baseline, 0.1, 6000 + i * 100);
    stepSimulation(engineered, 0.1, 6000 + i * 100);
  }

  assert.ok(
    engineered.historicalMaxDepthCm < baseline.historicalMaxDepthCm,
    `Expected engineered (${engineered.historicalMaxDepthCm.toFixed(1)}cm) < baseline (${baseline.historicalMaxDepthCm.toFixed(1)}cm)`
  );
  assert.ok(engineered.score > baseline.score, 'Engineered solution should outscore doing nothing');
});

test('rainfall profile is dry during prep and peaks during storm', () => {
  const prep = getRainfallProfile('heavy', 5, 95, 18);
  assert.equal(prep.isRaining, false);
  assert.equal(prep.mmHr, 0);

  const mid = getRainfallProfile('flash', 42, 95, 14);
  assert.equal(mid.isRaining, true);
  assert.ok(mid.mmHr > 140);
});

test('final score breakdown computes valid grade and budget bonus', () => {
  const s = createInitialState('heavy');
  s.survived = true;
  s.ended = true;
  s.drainageBonusAcc = 550;
  s.trafficBonusAcc = 240;
  s.protectionBonusAcc = 120;
  s.budget = s.initialBudget * 0.5;
  s.historicalMaxDepthCm = 14;

  const bd = calculateFinalScoreBreakdown(s);
  assert.equal(bd.grade, 'S');
  assert.equal(bd.stars, 4);
  assert.ok(bd.budgetBonus > 0);
});
