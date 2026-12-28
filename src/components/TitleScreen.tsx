import { BookOpen, CloudRain, Droplets, Play, Zap } from 'lucide-react';
import { AUTHOR_NAME, GAME_TITLE, RAIN_MODE_ORDER, RAIN_MODES } from '../game/config';
import type { RainModeId } from '../game/types';

interface TitleScreenProps {
  selectedMode: RainModeId;
  onSelectMode: (mode: RainModeId) => void;
  onStart: () => void;
  onOpenInstructions: () => void;
  bestScore: number;
}

const MODE_ICON = {
  heavy: CloudRain,
  storm: Zap,
  flash: Droplets,
} as const;

export function TitleScreen({
  selectedMode,
  onSelectMode,
  onStart,
  onOpenInstructions,
  bestScore,
}: TitleScreenProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 lg:p-10">
      {/* Top gradient scrim for crisp Thai title legibility over live 3D street */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(105deg, rgba(15,23,42,0.88) 0%, rgba(15,23,42,0.62) 44%, rgba(15,23,42,0.12) 100%)',
        }}
      />

      {/* Main focal left panel */}
      <div className="pointer-events-auto relative z-10 max-w-xl my-auto">
        {/* Custom inline SVG Engineering Crest Lockup */}
        <div className="mb-4 flex items-center gap-3.5">
          <svg
            viewBox="0 0 56 56"
            className="h-12 w-12 shrink-0 sm:h-14 sm:w-14"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="50" height="50" rx="12" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
            <path d="M10 34h36" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
            <path
              d="M12 29c4-4 8-4 12 0s8 4 12 0 6-3 8-1"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M12 40c4-3 8-3 12 0s8 3 12 0 6-2 8-1"
              fill="none"
              stroke="#0ea5e9"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path d="M21 12l-2 7M29 10l-2 8M37 12l-2 7" stroke="#bae6fd" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
          <div>
            <div className="font-display text-sm font-semibold tracking-wide text-sky-300">
              เกมจำลอง 3D เชิงวิศวกรรมระบายน้ำ
            </div>
            <div className="mt-0.5 text-sm font-medium text-amber-200">
              ผู้จัดทำ: <span className="font-display font-bold text-white">{AUTHOR_NAME}</span>
            </div>
          </div>
        </div>

        <h1
          className="font-display text-3xl font-bold leading-tight text-white sm:text-4xl lg:text-[2.75rem]"
          style={{ textWrap: 'balance', textShadow: '0 2px 14px rgba(0,0,0,0.45)' }}
        >
          {GAME_TITLE}
        </h1>

        <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-200 sm:text-base">
          ออกแบบและติดตั้งระบบระบายน้ำ 5 ประเภทบนถนน 4 เลน ก่อนและระหว่างฝนตกหนัก
          เพื่อควบคุมระดับน้ำ รักษาการจราจร และบริหารงบประมาณอย่างคุ้มค่า
        </p>

        {/* Rain severity selector */}
        <div className="mt-6">
          <div className="mb-2 text-xs font-semibold text-slate-300">
            เลือกระดับความรุนแรงฝน
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {RAIN_MODE_ORDER.map((modeId) => {
              const mode = RAIN_MODES[modeId];
              const Icon = MODE_ICON[modeId];
              const active = selectedMode === modeId;
              return (
                <button
                  key={modeId}
                  type="button"
                  onClick={() => onSelectMode(modeId)}
                  aria-pressed={active}
                  className="group cursor-pointer rounded-lg border px-3.5 py-2.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                  style={{
                    backgroundColor: active ? 'rgba(14,165,233,0.22)' : 'rgba(15,23,42,0.72)',
                    borderColor: active ? mode.accentColor : 'rgba(148,163,184,0.28)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-white whitespace-nowrap">
                      {mode.name}
                    </span>
                    <Icon
                      className="h-4 w-4 shrink-0"
                      style={{ color: active ? mode.accentColor : '#94a3b8' }}
                    />
                  </div>
                  <div className="mt-1 text-[11px] text-slate-300 tabular-nums">
                    ฝนพีก {mode.peakRainfallMmHr} มม./ชม.
                  </div>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    งบ {mode.initialBudget.toLocaleString('th-TH')} บาท
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Action buttons */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-lg bg-sky-500 px-6 py-2.5 font-display text-base font-bold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Play className="h-5 w-5 fill-current" />
            เริ่มจำลองสถานการณ์
          </button>

          <button
            type="button"
            onClick={onOpenInstructions}
            className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-lg border border-slate-500/70 bg-slate-900/80 px-5 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:border-sky-400 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            <BookOpen className="h-4 w-4" />
            คำชี้แจงการเล่น
          </button>
        </div>

        {bestScore > 0 && (
          <div className="mt-3 text-xs text-slate-300 tabular-nums">
            คะแนนสูงสุดที่บันทึกไว้: <strong className="font-semibold text-amber-300">{bestScore.toLocaleString('th-TH')}</strong> คะแนน
          </div>
        )}
      </div>

      {/* Bottom clean single-line controls hint + clear author footer */}
      <div className="pointer-events-none relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
        <span>ลากเมาส์/นิ้วเพื่อหมุน · เลื่อนลูกกลิ้งเพื่อซูม · กด Enter เพื่อเริ่ม</span>
        <span className="font-display font-semibold text-white">
          ผู้จัดทำ: {AUTHOR_NAME}
        </span>
      </div>
    </div>
  );
}
