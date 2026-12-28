import { useEffect } from 'react';
import { Award, Camera, Lightbulb, Target, Wrench, X } from 'lucide-react';
import { AUTHOR_NAME } from '../game/config';

interface InstructionsModalProps {
  open: boolean;
  onClose: () => void;
}

export function InstructionsModal({ open, onClose }: InstructionsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10,16,28,0.82)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="instructions-title"
      onClick={onClose}
    >
      <div
        className="modal-scroll relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-600/80 bg-[#0f172a] p-4 text-slate-100 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3.5 flex items-start justify-between gap-4 border-b border-slate-700/80 pb-3">
          <div>
            <h2 id="instructions-title" className="font-display text-xl font-bold text-white sm:text-2xl">
              คำชี้แจงการเล่น
            </h2>
            <p className="mt-0.5 text-xs text-slate-300">
              คู่มือวิศวกรรมระบายน้ำ · ผู้จัดทำ: {AUTHOR_NAME}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าคำชี้แจง"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-600 bg-slate-800 text-slate-200 transition-colors hover:border-sky-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3.5 text-[13px] leading-snug text-slate-200">
          {/* 1. Objective */}
          <section>
            <h3 className="mb-1.5 flex items-center gap-2 font-display text-base font-semibold text-sky-300">
              <Target className="h-4 w-4" />
              1. เป้าหมายของเกม
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-slate-300">
              <li>ป้องกันถนน 4 เลนและอาคารร้านค้าไม่ให้เกิดน้ำท่วมขังเกินเกณฑ์ตลอดช่วงพายุฝน</li>
              <li>บริหารงบประมาณอย่างคุ้มค่าเพื่อให้ระดับน้ำลดลงเร็วที่สุด และการจราจรยังไหลลื่น</li>
            </ul>
          </section>

          {/* 2. Camera Controls */}
          <section>
            <h3 className="mb-1.5 flex items-center gap-2 font-display text-base font-semibold text-sky-300">
              <Camera className="h-4 w-4" />
              2. วิธีควบคุมกล้อง 3D
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-slate-300">
              <li><strong>หมุนมุมกล้อง:</strong> ลากเมาส์ปุ่มซ้าย หรือปัด 1 นิ้วบนหน้าจอสัมผัส</li>
              <li><strong>ซูมเข้า / ออก:</strong> เลื่อนลูกกลิ้งเมาส์ หรือใช้ 2 นิ้วถ่าง/บีบ</li>
              <li><strong>แพนฉาก:</strong> ลากเมาส์ปุ่มขวา หรือใช้ 2 นิ้วเลื่อนพร้อมกัน</li>
              <li><strong>ปุ่มมุมมองลัด:</strong> กดสลับระหว่าง <em>มุมสูง</em>, <em>มุมถนน</em>, และ <em>มุมท่อระบายน้ำ</em> (มองทะลุพื้นถนนเห็นท่อใต้ดิน)</li>
            </ul>
          </section>

          {/* 3. Tools & Placement */}
          <section>
            <h3 className="mb-1.5 flex items-center gap-2 font-display text-base font-semibold text-sky-300">
              <Wrench className="h-4 w-4" />
              3. วิธีเลือกและวางโครงสร้าง (ปุ่มลัด 1–5)
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-slate-300">
              <li>เลือกเครื่องมือวิศวกรรมจากแถบด้านล่าง จากนั้นคลิก/แตะวงกลมไฮไลต์ที่ตรงประเภทบนถนน 3D</li>
              <li><strong>[1] ขยายท่อ/ลอกท่อ:</strong> ขจัดเศษขยะและขยายขนาดท่อใต้ดินในจุดเสี่ยง</li>
              <li><strong>[2] บ่อหน่วงน้ำ/แก้มลิงใต้ดิน:</strong> ซับน้ำส่วนเกินช่วงฝนพีกแล้วค่อยปล่อยออก</li>
              <li><strong>[3] เครื่องสูบน้ำแรงดันสูง:</strong> สูบน้ำออกอย่างรวดเร็วเมื่อมีน้ำท่วมขังบนผิวถนน</li>
              <li><strong>[4] แนวกั้นน้ำชั่วคราว:</strong> กั้นน้ำไม่ให้ทะลักเข้าอาคารร้านค้าริมถนน</li>
              <li><strong>[5] พื้นซึมน้ำ/สวนฝน:</strong> ช่วยให้น้ำฝนซึมลงดินก่อนไหลลงผิวถนน</li>
              <li>โครงสร้างทุกชิ้นใช้<strong>ระยะเวลาติดตั้ง</strong>จริง ควรเริ่มวางตั้งแต่ช่วงเตรียมพร้อมก่อนฝนตก</li>
            </ul>
          </section>

          {/* 4. Scoring Criteria */}
          <section>
            <h3 className="mb-1.5 flex items-center gap-2 font-display text-base font-semibold text-sky-300">
              <Award className="h-4 w-4" />
              4. เกณฑ์การได้ / เสียคะแนน
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-emerald-500/35 bg-emerald-950/35 p-3">
                <div className="mb-1 font-display text-xs font-semibold text-emerald-300">คะแนนบวก (+)</div>
                <ul className="list-disc space-y-1 pl-4 text-xs text-slate-200">
                  <li>ระบายน้ำลงเร็ว ระดับน้ำต่ำกว่า 15 ซม.</li>
                  <li>การจราจรไหลลื่น รถไม่ติดสะสม</li>
                  <li>แนวกั้นน้ำช่วยป้องกันร้านค้าไม่ให้เสียหาย</li>
                  <li>โบนัสประหยัดงบประมาณเมื่อจบรอบ</li>
                </ul>
              </div>
              <div className="rounded-lg border border-rose-500/35 bg-rose-950/35 p-3">
                <div className="mb-1 font-display text-xs font-semibold text-rose-300">คะแนนลบ (-)</div>
                <ul className="list-disc space-y-1 pl-4 text-xs text-slate-200">
                  <li>ระดับน้ำเกิน 15 ซม. (เฝ้าระวัง) หรือ 30 ซม. (วิกฤต)</li>
                  <li>รถติดหรือเครื่องดับกลางน้ำ (เกิน 25 ซม.)</li>
                  <li>น้ำท่วมเข้าอาคารร้านค้าริมถนน</li>
                  <li>สร้างโครงสร้างซ้ำซ้อนเกินความจำเป็น</li>
                </ul>
              </div>
            </div>
          </section>

          {/* 5. Win / Loss & Grades */}
          <section>
            <h3 className="mb-1 font-display text-base font-semibold text-sky-300">
              5. เงื่อนไขชนะ / แพ้ และเกรด (S, A, B, C)
            </h3>
            <p className="text-slate-300">
              <strong>ชนะ:</strong> ผ่านพ้นเวลาฝนตกทั้งหมดโดยระดับน้ำไม่เกิน 48 ซม. ติดต่อกัน 10 วินาที ·
              <strong> เกรด S</strong> (≥ 900 และน้ำสูงสุด &lt; 24 ซม.) ·
              <strong> A</strong> (≥ 650) ·
              <strong> B</strong> (≥ 380) ·
              <strong> C</strong> (ต่ำกว่า 380 หรือล้มเหลว)
            </p>
          </section>

          {/* 6. Engineering Tips */}
          <section className="rounded-lg border border-sky-500/35 bg-sky-950/30 p-3.5">
            <h3 className="mb-1 flex items-center gap-2 font-display text-sm font-semibold text-amber-300">
              <Lightbulb className="h-4 w-4" />
              คำแนะนำเชิงวิศวกรรม
            </h3>
            <p className="text-xs leading-relaxed text-slate-200">
              แอ่งถนนช่วงกลางเป็นจุดต่ำสุดที่น้ำจะขังก่อนเสมอ เริ่มต้นด้วยการ<strong>ลอก/ขยายท่อจุดกลาง</strong> (วงแหวนขอบสีทอง)
              ร่วมกับ<strong>แก้มลิงใต้ดิน</strong>เพื่อรับคลื่นน้ำช่วงพีก แล้วเสริมด้วย<strong>เครื่องสูบน้ำ</strong>เพียง 1–2 ตัวเพื่อหลีกเลี่ยงค่าใช้จ่ายซ้ำซ้อน
            </p>
          </section>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-700/80 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] cursor-pointer rounded-lg bg-sky-500 px-6 py-2 font-display text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400"
          >
            เข้าใจแล้ว
          </button>
        </div>
      </div>
    </div>
  );
}
