import { RotateCcw, Star } from 'lucide-react';
import { AUTHOR_NAME, RAIN_MODE_ORDER, RAIN_MODES } from '../game/config';
import type { RainModeId, ScoreBreakdown, SimulationState } from '../game/types';

interface ResultModalProps {
  sim: SimulationState;
  breakdown: ScoreBreakdown;
  bestScore: number;
  onPlayAgain: (mode: RainModeId) => void;
  onReturnTitle: () => void;
}

const GRADE_STYLE = {
  S: { bg: '#0e7490', border: '#38bdf8', text: '#f0f9ff', label: 'ระดับยอดเยี่ยม' },
  A: { bg: '#065f46', border: '#34d399', text: '#ecfdf5', label: 'ระดับดีมาก' },
  B: { bg: '#92400e', border: '#fbbf24', text: '#fffbeb', label: 'ระดับมาตรฐาน' },
  C: { bg: '#881337', border: '#fb7185', text: '#fff1f2', label: 'ควรปรับปรุง' },
} as const;

export function ResultModal({
  sim,
  breakdown,
  bestScore,
  onPlayAgain,
  onReturnTitle,
}: ResultModalProps) {
  const gs = GRADE_STYLE[breakdown.grade];
  const builtCount = sim.slots.filter((s) => s.status === 'active').length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10,16,28,0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-heading"
    >
      <div className="modal-scroll max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-600/80 bg-[#0f172a] p-5 text-slate-100 shadow-2xl sm:p-7">
        {/* Header + Grade Emblem */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-700/80 pb-4">
          <div>
            <div className="text-xs font-semibold text-sky-300">
              {breakdown.survived ? 'สรุปผลการป้องกันน้ำท่วม' : 'ระดับน้ำท่วมเกินวิกฤต'} · {RAIN_MODES[sim.mode].name}
            </div>
            <h2 id="result-heading" className="mt-1 font-display text-2xl font-bold text-white">
              {breakdown.totalScore.toLocaleString('th-TH')} คะแนน
            </h2>
            <div className="mt-1 flex items-center gap-1">
              {[1, 2, 3, 4].map((i) => (
                <Star
                  key={i}
                  className="h-4 w-4"
                  fill={i <= breakdown.stars ? '#fbbf24' : 'transparent'}
                  stroke={i <= breakdown.stars ? '#fbbf24' : '#475569'}
                />
              ))}
              <span className="ml-2 text-xs text-slate-300 tabular-nums">
                สูงสุด: {bestScore.toLocaleString('th-TH')}
              </span>
            </div>
          </div>

          <div
            className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-xl border-2 shadow-inner"
            style={{ backgroundColor: gs.bg, borderColor: gs.border, color: gs.text }}
          >
            <span className="font-display text-4xl font-bold leading-none">{breakdown.grade}</span>
            <span className="mt-1 text-[10px] font-medium">{gs.label}</span>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-200">{breakdown.summaryText}</p>

        {/* Key Run Metrics */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border border-slate-700 bg-slate-900/80 p-2.5">
            <div className="text-[11px] text-slate-400">น้ำท่วมสูงสุด</div>
            <div className="mt-0.5 font-display text-lg font-bold text-sky-300 tabular-nums">
              {sim.historicalMaxDepthCm.toFixed(1)} ซม.
            </div>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-900/80 p-2.5">
            <div className="text-[11px] text-slate-400">งบประมาณคงเหลือ</div>
            <div className="mt-0.5 font-display text-lg font-bold text-amber-300 tabular-nums">
              {Math.round(sim.budget).toLocaleString('th-TH')} ฿
            </div>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-900/80 p-2.5">
            <div className="text-[11px] text-slate-400">ติดตั้งสำเร็จ</div>
            <div className="mt-0.5 font-display text-lg font-bold text-emerald-300 tabular-nums">
              {builtCount} จุด
            </div>
          </div>
        </div>

        {/* Itemized Score Breakdown */}
        <div className="mt-4 rounded-xl border border-slate-700/80 bg-slate-900/60 p-3.5 text-xs">
          <div className="mb-2 font-display text-sm font-semibold text-white">รายละเอียดคะแนน</div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 tabular-nums">
            <span className="text-slate-300">คะแนนเริ่มต้น</span>
            <span className="text-right font-semibold text-slate-100">+100</span>

            <span className="text-emerald-300">ระบายน้ำเร็ว & ต่ำกว่าเกณฑ์</span>
            <span className="text-right font-semibold text-emerald-300">+{breakdown.drainageBonus}</span>

            <span className="text-emerald-300">การจราจรไหลลื่น</span>
            <span className="text-right font-semibold text-emerald-300">+{breakdown.trafficBonus}</span>

            <span className="text-emerald-300">ป้องกันอาคารร้านค้า</span>
            <span className="text-right font-semibold text-emerald-300">+{breakdown.protectionBonus}</span>

            <span className="text-emerald-300">โบนัสประหยัดงบประมาณ</span>
            <span className="text-right font-semibold text-emerald-300">+{breakdown.budgetBonus}</span>

            <span className="text-rose-300">หัก: ระดับน้ำท่วมเกินเกณฑ์</span>
            <span className="text-right font-semibold text-rose-300">-{breakdown.floodPenalty}</span>

            <span className="text-rose-300">หัก: รถติด / รถจมน้ำ</span>
            <span className="text-right font-semibold text-rose-300">-{breakdown.trafficPenalty}</span>

            <span className="text-rose-300">หัก: ความเสียหายรถ/อาคาร</span>
            <span className="text-right font-semibold text-rose-300">-{breakdown.damagePenalty}</span>

            <span className="text-rose-300">หัก: สร้างโครงสร้างซ้ำซ้อน</span>
            <span className="text-right font-semibold text-rose-300">-{breakdown.redundancyPenalty}</span>
          </div>
        </div>

        {/* Play Again Mode Selector */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-start="true"
            onClick={() => onPlayAgain(sim.mode)}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-sky-500 px-5 py-2.5 font-display text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400"
          >
            <RotateCcw className="h-4 w-4" />
            เล่นใหม่อีกครั้ง
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg border border-slate-600 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-sky-400 hover:text-white"
          >
            หน้าแรก
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5">
            <span>ลองโหมดอื่น:</span>
            {RAIN_MODE_ORDER.filter((m) => m !== sim.mode).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onPlayAgain(m)}
                className="cursor-pointer rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-slate-200 hover:border-sky-400 hover:text-white"
              >
                {RAIN_MODES[m].name}
              </button>
            ))}
          </div>
          <span>ผู้จัดทำ: {AUTHOR_NAME}</span>
        </div>
      </div>
    </div>
  );
}
