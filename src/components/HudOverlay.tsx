import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Eye,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AUTHOR_NAME, RAIN_MODES, TOOL_ORDER, TOOLS } from '../game/config';
import type {
  CameraPresetId,
  SimSpeed,
  SimulationState,
  ToolType,
} from '../game/types';

interface HudOverlayProps {
  sim: SimulationState;
  selectedTool: ToolType | null;
  hoveredSlotId: string | null;
  cameraPreset: CameraPresetId;
  cutawayForced: boolean;
  simSpeed: SimSpeed;
  muted: boolean;
  dockOpen: boolean;
  feedbackMsg: { text: string; tone: 'error' | 'warn' | 'ok' } | null;
  onSelectTool: (tool: ToolType | null) => void;
  onCameraPreset: (preset: CameraPresetId) => void;
  onToggleCutaway: () => void;
  onSetSpeed: (speed: SimSpeed) => void;
  onToggleMute: () => void;
  onOpenInstructions: () => void;
  onRestart: () => void;
  onToggleDock: () => void;
  onSkipPrep: () => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function ToolGlyph({ type }: { type: ToolType }) {
  if (type === 'drain') {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="18" height="6" rx="1" />
        <path d="M7 4v6M12 4v6M17 4v6M6 14h12v4a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-4z" />
      </svg>
    );
  }
  if (type === 'basin') {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 10h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9z" />
        <path d="M3 15c3-2 6 2 9 0s6 2 9 0M8 10V6M16 10V6" />
      </svg>
    );
  }
  if (type === 'pump') {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="6" y="7" width="12" height="10" rx="2" />
        <circle cx="12" cy="12" r="2.5" />
        <path d="M6 12H3v6M18 12h3V6" />
      </svg>
    );
  }
  if (type === 'barrier') {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 19V7h16v12M2 19h20M4 12h16M9 12l-2 7M15 12l2 7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 19v-7M12 12C12 8 8 6 5 6c0 4 2 6 7 6zM12 11c0-3 3-6 7-6 0 4-3 6-7 6zM4 19h16" />
    </svg>
  );
}

export function HudOverlay({
  sim,
  selectedTool,
  hoveredSlotId,
  cameraPreset,
  cutawayForced,
  simSpeed,
  muted,
  dockOpen,
  feedbackMsg,
  onSelectTool,
  onCameraPreset,
  onToggleCutaway,
  onSetSpeed,
  onToggleMute,
  onOpenInstructions,
  onRestart,
  onToggleDock,
  onSkipPrep,
}: HudOverlayProps) {
  const modeCfg = RAIN_MODES[sim.mode];
  const depthRounded = sim.maxDepthCm.toFixed(1);
  const statusInfo =
    sim.waterStatus === 'critical'
      ? { label: 'วิกฤต', color: '#fb7185', bg: 'rgba(136,19,55,0.65)' }
      : sim.waterStatus === 'warning'
      ? { label: 'เฝ้าระวัง', color: '#fbbf24', bg: 'rgba(120,53,15,0.65)' }
      : { label: 'ปกติ', color: '#34d399', bg: 'rgba(6,78,59,0.55)' };

  const hoveredSlot = hoveredSlotId ? sim.slots.find((s) => s.id === hoveredSlotId) : null;
  const inPrep = sim.elapsedSec < sim.prepDurationSec;
  const latestEvent = sim.recentEvents[sim.recentEvents.length - 1] ?? null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Perimeter Row: Primary Stats + Utility Controls */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        {/* Top-Left Metric Bar (solid rgba surfaces, NO backdrop-blur over WebGL) */}
        <div
          className="pointer-events-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-slate-500/40 px-3.5 py-2 text-slate-100 shadow-lg"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.9)' }}
        >
          {/* Budget */}
          <div className="min-w-[82px]">
            <div className="text-[10px] font-medium text-slate-400">งบประมาณ</div>
            <div className="font-display text-base font-bold text-amber-300 tabular-nums sm:text-lg" data-testid="hud-budget">
              {Math.round(sim.budget).toLocaleString('th-TH')}
              <span className="ml-0.5 text-[10px] font-normal text-slate-300"> ฿</span>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-700 sm:block" />

          {/* Max Water Depth */}
          <div className="min-w-[96px]">
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
              <span>ระดับน้ำสูงสุด</span>
              <span
                className="rounded px-1 py-0.2 font-semibold"
                style={{ color: statusInfo.color, backgroundColor: statusInfo.bg }}
              >
                {statusInfo.label}
              </span>
            </div>
            <div
              className="font-display text-base font-bold tabular-nums sm:text-lg"
              style={{ color: statusInfo.color }}
              data-testid="hud-depth"
            >
              {depthRounded}
              <span className="ml-0.5 text-[11px] font-normal text-slate-300"> ซม.</span>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-700 sm:block" />

          {/* Real-time Score */}
          <div className="relative min-w-[66px]">
            <div className="text-[10px] font-medium text-slate-400">คะแนน</div>
            <div className="font-display text-base font-bold text-white tabular-nums sm:text-lg" data-testid="hud-score">
              {Math.round(sim.score).toLocaleString('th-TH')}
            </div>
            {latestEvent && (
              <div
                key={latestEvent.id}
                className="animate-score-float pointer-events-none absolute left-1/2 top-full mt-1 whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-bold shadow"
                style={{
                  backgroundColor: latestEvent.delta > 0 ? 'rgba(6,95,70,0.95)' : 'rgba(159,18,57,0.95)',
                  color: '#fff',
                }}
              >
                {latestEvent.delta > 0 ? `+${latestEvent.delta}` : latestEvent.delta} {latestEvent.reason}
              </div>
            )}
          </div>

          <div className="hidden h-7 w-px bg-slate-700 sm:block" />

          {/* Remaining Time & Phase */}
          <div className="min-w-[82px]">
            <div className="truncate text-[10px] font-medium text-sky-300" title={sim.phaseLabel}>
              {sim.phaseLabel}
            </div>
            <div className="font-mono text-base font-semibold text-white tabular-nums sm:text-lg" data-testid="hud-time">
              {formatTime(sim.timeRemainingSec)}
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-700 md:block" />

          {/* Rainfall & Traffic quiet inline readouts */}
          <div className="hidden min-w-[78px] md:block">
            <div className="text-[10px] font-medium text-slate-400">ปริมาณฝน / รถวิ่ง</div>
            <div className="text-xs font-semibold text-slate-200 tabular-nums">
              {Math.round(sim.rainfallMmHr)} มม. · {sim.trafficFlowPercent}%
            </div>
          </div>
        </div>

        {/* Top-Right: Sim Speed + Utility Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {/* Simulation Speed Segmented Buttons */}
          <div
            className="flex items-center gap-0.5 rounded-lg border border-slate-500/40 p-0.5"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.9)' }}
            role="group"
            aria-label="ความเร็วจำลอง"
          >
            <button
              type="button"
              onClick={() => onSetSpeed(0)}
              aria-pressed={simSpeed === 0}
              aria-label="หยุดชั่วคราว"
              className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-semibold transition-colors ${
                simSpeed === 0 ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Pause className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">หยุด</span>
            </button>
            <button
              type="button"
              onClick={() => onSetSpeed(1)}
              aria-pressed={simSpeed === 1}
              aria-label="ความเร็ว 1x"
              className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-semibold tabular-nums transition-colors ${
                simSpeed === 1 ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Play className="h-3.5 w-3.5" />
              1x
            </button>
            <button
              type="button"
              onClick={() => onSetSpeed(2)}
              aria-pressed={simSpeed === 2}
              aria-label="ความเร็ว 2x"
              className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-semibold tabular-nums transition-colors ${
                simSpeed === 2 ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <FastForward className="h-3.5 w-3.5" />
              2x
            </button>
          </div>

          {/* Utility Buttons */}
          <div
            className="flex items-center gap-1 rounded-lg border border-slate-500/40 p-0.5"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.9)' }}
          >
            <button
              type="button"
              onClick={onOpenInstructions}
              aria-label="คำชี้แจงการเล่น"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden md:inline">คำชี้แจงการเล่น</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onRestart}
              aria-label="เริ่มรอบใหม่"
              title="เริ่มรอบใหม่"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Right Camera Preset Strip (compact perimeter stack) */}
      <div className="my-auto flex w-full justify-end">
        <div
          className="pointer-events-auto flex flex-col gap-1 rounded-xl border border-slate-500/40 p-1.5 shadow-lg"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.88)' }}
          role="group"
          aria-label="มุมกล้อง 3D"
        >
          {(
            [
              { id: 'aerial', label: 'มุมสูง' },
              { id: 'street', label: 'มุมถนน' },
              { id: 'drain', label: 'มุมท่อระบายน้ำ' },
            ] as Array<{ id: CameraPresetId; label: string }>
          ).map((cam) => {
            const active = cameraPreset === cam.id;
            return (
              <button
                key={cam.id}
                type="button"
                onClick={() => onCameraPreset(cam.id)}
                aria-pressed={active}
                className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1.5 text-left text-xs font-semibold transition-colors ${
                  active ? 'bg-sky-500 text-slate-950' : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {cam.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onToggleCutaway}
            aria-pressed={cutawayForced}
            className={`mt-0.5 inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              cutawayForced
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white'
            }`}
          >
            <Eye className="h-3.5 w-3.5 shrink-0" />
            มองทะลุท่อ
          </button>
        </div>
      </div>

      {/* Bottom Engineering Dock + Persistent Author Credit */}
      <div className="flex flex-col items-center gap-1.5">
        {/* Contextual Hover / Placement Feedback / Prep Skip Banner */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
          {feedbackMsg && (
            <div
              className="rounded-lg border px-3 py-1 text-xs font-semibold shadow"
              style={{
                backgroundColor:
                  feedbackMsg.tone === 'error'
                    ? 'rgba(136,19,55,0.92)'
                    : feedbackMsg.tone === 'warn'
                    ? 'rgba(120,53,15,0.92)'
                    : 'rgba(6,78,59,0.92)',
                borderColor:
                  feedbackMsg.tone === 'error'
                    ? '#fb7185'
                    : feedbackMsg.tone === 'warn'
                    ? '#fbbf24'
                    : '#34d399',
                color: '#fff',
              }}
            >
              {feedbackMsg.text}
            </div>
          )}

          {!feedbackMsg && hoveredSlot && (
            <div
              className="rounded-lg border border-slate-500/60 px-3 py-1 text-xs text-slate-100 shadow"
              style={{ backgroundColor: 'rgba(15,23,42,0.92)' }}
            >
              <strong>{hoveredSlot.label}</strong>
              {' · '}
              {hoveredSlot.status === 'active'
                ? 'ติดตั้งแล้ว'
                : hoveredSlot.status === 'building'
                ? `กำลังติดตั้ง ${Math.round(hoveredSlot.buildProgress * 100)}%`
                : `รองรับ: ${TOOLS[hoveredSlot.type].shortName}${hoveredSlot.recommended ? ' (จุดเสี่ยงแนะนำ)' : ' (จุดเสริม)'}`}
            </div>
          )}

          {inPrep && (
            <button
              type="button"
              onClick={onSkipPrep}
              className="cursor-pointer rounded-lg border border-amber-400/70 bg-amber-500/90 px-3 py-1 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400"
            >
              เริ่มฝนตกทันที
            </button>
          )}
        </div>

        {/* Collapse / Expand Dock Handle */}
        <button
          type="button"
          onClick={onToggleDock}
          className="pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-t-lg border border-b-0 border-slate-500/40 px-3 py-0.5 text-[11px] font-medium text-slate-200 transition-colors hover:text-white"
          style={{ backgroundColor: 'rgba(15,23,42,0.9)' }}
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          {dockOpen ? 'ซ่อนเครื่องมือ' : 'แสดงเครื่องมือ'}
        </button>

        {/* Engineering Tool Cards Dock */}
        {dockOpen && (
          <div
            className="pointer-events-auto flex w-full max-w-[940px] gap-1.5 overflow-x-auto rounded-xl border border-slate-500/45 p-2 shadow-2xl"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
          >
            {TOOL_ORDER.map((type) => {
              const t = TOOLS[type];
              const active = selectedTool === type;
              const canAfford = sim.budget >= t.cost;
              const usedCount = sim.slots.filter(
                (s) => s.type === type && (s.status === 'active' || s.status === 'building')
              ).length;
              const optimal = modeCfg.optimalStructuresPerType[type];
              const remainingSlots = sim.slots.filter((s) => s.type === type && s.status === 'empty').length;

              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => onSelectTool(active ? null : type)}
                  aria-pressed={active}
                  className="flex min-w-[148px] flex-1 cursor-pointer flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-sky-400 sm:min-w-[156px]"
                  style={{
                    backgroundColor: active ? 'rgba(14,165,233,0.22)' : 'rgba(30,41,59,0.78)',
                    borderColor: active ? t.accentHex : canAfford ? 'rgba(148,163,184,0.28)' : 'rgba(244,63,94,0.45)',
                    opacity: remainingSlots === 0 ? 0.52 : 1,
                  }}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="flex items-center gap-1.5" style={{ color: t.accentHex }}>
                      <ToolGlyph type={type} />
                      <span className="font-mono text-[10px] font-semibold text-slate-400">
                        [{t.hotkey}]
                      </span>
                    </span>
                    <span className="text-[10px] text-slate-300 tabular-nums">
                      {usedCount}/{optimal} แนะนำ
                    </span>
                  </div>
                  <div className="mt-1.5 truncate w-full font-display text-xs font-semibold text-white">
                    {t.shortName}
                  </div>
                  <div className="mt-0.5 flex w-full items-center justify-between text-[11px] tabular-nums">
                    <span className={canAfford ? 'font-semibold text-amber-300' : 'font-semibold text-rose-400'}>
                      {t.cost.toLocaleString('th-TH')} ฿
                    </span>
                    <span className="text-slate-400">{t.buildTimeSec.toFixed(1)} วิ</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Footer attribution bar during gameplay (Explicitly requested by user!) */}
        <div className="pointer-events-none flex w-full flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-200">
          <span
            className="rounded px-2 py-0.5 font-display font-semibold text-white"
            style={{ backgroundColor: 'rgba(15,23,42,0.72)' }}
          >
            ผู้จัดทำ: {AUTHOR_NAME}
          </span>
          <span
            className="hidden rounded px-2 py-0.5 text-slate-200 sm:inline tabular-nums"
            style={{ backgroundColor: 'rgba(15,23,42,0.72)' }}
          >
            โหมด: {modeCfg.name} · แก้มลิงใต้ดิน {sim.basinFillPercent}% · อัตราระบาย {sim.outflowCmPerSec.toFixed(1)} ซม./วิ
          </span>
        </div>
      </div>
    </div>
  );
}
