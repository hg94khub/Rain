/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { HudOverlay } from './components/HudOverlay';
import { InstructionsModal } from './components/InstructionsModal';
import { ResultModal } from './components/ResultModal';
import { TitleScreen } from './components/TitleScreen';
import { TOOL_ORDER, TOOLS } from './game/config';
import {
  calculateFinalScoreBreakdown,
  createInitialState,
  placeStructure,
  skipPrepPhase,
  stepSimulation,
} from './game/simulation';
import type {
  CameraPresetId,
  GameScreenState,
  RainModeId,
  ScoreBreakdown,
  SimSpeed,
  SimulationState,
  ToolType,
} from './game/types';
import { FloodSceneController } from './scene/FloodScene';

const BEST_SCORE_KEY = 'flood_sim_best_score_v1';

function readBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_KEY);
    const val = raw ? Number(raw) : 0;
    return Number.isFinite(val) && val > 0 ? Math.round(val) : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): number {
  const prev = readBestScore();
  const next = Math.max(prev, Math.round(score));
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<FloodSceneController | null>(null);

  const isAutostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [selectedMode, setSelectedMode] = useState<RainModeId>('heavy');
  const [screen, setScreen] = useState<GameScreenState>(isAutostart ? 'playing' : 'title');
  const [simSnap, setSimSnap] = useState<SimulationState>(() => createInitialState('heavy'));
  const [selectedTool, setSelectedTool] = useState<ToolType | null>('drain');
  const [hoveredSlotId, setHoveredSlotId] = useState<string | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('aerial');
  const [cutawayForced, setCutawayForced] = useState(false);
  const [simSpeed, setSimSpeed] = useState<SimSpeed>(1);
  const [muted, setMuted] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    text: string;
    tone: 'error' | 'warn' | 'ok';
  } | null>(null);
  const [resultBreakdown, setResultBreakdown] = useState<ScoreBreakdown | null>(null);
  const [bestScore, setBestScore] = useState<number>(() => readBestScore());

  // Mutable refs for 60Hz WebGL scene without re-mounting canvas
  const simRef = useRef<SimulationState>(simSnap);
  const screenRef = useRef<GameScreenState>(screen);
  const toolRef = useRef<ToolType | null>(selectedTool);
  const cutawayRef = useRef<boolean>(cutawayForced);
  const speedRef = useRef<SimSpeed>(simSpeed);
  const lastHudSyncRef = useRef<number>(0);
  const feedbackTimerRef = useRef<number | null>(null);
  const prevActiveCountRef = useRef<number>(0);

  useEffect(() => {
    screenRef.current = screen;
    document.body.dataset.state = screen;
  }, [screen]);

  useEffect(() => {
    toolRef.current = selectedTool;
  }, [selectedTool]);

  useEffect(() => {
    cutawayRef.current = cutawayForced;
  }, [cutawayForced]);

  useEffect(() => {
    speedRef.current = simSpeed;
  }, [simSpeed]);

  const showFeedback = useCallback((text: string, tone: 'error' | 'warn' | 'ok') => {
    setFeedbackMsg({ text, tone });
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackMsg(null);
    }, 2600);
  }, []);

  const syncHudSnapshot = useCallback(() => {
    const s = simRef.current;
    setSimSnap({
      ...s,
      zones: {
        west: { ...s.zones.west },
        center: { ...s.zones.center },
        east: { ...s.zones.east },
      },
      slots: s.slots.map((sl) => ({ ...sl })),
      recentEvents: [...s.recentEvents],
    });
  }, []);

  const handleSlotClick = useCallback(
    (slotId: string) => {
      if (screenRef.current !== 'playing') return;
      soundEngine.unlock();
      const s = simRef.current;
      const slot = s.slots.find((sl) => sl.id === slotId);
      if (!slot) return;

      // Smart touch-friendly behavior: if no tool selected or tapping an empty slot directly, allow placing if matching tool selected
      const chosenTool = toolRef.current ?? slot.type;
      const res = placeStructure(s, slotId, chosenTool, Date.now());
      if (!res.ok) {
        soundEngine.playError();
        showFeedback(res.error ?? 'ไม่สามารถติดตั้งในตำแหน่งนี้ได้', 'error');
        return;
      }

      if (chosenTool !== toolRef.current) {
        setSelectedTool(chosenTool);
      }

      soundEngine.playPlace(res.redundant);
      if (res.redundant) {
        showFeedback(
          `ติดตั้ง ${TOOLS[chosenTool].shortName} แล้ว (หักคะแนนซ้ำซ้อน -${TOOLS[chosenTool].redundancyPenalty})`,
          'warn'
        );
      } else {
        showFeedback(`เริ่มติดตั้ง ${TOOLS[chosenTool].shortName} (${TOOLS[chosenTool].buildTimeSec.toFixed(1)} วิ)`, 'ok');
      }
      syncHudSnapshot();
    },
    [showFeedback, syncHudSnapshot]
  );

  // Mount Three.js scene ONCE
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const controller = new FloodSceneController(mount, {
      onSlotClick: handleSlotClick,
      onSlotHover: (slotId) => setHoveredSlotId(slotId),
      onSimTick: (rawDt) => {
        const scr = screenRef.current;
        const s = simRef.current;
        if (scr === 'title') {
          // Keep background vehicles cruising smoothly on title showcase!
          const dt = Math.min(rawDt, 0.05);
          for (const v of s.vehicles) {
            const dir = v.lane < 2 ? 1 : -1;
            v.x += v.baseSpeed * 0.72 * dir * dt;
            if (dir > 0 && v.x > 48) v.x = -48;
            if (dir < 0 && v.x < -48) v.x = 48;
          }
          soundEngine.updateRain(0, true);
          return;
        }

        if (scr !== 'playing' || speedRef.current === 0 || s.ended) {
          soundEngine.updateRain(0, true);
          return;
        }

        const simDt = Math.min(rawDt, 0.05) * speedRef.current;
        const stepCount = speedRef.current === 2 ? 2 : 1;
        const partDt = simDt / stepCount;
        const nowMs = Date.now();
        for (let i = 0; i < stepCount; i++) {
          stepSimulation(s, partDt, nowMs);
        }

        // Play chime when any construction finishes
        const activeNow = s.slots.filter((sl) => sl.status === 'active').length;
        if (activeNow > prevActiveCountRef.current) {
          soundEngine.playBuildComplete();
        }
        prevActiveCountRef.current = activeNow;

        soundEngine.updateRain(s.isRaining ? Math.min(1, s.rainfallMmHr / 120) : 0, false);

        if (s.ended) {
          const bd = calculateFinalScoreBreakdown(s);
          const nextBest = saveBestScore(bd.totalScore);
          setBestScore(nextBest);
          setResultBreakdown(bd);
          setScreen('gameover');
          soundEngine.playResult(bd.survived);
          syncHudSnapshot();
          return;
        }

        const tNow = performance.now();
        if (tNow - lastHudSyncRef.current >= 120) {
          lastHudSyncRef.current = tNow;
          syncHudSnapshot();
        }
      },
      getSimState: () => simRef.current,
      getScreenState: () => screenRef.current,
      getSelectedTool: () => toolRef.current,
      getCutawayForced: () => cutawayRef.current,
    });

    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
      soundEngine.dispose();
    };
  }, [handleSlotClick, syncHudSnapshot]);

  const startRound = useCallback(
    (mode: RainModeId) => {
      soundEngine.unlock();
      soundEngine.playClick();
      const fresh = createInitialState(mode);
      simRef.current = fresh;
      prevActiveCountRef.current = 0;
      setSelectedMode(mode);
      setResultBreakdown(null);
      setSelectedTool('drain');
      setSimSpeed(1);
      setCameraPreset('aerial');
      setCutawayForced(false);
      setFeedbackMsg(null);
      setInstructionsOpen(false);
      setScreen('playing');
      controllerRef.current?.resetVehiclesAndStructures();
      controllerRef.current?.setCameraPreset('aerial');
      syncHudSnapshot();
      (document.activeElement as HTMLElement | null)?.blur?.();
    },
    [syncHudSnapshot]
  );

  const handleReturnTitle = useCallback(() => {
    soundEngine.playClick();
    const fresh = createInitialState(selectedMode);
    simRef.current = fresh;
    prevActiveCountRef.current = 0;
    setResultBreakdown(null);
    setInstructionsOpen(false);
    setCutawayForced(false);
    setScreen('title');
    controllerRef.current?.resetVehiclesAndStructures();
    syncHudSnapshot();
  }, [selectedMode, syncHudSnapshot]);

  const handleCameraPreset = useCallback((preset: CameraPresetId) => {
    soundEngine.playClick();
    setCameraPreset(preset);
    if (preset === 'drain') setCutawayForced(true);
    else setCutawayForced(false);
    controllerRef.current?.setCameraPreset(preset);
  }, []);

  const handleToggleCutaway = useCallback(() => {
    soundEngine.playClick();
    setCutawayForced((prev) => !prev);
  }, []);

  const handleSetSpeed = useCallback((speed: SimSpeed) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setSimSpeed(speed);
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    setMuted((prev) => {
      soundEngine.setMuted(!prev);
      return !prev;
    });
  }, []);

  const handleSkipPrep = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    skipPrepPhase(simRef.current);
    syncHudSnapshot();
  }, [syncHudSnapshot]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (instructionsOpen) {
        if (e.key === 'Escape') setInstructionsOpen(false);
        return;
      }

      if (screenRef.current === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startRound(selectedMode);
        return;
      }

      if (screenRef.current !== 'playing') return;

      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4' || e.key === '5') {
        const idx = Number(e.key) - 1;
        const tool = TOOL_ORDER[idx];
        if (tool) {
          soundEngine.playClick();
          setSelectedTool((prev) => (prev === tool ? null : tool));
        }
      } else if (e.key === 'p' || e.key === 'P') {
        setSimSpeed((prev) => (prev === 0 ? 1 : 0));
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
      } else if (e.key === 'Escape') {
        setSelectedTool(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [instructionsOpen, selectedMode, startRound, handleToggleMute]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#1e2d3b]">
      {/* Isolated Full-Viewport WebGL Container */}
      <div
        ref={canvasMountRef}
        data-testid="flood-3d-canvas"
        className="fixed inset-0 h-full w-full"
      />

      {/* Title Screen */}
      {screen === 'title' && (
        <TitleScreen
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          onStart={() => startRound(selectedMode)}
          onOpenInstructions={() => setInstructionsOpen(true)}
          bestScore={bestScore}
        />
      )}

      {/* Active Gameplay HUD */}
      {screen === 'playing' && (
        <HudOverlay
          sim={simSnap}
          selectedTool={selectedTool}
          hoveredSlotId={hoveredSlotId}
          cameraPreset={cameraPreset}
          cutawayForced={cutawayForced}
          simSpeed={simSpeed}
          muted={muted}
          dockOpen={dockOpen}
          feedbackMsg={feedbackMsg}
          onSelectTool={(t) => {
            soundEngine.unlock();
            soundEngine.playClick();
            setSelectedTool(t);
          }}
          onCameraPreset={handleCameraPreset}
          onToggleCutaway={handleToggleCutaway}
          onSetSpeed={handleSetSpeed}
          onToggleMute={handleToggleMute}
          onOpenInstructions={() => setInstructionsOpen(true)}
          onRestart={() => startRound(selectedMode)}
          onToggleDock={() => setDockOpen((prev) => !prev)}
          onSkipPrep={handleSkipPrep}
        />
      )}

      {/* Instructions Modal (Title & Playing) */}
      <InstructionsModal
        open={instructionsOpen}
        onClose={() => setInstructionsOpen(false)}
      />

      {/* End-of-Round Result Modal */}
      {screen === 'gameover' && resultBreakdown && (
        <ResultModal
          sim={simSnap}
          breakdown={resultBreakdown}
          bestScore={bestScore}
          onPlayAgain={(mode) => startRound(mode)}
          onReturnTitle={handleReturnTitle}
        />
      )}
    </div>
  );
}
