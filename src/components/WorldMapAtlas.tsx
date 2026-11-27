import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Link2,
  MapPin,
  Navigation,
  Radar,
  Search,
  ShieldAlert,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SCENE_BACKDROPS } from '../data/presets';
import type { MapNode, SceneVisualKey, SessionState } from '../types';

interface WorldMapAtlasProps {
  session: SessionState;
  isBusy: boolean;
  isScouting?: boolean;
  onTravelToNode: (node: MapNode) => void;
  onAddManualNode: (payload: {
    name: string;
    type: MapNode['type'];
    sceneKey: SceneVisualKey;
    description?: string;
    connectFromId?: string;
  }) => void;
  onScoutAdjacentNode: (fromNode: MapNode) => void;
  onUpdateNode: (nodeId: string, patch: Partial<MapNode>) => void;
  onToggleRouteLink: (nodeAId: string, nodeBId: string) => void;
  onDeleteNode: (nodeId: string) => void;
}

const NODE_TYPE_META: Record<
  MapNode['type'],
  { label: string; colorHex: string; borderHex: string }
> = {
  hub: { label: 'ย่านชุมชน / ฐาน', colorHex: '#1e3a5f', borderHex: '#38bdf8' },
  mystery: { label: 'พื้นที่ลึกลับ', colorHex: '#2e1f5e', borderHex: '#a78bfa' },
  danger: { label: 'เขตอันตราย', colorHex: '#63172b', borderHex: '#f43f5e' },
  sanctuary: { label: 'จุดปลอดภัย', colorHex: '#064e3b', borderHex: '#34d399' },
};

export const WorldMapAtlas: React.FC<WorldMapAtlasProps> = ({
  session,
  isBusy,
  isScouting = false,
  onTravelToNode,
  onAddManualNode,
  onScoutAdjacentNode,
  onUpdateNode,
  onToggleRouteLink,
  onDeleteNode,
}) => {
  const nodes = Array.isArray(session.map?.nodes) ? session.map.nodes : [];
  const currentNode = nodes.find((n) => n.id === session.map?.currentNodeId) || nodes[0] || null;

  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    currentNode?.id || nodes[0]?.id || '',
  );
  const [filterType, setFilterType] = useState<'all' | MapNode['type']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [zoomLevel, setZoomLevel] = useState<1 | 1.35>(1);
  const [linkingFromId, setLinkingFromId] = useState<string | null>(null);

  const [pinName, setPinName] = useState('');
  const [pinType, setPinType] = useState<MapNode['type']>('mystery');
  const [pinSceneKey, setPinSceneKey] = useState<SceneVisualKey>(session.sceneKey);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || currentNode || nodes[0] || null,
    [nodes, selectedNodeId, currentNode],
  );

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return nodes.filter((n) => {
      if (filterType !== 'all' && n.type !== filterType) return false;
      if (q && !n.name.toLowerCase().includes(q) && !(n.description || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [nodes, filterType, searchQuery]);

  const routePairs = useMemo(() => {
    const seen = new Set<string>();
    const pairs: Array<{ a: MapNode; b: MapNode }> = [];
    for (const node of nodes) {
      for (const targetId of node.connectedTo || []) {
        const target = nodes.find((n) => n.id === targetId);
        if (!target) continue;
        const key = [node.id, target.id].sort().join('::');
        if (seen.has(key)) continue;
        seen.add(key);
        pairs.push({ a: node, b: target });
      }
    }
    return pairs;
  }, [nodes]);

  const clearedCount = nodes.filter((n) => n.isCleared).length;

  const handleNodeClick = (node: MapNode) => {
    if (linkingFromId && linkingFromId !== node.id) {
      onToggleRouteLink(linkingFromId, node.id);
      setLinkingFromId(null);
      setSelectedNodeId(node.id);
      return;
    }
    setSelectedNodeId(node.id);
  };

  const handleSubmitPin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pinName.trim();
    if (!clean) return;
    onAddManualNode({
      name: clean,
      type: pinType,
      sceneKey: pinSceneKey,
      connectFromId: selectedNode?.id || currentNode?.id,
    });
    setPinName('');
  };

  const selectedBackdrop = selectedNode?.sceneKey
    ? SCENE_BACKDROPS[selectedNode.sceneKey]
    : SCENE_BACKDROPS[session.sceneKey];

  return (
    <section className="rounded-2xl bg-[var(--nl-surface)] border border-[var(--nl-border)] p-5 space-y-5">
      {/* Header & Metrics */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2">
            <Compass className="w-4 h-4 text-[var(--nl-secondary)]" />
            <span>แผนที่ยุทธศาสตร์โลก (Interactive World Atlas)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            ตำแหน่งปัจจุบัน: <span className="text-white font-medium">{currentNode?.name || session.location}</span>
            {' · '}ซิงก์ฉากหลังอัตโนมัติตามพื้นที่ที่ยืนอยู่
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-slate-300">
          <span>ค้นพบแล้ว: {nodes.length} แห่ง</span>
          <span>เคลียร์แล้ว: {clearedCount}</span>
          <span>เส้นทาง: {routePairs.length} สาย</span>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-[var(--nl-bg)] border border-white/10 overflow-x-auto">
          {(
            [
              { id: 'all', label: 'ทั้งหมด' },
              { id: 'hub', label: 'ฐาน / เมือง' },
              { id: 'mystery', label: 'ลึกลับ' },
              { id: 'danger', label: 'อันตราย' },
              { id: 'sanctuary', label: 'ปลอดภัย' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterType(f.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                filterType === f.id
                  ? 'bg-[var(--nl-accent)] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อพื้นที่..."
              className="w-full rounded-xl bg-[var(--nl-bg)] border border-white/12 pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[var(--nl-secondary)]"
            />
          </div>

          <button
            type="button"
            onClick={() => setZoomLevel((z) => (z === 1 ? 1.35 : 1))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--nl-bg)] hover:bg-white/10 border border-white/12 text-xs text-slate-200 whitespace-nowrap"
            title="ซูมแผนที่"
          >
            {zoomLevel === 1 ? <ZoomIn className="w-3.5 h-3.5" /> : <ZoomOut className="w-3.5 h-3.5" />}
            <span className="font-mono tabular-nums">{zoomLevel === 1 ? '1.0x' : '1.35x'}</span>
          </button>

          {currentNode && (
            <button
              type="button"
              disabled={isBusy || isScouting}
              onClick={() => onScoutAdjacentNode(selectedNode || currentNode)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white disabled:opacity-50 whitespace-nowrap transition-colors"
            >
              <Radar className={`w-3.5 h-3.5 ${isScouting ? 'animate-spin' : ''}`} />
              <span>{isScouting ? 'กำลังสำรวจ...' : 'สำรวจพื้นที่ใหม่ (AI Scout)'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Split: Interactive SVG Map Canvas + Selected Node Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl bg-[var(--nl-bg)] border border-white/10 p-3 flex flex-col gap-2.5">
          {linkingFromId && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200">
              <span>คลิกเลือกจุดปลายทางบนแผนที่เพื่อเชื่อม/ยกเลิกเส้นทาง</span>
              <button
                type="button"
                onClick={() => setLinkingFromId(null)}
                className="text-amber-100 underline ml-2"
              >
                ยกเลิก
              </button>
            </div>
          )}

          <div className="overflow-auto rounded-lg bg-[#06080e] border border-white/8">
            <svg
              viewBox="0 0 320 240"
              className="w-full h-64 sm:h-72 mx-auto transition-transform origin-center"
              style={{ transform: `scale(${zoomLevel})` }}
            >
              <defs>
                <pattern id="atlas-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path
                    d="M 24 0 L 0 0 0 24"
                    fill="none"
                    stroke="rgba(148,163,184,0.08)"
                    strokeWidth="0.7"
                  />
                </pattern>
                <radialGradient id="atlas-glow" cx="50%" cy="50%" r="55%">
                  <stop offset="0%" stopColor="var(--nl-accent)" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="transparent" stopOpacity="0" />
                </radialGradient>
              </defs>

              <rect width="320" height="240" fill="url(#atlas-grid)" />
              {currentNode && (
                <circle cx={currentNode.x} cy={currentNode.y} r="75" fill="url(#atlas-glow)" />
              )}

              {/* Route Paths */}
              {routePairs.map(({ a, b }) => {
                const touchesCurrent = a.id === currentNode?.id || b.id === currentNode?.id;
                const touchesSelected = a.id === selectedNode?.id || b.id === selectedNode?.id;
                return (
                  <line
                    key={`${a.id}-${b.id}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={
                      touchesSelected
                        ? 'var(--nl-secondary)'
                        : touchesCurrent
                          ? 'rgba(124, 92, 255, 0.65)'
                          : 'rgba(148,163,184,0.28)'
                    }
                    strokeWidth={touchesSelected ? 2 : 1.4}
                    strokeDasharray={touchesCurrent ? undefined : '4 3'}
                  />
                );
              })}

              {/* Nodes */}
              {nodes.map((node) => {
                const isCurrent = node.id === currentNode?.id;
                const isSelected = node.id === selectedNode?.id;
                const isDimmed = !filteredNodes.some((fn) => fn.id === node.id);
                const meta = NODE_TYPE_META[node.type] || NODE_TYPE_META.mystery;
                return (
                  <g
                    key={node.id}
                    className="cursor-pointer"
                    opacity={isDimmed ? 0.25 : 1}
                    onClick={() => handleNodeClick(node)}
                  >
                    {isCurrent && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={14}
                        fill="none"
                        stroke="var(--nl-secondary)"
                        strokeWidth="1.2"
                        strokeDasharray="3 2"
                        opacity="0.85"
                      />
                    )}
                    {isSelected && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={11.5}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="1.4"
                        opacity="0.9"
                      />
                    )}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={isCurrent ? 8.5 : 7}
                      fill={isCurrent ? 'var(--nl-accent)' : meta.colorHex}
                      stroke={isCurrent ? '#ffffff' : meta.borderHex}
                      strokeWidth={isCurrent ? 2 : 1.6}
                    />
                    {node.isCleared && (
                      <circle
                        cx={node.x + 6}
                        cy={node.y - 6}
                        r={3}
                        fill="#10b981"
                        stroke="#06080e"
                        strokeWidth="1"
                      />
                    )}
                    <text
                      x={node.x}
                      y={node.y + 19}
                      textAnchor="middle"
                      className={`text-[8.5px] ${
                        isCurrent || isSelected ? 'fill-white font-semibold' : 'fill-slate-300'
                      }`}
                    >
                      {node.name.slice(0, 22)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Map Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 px-1">
            <div className="flex flex-wrap items-center gap-3">
              {Object.entries(NODE_TYPE_META).map(([key, meta]) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full border"
                    style={{ backgroundColor: meta.colorHex, borderColor: meta.borderHex }}
                  />
                  <span>{meta.label}</span>
                </span>
              ))}
            </div>
            <span className="text-slate-500">คลิกจุดบนแผนที่เพื่อตรวจสอบหรือเดินทาง</span>
          </div>
        </div>

        {/* Selected Node Inspector */}
        <div className="lg:col-span-5 rounded-xl bg-[var(--nl-bg)] border border-white/10 p-4 flex flex-col justify-between gap-4">
          {selectedNode ? (
            <>
              <div className="space-y-3">
                {/* Scene Sync Preview Banner */}
                <div className="relative h-28 rounded-lg overflow-hidden border border-white/10">
                  <img
                    src={selectedNode.cgUrl || selectedBackdrop.imagePath}
                    alt={selectedBackdrop.label}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {selectedNode.name}
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">
                        ฉากซิงก์: {selectedNode.cgUrl ? 'AI Scene CG ประจำพื้นที่' : selectedBackdrop.label}
                      </div>
                    </div>
                    {selectedNode.id === currentNode?.id && (
                      <span className="font-mono text-[11px] font-semibold text-[var(--nl-secondary)] shrink-0">
                        ตำแหน่งปัจจุบัน
                      </span>
                    )}
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-[var(--nl-surface)] border border-white/8 py-2 px-1.5">
                    <div className="text-[10px] text-slate-500">ระดับอันตราย</div>
                    <div className="text-xs font-mono tabular-nums font-semibold text-rose-300 mt-0.5 flex items-center justify-center gap-1">
                      <ShieldAlert className="w-3 h-3" />
                      <span>Lv.{selectedNode.dangerLevel || 1}/5</span>
                    </div>
                  </div>
                  <div className="rounded-lg bg-[var(--nl-surface)] border border-white/8 py-2 px-1.5">
                    <div className="text-[10px] text-slate-500">เข้าเยือนแล้ว</div>
                    <div className="text-xs font-mono tabular-nums font-semibold text-white mt-0.5">
                      {selectedNode.visitCount || 1} ครั้ง
                    </div>
                  </div>
                  <div className="rounded-lg bg-[var(--nl-surface)] border border-white/8 py-2 px-1.5">
                    <div className="text-[10px] text-slate-500">ค้นพบจังหวะ</div>
                    <div className="text-xs font-mono tabular-nums font-semibold text-[var(--nl-secondary)] mt-0.5">
                      #{selectedNode.discoveredAtTurn || 1}
                    </div>
                  </div>
                </div>

                {/* Description */}
                <p className="text-xs text-slate-300 leading-relaxed">
                  {selectedNode.description || 'ยังไม่มีบันทึกภูมิประเทศโดยละเอียดของพื้นที่นี้'}
                </p>

                {/* Synced Scene Type / Notes */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] text-slate-400">
                    บันทึกนักสำรวจประจำพื้นที่ (Field Notes)
                  </label>
                  <textarea
                    rows={2}
                    value={selectedNode.notes || ''}
                    onChange={(e) => onUpdateNode(selectedNode.id, { notes: e.target.value })}
                    placeholder="จดเบาะแส ศัตรู หรือความลับที่พบในพื้นที่นี้..."
                    className="w-full rounded-lg bg-[var(--nl-surface)] border border-white/10 px-2.5 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-[var(--nl-secondary)] resize-none"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  disabled={isBusy || selectedNode.id === currentNode?.id}
                  onClick={() => onTravelToNode(selectedNode)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white disabled:opacity-45 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>
                    {selectedNode.id === currentNode?.id
                      ? 'คุณกำลังอยู่ในพื้นที่นี้'
                      : `เดินทางด่วนไปยัง "${selectedNode.name}"`}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNode(selectedNode.id, { isCleared: !selectedNode.isCleared })
                    }
                    className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                      selectedNode.isCleared
                        ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{selectedNode.isCleared ? 'เคลียร์พื้นที่แล้ว' : 'ทำเครื่องหมายเคลียร์'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setLinkingFromId((curr) => (curr === selectedNode.id ? null : selectedNode.id))
                    }
                    className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                      linkingFromId === selectedNode.id
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>เชื่อมเส้นทาง</span>
                  </button>
                </div>

                {selectedNode.id !== currentNode?.id && nodes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextSel = currentNode?.id || '';
                      onDeleteNode(selectedNode.id);
                      setSelectedNodeId(nextSel);
                    }}
                    className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-400/40 text-xs text-slate-400 hover:text-rose-200 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ลบหมุดสถานที่นี้</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-400 py-8 text-center">
              เลือกจุดบนแผนที่เพื่อดูข้อมูลพื้นที่
            </div>
          )}
        </div>
      </div>

      {/* Manual Pin Builder */}
      <form
        onSubmit={handleSubmitPin}
        className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2"
      >
        <input
          type="text"
          value={pinName}
          onChange={(e) => setPinName(e.target.value)}
          placeholder="ปักหมุดสถานที่ใหม่ด้วยตนเอง (เช่น หอคอยร้าง, คลับลับใต้ดิน)..."
          className="sm:col-span-5 rounded-xl bg-[var(--nl-bg)] border border-white/12 px-3 py-2 text-xs text-white"
        />
        <select
          value={pinType}
          onChange={(e) => setPinType(e.target.value as MapNode['type'])}
          aria-label="ประเภทสถานที่"
          className="sm:col-span-2 rounded-xl bg-[var(--nl-bg)] border border-white/12 px-2.5 py-2 text-xs text-slate-200"
        >
          <option value="hub">ย่านชุมชน / ฐาน</option>
          <option value="mystery">พื้นที่ลึกลับ</option>
          <option value="danger">เขตอันตราย</option>
          <option value="sanctuary">จุดปลอดภัย</option>
        </select>
        <select
          value={pinSceneKey}
          onChange={(e) => setPinSceneKey(e.target.value as SceneVisualKey)}
          aria-label="ไบโอมฉากหลังประจำจุดนี้"
          className="sm:col-span-3 rounded-xl bg-[var(--nl-bg)] border border-white/12 px-2.5 py-2 text-xs text-slate-200"
        >
          {Object.values(SCENE_BACKDROPS).map((sc) => (
            <option key={sc.key} value={sc.key}>
              ไบโอม: {sc.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={!pinName.trim()}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--nl-accent)] hover:bg-[var(--nl-accent-hover)] text-xs font-medium text-white disabled:opacity-50 whitespace-nowrap"
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>ปักหมุด</span>
        </button>
      </form>
    </section>
  );
};
