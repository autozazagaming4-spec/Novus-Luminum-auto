import React, { useEffect, useState } from 'react';
import { Award, Dices, Flame, Plus, Sparkles, UserPlus } from 'lucide-react';
import type { GenderOption, NpcStance, SessionState } from '../types';

interface SystemFusionPanelProps {
  session: SessionState;
  dungeonMindEnabled: boolean;
  onToggleDungeonMind: () => void;
  onSelectTitle: (titleId: string) => void;
  onFuseSkills: (skillIdA: string, skillIdB: string) => void;
  onAddCastMember: (params: {
    name: string;
    gender: GenderOption;
    role: string;
    appearance: string;
    stance: NpcStance;
    secret?: string;
  }) => void;
  onOpenEndingGallery: () => void;
}

const METER_COLORS: Record<string, string> = {
  accent: 'var(--nl-accent)',
  rose: '#f43f5e',
  amber: '#f59e0b',
  emerald: '#10b981',
  sky: '#38bdf8',
};

export const SystemFusionPanel: React.FC<SystemFusionPanelProps> = ({
  session,
  dungeonMindEnabled,
  onToggleDungeonMind,
  onSelectTitle,
  onFuseSkills,
  onAddCastMember,
  onOpenEndingGallery,
}) => {
  const [skillA, setSkillA] = useState<string>(session.rpg.skills[0]?.id || '');
  const [skillB, setSkillB] = useState<string>(session.rpg.skills[1]?.id || '');
  const [showAddNpc, setShowAddNpc] = useState(false);

  useEffect(() => {
    const skills = session.rpg.skills;
    if (!skills.some((s) => s.id === skillA)) {
      setSkillA(skills[0]?.id || '');
    }
    if (!skills.some((s) => s.id === skillB)) {
      setSkillB(skills[1]?.id || skills[0]?.id || '');
    }
  }, [session.rpg.skills, skillA, skillB]);

  const [npcName, setNpcName] = useState('');
  const [npcGender, setNpcGender] = useState<GenderOption>('หญิง');
  const [npcRole, setNpcRole] = useState('');
  const [npcAppearance, setNpcAppearance] = useState('');
  const [npcStance, setNpcStance] = useState<NpcStance>('พันธมิตร');
  const [npcSecret, setNpcSecret] = useState('');

  const titles = session.rpg.titles || [];
  const activeTitle = titles.find((t) => t.id === session.rpg.activeTitleId) || titles[0];
  const worldMeters = session.worldMeters || [];

  const canFuse =
    session.rpg.skills.length >= 2 && skillA && skillB && skillA !== skillB;

  const handleCreateNpc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!npcName.trim() || !npcRole.trim()) return;
    onAddCastMember({
      name: npcName.trim(),
      gender: npcGender,
      role: npcRole.trim(),
      appearance: npcAppearance.trim(),
      stance: npcStance,
      secret: npcSecret.trim() || undefined,
    });
    setNpcName('');
    setNpcRole('');
    setNpcAppearance('');
    setNpcSecret('');
    setShowAddNpc(false);
  };

  return (
    <div className="space-y-6">
      {/* THE SYSTEM Window + Dungeon Mind + World Trackers */}
      <section className="rounded-2xl bg-[var(--nl-surface)] border border-[var(--nl-border)] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--nl-secondary)]" />
              <span>หน้าต่างระบบ (THE SYSTEM · ISEKAI ZERO)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              สวมใส่ฉายา หลอมรวมสกิลระดับตื่นรู้ และติดตามตัวแปรเฉพาะของโลกนี้
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleDungeonMind}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap transition-colors ${
                dungeonMindEnabled
                  ? 'bg-[var(--nl-secondary)]/15 border-[var(--nl-secondary)]/50 text-[var(--nl-secondary)]'
                  : 'bg-[var(--nl-bg)] border-white/12 text-slate-400 hover:text-white'
              }`}
            >
              <Dices className="w-3.5 h-3.5" />
              <span>Dungeon Mind: {dungeonMindEnabled ? 'เปิด' : 'ปิด'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenEndingGallery}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--nl-bg)] hover:bg-white/10 border border-amber-400/40 text-xs font-medium text-amber-300 whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5" />
              <span>เส้นทางฉากจบ ({session.unlockedEndings?.length || 0})</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* System Titles */}
          <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">ฉายาระบบ (System Titles)</span>
              {activeTitle && (
                <span className="text-[var(--nl-secondary)] font-mono">
                  ใช้งาน: {activeTitle.name}
                </span>
              )}
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {titles.map((title) => {
                const isEquipped = title.id === activeTitle?.id;
                return (
                  <button
                    key={title.id}
                    type="button"
                    onClick={() => onSelectTitle(title.id)}
                    className={`w-full text-left rounded-lg border p-2.5 transition-colors ${
                      isEquipped
                        ? 'bg-[var(--nl-accent)]/15 border-[var(--nl-accent)]/60 text-white'
                        : 'bg-[var(--nl-surface)] border-white/8 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>[{title.name}]</span>
                      <span className="text-[11px] font-mono text-[var(--nl-secondary)]">
                        {title.bonusLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{title.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Skill Fusion Lab */}
          <div className="rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-300" />
                <span>ห้องหลอมรวมสกิล (Skill Awakening & Fusion)</span>
              </span>
              <span className="text-slate-400">{session.rpg.skills.length} สกิล</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">สกิลหลัก</label>
                <select
                  value={skillA}
                  onChange={(e) => setSkillA(e.target.value)}
                  className="w-full rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-2 text-xs text-white"
                >
                  {session.rpg.skills.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.mpCost} MP)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">สกิลผสาน</label>
                <select
                  value={skillB}
                  onChange={(e) => setSkillB(e.target.value)}
                  className="w-full rounded-lg bg-[var(--nl-surface)] border border-white/12 px-2.5 py-2 text-xs text-white"
                >
                  {session.rpg.skills.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.mpCost} MP)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={!canFuse}
              onClick={() => {
                if (canFuse) onFuseSkills(skillA, skillB);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-semibold text-white disabled:opacity-45 transition-colors"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>หลอมรวมเป็นสกิลระดับ Awakened</span>
            </button>
            <p className="text-[11px] text-slate-400">
              เลือกสกิลที่ต่างกัน 2 สกิลเพื่อสร้างท่าไม้ตายใหม่ที่ประหยัด MP และทรงพลังยิ่งขึ้น
            </p>
          </div>
        </div>

        {/* World Custom Trackers */}
        {worldMeters.length > 0 && (
          <div className="pt-2 border-t border-white/10 space-y-2.5">
            <div className="text-xs font-semibold text-slate-300">
              ตัวแปรชี้วัดของโลก (World Trackers)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {worldMeters.map((meter) => {
                const pct = Math.max(
                  0,
                  Math.min(100, Math.round(((meter.value - meter.min) / Math.max(1, meter.max - meter.min)) * 100)),
                );
                return (
                  <div
                    key={meter.id}
                    className="rounded-xl bg-[var(--nl-bg)] border border-white/8 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200 font-medium">{meter.label}</span>
                      <span className="font-mono tabular-nums text-white">
                        {meter.value} / {meter.max}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: METER_COLORS[meter.tone] || 'var(--nl-accent)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* OOC Multi-NPC Quick Roster Builder */}
      <section className="rounded-2xl bg-[var(--nl-surface)] border border-white/10 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[var(--nl-secondary)]" />
              <span>เพิ่มตัวละคร NPC เข้าร่วมเรื่อง (OOC Roster)</span>
            </h3>
            <p className="text-xs text-slate-400">
              สร้างคู่แข่ง พันธมิตร หรือตัวละครลับใหม่เพื่อให้ AI นำเข้ามาในบทสนทนาได้ทันที
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddNpc((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/12 text-xs text-slate-200 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddNpc ? 'ซ่อนฟอร์ม' : 'เพิ่มตัวละคร'}</span>
          </button>
        </div>

        {showAddNpc && (
          <form onSubmit={handleCreateNpc} className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
            <input
              type="text"
              required
              value={npcName}
              onChange={(e) => setNpcName(e.target.value)}
              placeholder="ชื่อตัวละคร *"
              className="rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={npcRole}
              onChange={(e) => setNpcRole(e.target.value)}
              placeholder="บทบาท / อาชีพ (เช่น อัศวินปริศนา) *"
              className="rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
            />
            <select
              value={npcGender}
              onChange={(e) => setNpcGender(e.target.value as GenderOption)}
              aria-label="เพศ NPC"
              className="rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
            >
              <option value="หญิง">หญิง</option>
              <option value="ชาย">ชาย</option>
              <option value="ไม่ระบุ">ไม่ระบุ</option>
            </select>
            <select
              value={npcStance}
              onChange={(e) => setNpcStance(e.target.value as NpcStance)}
              aria-label="ท่าทีต่อผู้เล่น"
              className="rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
            >
              <option value="พันธมิตร">พันธมิตร</option>
              <option value="คู่แข่ง">คู่แข่ง</option>
              <option value="น่าสงสัย">น่าสงสัย</option>
              <option value="คนรัก">คนรัก</option>
              <option value="เป็นกลาง">เป็นกลาง</option>
            </select>
            <input
              type="text"
              value={npcAppearance}
              onChange={(e) => setNpcAppearance(e.target.value)}
              placeholder="รูปลักษณ์ สีผม สีตา (ไม่บังคับ)"
              className="rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={npcSecret}
              onChange={(e) => setNpcSecret(e.target.value)}
              placeholder="ความลับหรือแรงจูงใจที่ซ่อนอยู่ (ไม่บังคับ)"
              className="rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
            />
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-semibold text-white"
              >
                เพิ่มเข้าสู่ตัวละครในเรื่อง
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
