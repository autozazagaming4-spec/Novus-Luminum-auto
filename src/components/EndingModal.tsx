import React from 'react';
import { Award, Crown, Lock, RefreshCw, Sparkles, X } from 'lucide-react';
import type { EndingDefinition, EndingRank, UnlockedEnding, WorldConfig } from '../types';

const RANK_STYLES: Record<
  EndingRank,
  { label: string; border: string; badge: string; text: string }
> = {
  SSR: {
    label: 'SSR · TRUE ENDING',
    border: 'border-amber-400/70',
    badge: 'bg-amber-500 text-slate-950',
    text: 'text-amber-300',
  },
  SR: {
    label: 'SR · SPECIAL ENDING',
    border: 'border-violet-400/60',
    badge: 'bg-violet-500 text-white',
    text: 'text-violet-300',
  },
  R: {
    label: 'R · RARE ENDING',
    border: 'border-sky-400/60',
    badge: 'bg-sky-500 text-slate-950',
    text: 'text-sky-300',
  },
  N: {
    label: 'N · NORMAL ENDING',
    border: 'border-slate-400/45',
    badge: 'bg-slate-600 text-white',
    text: 'text-slate-300',
  },
};

interface EndingUnlockModalProps {
  ending: UnlockedEnding | null;
  onContinuePlaying: () => void;
  onStartNewRun: () => void;
}

export const EndingUnlockModal: React.FC<EndingUnlockModalProps> = ({
  ending,
  onContinuePlaying,
  onStartNewRun,
}) => {
  if (!ending) return null;
  const style = RANK_STYLES[ending.rank];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div
        className={`bg-[var(--nl-surface)] border-2 ${style.border} rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-nl-entry my-auto`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold tracking-wider ${style.badge}`}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>{style.label}</span>
            </span>
            <h2 className="font-['Outfit'] text-xl sm:text-2xl font-bold text-white">
              {ending.title}
            </h2>
            <div className="text-xs text-slate-400">
              {ending.worldTitle} · {ending.protagonistName} · จังหวะที่ {ending.turn}
            </div>
          </div>
          <button
            type="button"
            onClick={onContinuePlaying}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-2">
          <div className={`text-xs font-semibold ${style.text}`}>บทส่งท้าย (Epilogue Card)</div>
          <p className="text-sm text-slate-200 leading-relaxed">{ending.epilogue}</p>
        </div>

        <div className="rounded-xl bg-emerald-950/35 border border-emerald-400/30 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center justify-between">
          <span>บันทึกเข้าสู่คลังฉากจบ (Ending Gallery) แล้ว</span>
          <span className="font-mono tabular-nums font-semibold">+25 Mana · +1 Arcane</span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onContinuePlaying}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/12 text-xs sm:text-sm font-medium text-slate-200"
          >
            เล่นต่อในไทม์ไลน์นี้
          </button>
          <button
            type="button"
            onClick={onStartNewRun}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs sm:text-sm font-semibold text-white"
          >
            <RefreshCw className="w-4 h-4" />
            <span>เริ่มรอบใหม่ (ลุ้นฉากจบอื่น)</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface EndingGalleryModalProps {
  open: boolean;
  unlockedEndings: UnlockedEnding[];
  activeWorld: WorldConfig;
  onClose: () => void;
}

export const EndingGalleryModal: React.FC<EndingGalleryModalProps> = ({
  open,
  unlockedEndings,
  activeWorld,
  onClose,
}) => {
  if (!open) return null;

  const worldDefs: EndingDefinition[] = activeWorld.endingDefinitions || [];
  const unlockedIds = new Set(unlockedEndings.map((e) => e.id));

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[var(--nl-surface)] border border-[var(--nl-border)] rounded-2xl max-w-3xl w-full p-6 shadow-2xl my-auto max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-300" />
              <span>คลังฉากจบทั้งหมด (Ending Gallery)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              สะสมฉากจบระดับ N, R, SR และ SSR True Ending จากทุกโลกที่คุณเล่น
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active World Ending Roadmap */}
        {worldDefs.length > 0 && (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-[var(--nl-secondary)]">
              เส้นทางฉากจบของโลกปัจจุบัน: {activeWorld.title}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {worldDefs.map((def) => {
                const isUnlocked = unlockedIds.has(def.id);
                const style = RANK_STYLES[def.rank];
                return (
                  <div
                    key={def.id}
                    className={`rounded-xl p-3.5 border space-y-1.5 ${
                      isUnlocked
                        ? `bg-[var(--nl-bg)] ${style.border}`
                        : 'bg-[var(--nl-bg)]/60 border-white/8 opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${style.badge}`}
                      >
                        {def.rank}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {isUnlocked ? 'ปลดล็อกแล้ว' : 'ยังไม่ปลดล็อก'}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                      {!isUnlocked && <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                      <span>{isUnlocked ? def.title : '??? (เงื่อนไขลับ)'}</span>
                    </div>
                    <p className="text-xs text-slate-400">{def.conditionSummary}</p>
                    {isUnlocked && (
                      <p className="text-xs text-slate-200 pt-1 border-t border-white/8">
                        {def.epilogueTemplate}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Global Collection */}
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-white">
              ฉากจบที่สะสมแล้ว ({unlockedEndings.length})
            </span>
            <span className="text-slate-400">เรียงตามล่าสุด</span>
          </div>

          {unlockedEndings.length === 0 ? (
            <div className="rounded-xl bg-[var(--nl-bg)] border border-white/8 p-6 text-center text-xs text-slate-400 space-y-1.5">
              <Sparkles className="w-5 h-5 text-[var(--nl-secondary)] mx-auto" />
              <div>ยังไม่มีฉากจบที่ปลดล็อก เล่นเรื่องราวต่อจนถึงจุดหักเหสำคัญเพื่อรับการ์ดฉากจบแรกของคุณ</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {unlockedEndings.map((item) => {
                const style = RANK_STYLES[item.rank];
                return (
                  <div
                    key={`${item.id}-${item.turn}`}
                    className={`rounded-xl bg-[var(--nl-bg)] border ${style.border} p-4 space-y-1.5`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className={`px-2 py-0.5 rounded font-mono font-bold ${style.badge}`}>
                        {item.rank}
                      </span>
                      <span className="text-slate-400 font-mono">
                        {item.unlockedAt} · จังหวะ {item.turn}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-white">{item.title}</div>
                    <div className="text-[11px] text-[var(--nl-secondary)]">
                      {item.worldTitle} · {item.protagonistName}
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed pt-1">{item.epilogue}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
