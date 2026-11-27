import { EMOTION_PROFILES } from '../data/presets';
import type {
  AppSettings,
  DynamicOpeningResult,
  EmotionKey,
  EpisodeSummary,
  MapNode,
  SceneVisualKey,
  SessionState,
  TurnResult,
  WorldConfig,
} from '../types';
import { detectEmotionFromText } from '../utils/storyEngine';
import { resolveDungeonMindCheck } from '../utils/gameSystems';

export class ApiError extends Error {
  status: number;
  code?: string;
  detail?: string;

  constructor(message: string, status: number, code?: string, detail?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

export function isAbortError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  if (err instanceof Error && (err.name === 'AbortError' || /USER_ABORTED/i.test(err.message))) {
    return true;
  }
  return false;
}

const DEFAULT_CLIENT_TIMEOUT_MS = 45000;
const STREAM_CLIENT_TIMEOUT_MS = 55000;

function compactSessionForApi(session: SessionState) {
  const allMemories = Array.isArray(session.memories) ? session.memories : [];
  const headMemories = allMemories.slice(0, 2);
  const tailMemories = allMemories.slice(-24);
  const combinedMemories = Array.from(new Set([...headMemories, ...tailMemories]));

  const anchors = Array.isArray(session.memoryAnchors) ? session.memoryAnchors : [];
  const pinnedAnchors = anchors.filter((a) => a.pinned);
  const recentUnpinned = anchors.filter((a) => !a.pinned).slice(0, 4);

  return {
    turn: session.turn,
    arcNumber: session.arcNumber,
    episodeNumber: session.episodeNumber,
    turnsInEpisode: session.turnsInEpisode,
    matureMode: Boolean(session.matureMode),
    location: session.location,
    objective: session.objective,
    mood: session.mood,
    tension: session.tension,
    sceneKey: session.sceneKey,
    items: session.items,
    memories: combinedMemories,
    memoryAnchors: [...pinnedAnchors, ...recentUnpinned],
    episodeArchive: (session.episodeArchive || []).slice(0, 6).map((ep) => ({
      arcNumber: ep.arcNumber,
      episodeNumber: ep.episodeNumber,
      title: ep.title,
      recapBullets: ep.recapBullets.slice(0, 3),
      affinityHighlight: ep.affinityHighlight,
    })),
    worldMeters: (session.worldMeters || []).map((m) => ({
      id: m.id,
      label: m.label,
      value: m.value,
      max: m.max,
    })),
    lorebook: session.lorebook.slice(-10).map((l) => ({
      title: l.title,
      detail: l.detail,
    })),
    cast: session.cast.map((c) => ({
      id: c.id,
      name: c.name,
      gender: c.gender,
      role: c.role,
      appearance: c.appearance,
      mood: c.mood,
      affinity: c.affinity,
      relationshipTier: c.relationshipTier,
      trustNotes: (c.trustNotes || []).slice(-6),
      isPrimary: c.isPrimary,
      stance: c.stance,
      secret: c.secret,
    })),
    messages: session.messages.slice(-12).map((m) => ({
      sender: m.sender,
      mode: m.mode,
      text: m.text,
    })),
    map: {
      currentNodeId: session.map?.currentNodeId,
      nodes: (session.map?.nodes || []).slice(-14).map((n) => ({
        id: n.id,
        name: n.name,
        type: n.type,
        connectedTo: n.connectedTo,
        sceneKey: n.sceneKey,
        dangerLevel: n.dangerLevel,
        isCleared: n.isCleared,
      })),
    },
    rpg: session.rpg,
    world: {
      id: session.world.id,
      title: session.world.title,
      genre: session.world.genre,
      worldRules: session.world.worldRules,
      worldBoundaries: session.world.worldBoundaries,
      powerSystem: session.world.powerSystem,
      location: session.world.location,
      initialObjective: session.world.initialObjective,
      hasCompanion: session.world.hasCompanion,
      isMature: Boolean(session.world.isMature || session.matureMode),
      protagonist: session.world.protagonist,
      companion: session.world.companion,
    },
  };
}

function createLinkedController(timeoutMs: number, externalSignal?: AbortSignal) {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort(new DOMException('Aborted by user', 'AbortError'));
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort(new Error('CLIENT_TIMEOUT'));
  }, timeoutMs);

  const cleanup = () => {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  };

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup,
  };
}

async function postJson<T>(
  url: string,
  body: unknown,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<T> {
  const { signal: externalSignal, timeoutMs = DEFAULT_CLIENT_TIMEOUT_MS } = options;
  const linked = createLinkedController(timeoutMs, externalSignal);

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: linked.signal,
    });
  } catch (err) {
    linked.cleanup();
    if (externalSignal?.aborted) {
      throw new DOMException('Aborted by user', 'AbortError');
    }
    if (linked.didTimeout()) {
      throw new ApiError(
        'การเชื่อมต่อใช้เวลานานเกินกำหนด กรุณาลองใหม่หรือปรับระดับการคิดของ AI เป็น "ตอบไว"',
        504,
        'CLIENT_TIMEOUT',
      );
    }
    throw err;
  }

  let rawText = '';
  try {
    rawText = await res.text().catch(() => '');
  } finally {
    linked.cleanup();
  }

  if (externalSignal?.aborted) {
    throw new DOMException('Aborted by user', 'AbortError');
  }

  let data: Record<string, unknown> = {};
  if (rawText) {
    try {
      data = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }
  if (!res.ok) {
    const serverMsg = typeof data?.error === 'string' ? data.error : '';
    const code = typeof data?.code === 'string' ? data.code : undefined;
    const detail = typeof data?.detail === 'string' ? data.detail : undefined;
    if (serverMsg) {
      throw new ApiError(serverMsg, res.status, code, detail);
    }
    if (res.status === 403) {
      throw new ApiError(
        'การเชื่อมต่อถูกปฏิเสธ (403 Forbidden) กรุณาตรวจสอบ GEMINI_API_KEY ใน Settings > Secrets หรือรีเฟรชหน้าเว็บใหม่ (สามารถสลับเป็นโหมดออฟไลน์เพื่อเล่นต่อได้)',
        403,
        'PROXY_FORBIDDEN',
      );
    }
    throw new ApiError(`เซิร์ฟเวอร์ตอบกลับผิดพลาด (${res.status})`, res.status, code, detail);
  }
  return data as T;
}

export async function fetchHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  const res = await fetch('/api/health');
  if (!res.ok) return { ok: false, aiConfigured: false };
  return res.json();
}

export async function requestAiWorldBuilder(
  params: {
    promptText: string;
    proName: string;
    proGender: string;
    hasCompanion: boolean;
    compName: string;
    compGender: string;
    boundaries: string;
    settings: AppSettings;
  },
  signal?: AbortSignal,
): Promise<WorldConfig> {
  const data = await postJson<{ world: WorldConfig }>('/api/gemini/world-builder', params, {
    signal,
    timeoutMs: 50000,
  });
  return data.world;
}

export async function requestAiDynamicOpening(
  world: WorldConfig,
  settings: AppSettings,
  previousSnippet = '',
  signal?: AbortSignal,
): Promise<DynamicOpeningResult> {
  const data = await postJson<{ opening: DynamicOpeningResult }>(
    '/api/gemini/dynamic-opening',
    {
      world,
      settings,
      previousSnippet,
    },
    { signal },
  );
  const op = data.opening;
  const emoKey = String(op.emotion || '').toLowerCase() as EmotionKey;
  const resolvedEmotion: EmotionKey = EMOTION_PROFILES[emoKey]
    ? emoKey
    : detectEmotionFromText(op.openingNarration || '', op.mood || '').key;

  return {
    scenarioTag: String(op.scenarioTag || 'ฉากเปิดสุ่มใหม่').trim(),
    location: String(op.location || world.location || 'จุดเริ่มต้น').trim(),
    mood: String(op.mood || world.companion?.initialMood || 'ตื่นตัว').trim(),
    emotion: resolvedEmotion,
    objective: String(op.objective || world.initialObjective || 'สำรวจสถานการณ์ตรงหน้า').trim(),
    openingNarration: String(op.openingNarration || '').trim(),
    suggestedActions: Array.isArray(op.suggestedActions)
      ? op.suggestedActions.slice(0, 3).map((s) => String(s).trim()).filter(Boolean)
      : world.initialSuggestions || [],
    engineLabel: op.engineLabel || 'DYNAMIC OPENING · GEMINI',
  };
}

function normalizeTurnResult(
  session: SessionState,
  settings: AppSettings,
  tr: TurnResult,
): TurnResult {
  const emoKey = String(tr.emotion || '').toLowerCase() as EmotionKey;
  const resolvedEmotion: EmotionKey = EMOTION_PROFILES[emoKey]
    ? emoKey
    : detectEmotionFromText(tr.narration || '', tr.mood || '').key;

  const resolvedDmCheck =
    tr.dungeonMindCheck ||
    (settings.dungeonMindEnabled && tr.dungeonMindTrigger?.stat
      ? resolveDungeonMindCheck(
          session.rpg,
          tr.dungeonMindTrigger.stat,
          typeof tr.dungeonMindTrigger.dc === 'number' ? tr.dungeonMindTrigger.dc : 12,
          tr.dungeonMindTrigger.reason || 'ทดสอบสถานการณ์ Dungeon Mind',
        )
      : null);

  return {
    ...tr,
    narration: String(tr.narration || '').trim(),
    emotion: resolvedEmotion,
    mood: String(tr.mood || session.mood || 'ตั้งใจ').trim(),
    tension:
      typeof tr.tension === 'number'
        ? Math.max(0, Math.min(100, Math.round(tr.tension)))
        : session.tension,
    affinityDelta:
      typeof tr.affinityDelta === 'number'
        ? Math.max(-15, Math.min(15, Math.round(tr.affinityDelta)))
        : 0,
    dungeonMindCheck: resolvedDmCheck,
    suggestedActions: Array.isArray(tr.suggestedActions)
      ? tr.suggestedActions.slice(0, 3).map((s) => String(s).trim()).filter(Boolean)
      : Array.isArray(session.suggestedActions)
        ? session.suggestedActions
        : [],
  };
}

export async function requestAiTurn(
  session: SessionState,
  userInput: string,
  mode: 'ic' | 'ooc',
  settings: AppSettings,
  rerollPrevious = '',
  signal?: AbortSignal,
): Promise<TurnResult> {
  const data = await postJson<{ turnResult: TurnResult }>(
    '/api/gemini/turn',
    {
      session: compactSessionForApi(session),
      userInput,
      mode,
      settings,
      rerollPrevious,
    },
    { signal },
  );
  return normalizeTurnResult(session, settings, data.turnResult);
}

export interface TurnStreamCallbacks {
  signal?: AbortSignal;
  onStatus?: (status: {
    stage: 'connecting' | 'streaming' | 'fallback';
    provider?: string;
    reset?: boolean;
  }) => void;
  onChunk?: (accumulatedNarration: string) => void;
}

export async function requestAiTurnStream(
  session: SessionState,
  userInput: string,
  mode: 'ic' | 'ooc',
  settings: AppSettings,
  rerollPrevious = '',
  callbacks: TurnStreamCallbacks = {},
): Promise<TurnResult> {
  const { signal: externalSignal, onStatus, onChunk } = callbacks;
  const linked = createLinkedController(STREAM_CLIENT_TIMEOUT_MS, externalSignal);

  let res: Response;
  try {
    res = await fetch('/api/gemini/turn-stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session: compactSessionForApi(session),
        userInput,
        mode,
        settings,
        rerollPrevious,
      }),
      signal: linked.signal,
    });
  } catch (err) {
    linked.cleanup();
    if (externalSignal?.aborted) {
      throw new DOMException('Aborted by user', 'AbortError');
    }
    if (linked.didTimeout()) {
      throw new ApiError(
        'การเชื่อมต่อใช้เวลานานเกินกำหนด กรุณาลองใหม่อีกครั้ง',
        504,
        'CLIENT_TIMEOUT',
      );
    }
    throw err;
  }

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !res.body || !contentType.includes('text/event-stream')) {
    const rawText = await res.text().catch(() => '');
    linked.cleanup();
    let data: Record<string, unknown> = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        data = {};
      }
    }
    const serverMsg = typeof data?.error === 'string' ? data.error : '';
    const code = typeof data?.code === 'string' ? data.code : undefined;
    const detail = typeof data?.detail === 'string' ? data.detail : undefined;
    throw new ApiError(
      serverMsg || `เซิร์ฟเวอร์ตอบกลับผิดพลาด (${res.status})`,
      res.status || 502,
      code,
      detail,
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let accumulatedNarration = '';
  let finalResult: TurnResult | null = null;

  const processEventBlock = (block: string) => {
    const lines = block.split(/\r?\n/);
    let eventName = 'message';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;

    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
    } catch {
      return;
    }

    if (eventName === 'status') {
      const stage = payload.stage;
      if (stage === 'connecting' || stage === 'streaming' || stage === 'fallback') {
        if (payload.reset) {
          accumulatedNarration = '';
          onChunk?.('');
        }
        onStatus?.({
          stage,
          provider: typeof payload.provider === 'string' ? payload.provider : undefined,
          reset: Boolean(payload.reset),
        });
      }
    } else if (eventName === 'chunk') {
      const delta = typeof payload.text === 'string' ? payload.text : '';
      if (delta) {
        accumulatedNarration += delta;
        onChunk?.(accumulatedNarration);
      }
    } else if (eventName === 'done') {
      if (payload.turnResult && typeof payload.turnResult === 'object') {
        finalResult = normalizeTurnResult(
          session,
          settings,
          payload.turnResult as TurnResult,
        );
      }
    } else if (eventName === 'error') {
      const msg =
        typeof payload.error === 'string'
          ? payload.error
          : 'ไม่สามารถสร้างเรื่องราวต่อได้ในขณะนี้';
      const status = typeof payload.status === 'number' ? payload.status : 502;
      const code = typeof payload.code === 'string' ? payload.code : 'STREAM_ERROR';
      const detail = typeof payload.detail === 'string' ? payload.detail : undefined;
      throw new ApiError(msg, status, code, detail);
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const normalized = buffer.replace(/\r\n/g, '\n');
      const parts = normalized.split('\n\n');
      buffer = parts.pop() || '';
      for (const block of parts) {
        if (block.trim()) processEventBlock(block);
      }
    }
    if (buffer.trim()) {
      processEventBlock(buffer.replace(/\r\n/g, '\n'));
    }
  } catch (err) {
    if (externalSignal?.aborted) {
      throw new DOMException('Aborted by user', 'AbortError');
    }
    if (linked.didTimeout()) {
      throw new ApiError(
        'AI ตอบสนองช้าเกินเวลาที่กำหนด กรุณากด "ลองใหม่" หรือปรับระดับ Thinking เป็น "ตอบไว"',
        504,
        'CLIENT_TIMEOUT',
      );
    }
    throw err;
  } finally {
    linked.cleanup();
    try {
      reader.releaseLock();
    } catch {}
  }

  if (externalSignal?.aborted) {
    throw new DOMException('Aborted by user', 'AbortError');
  }

  if (!finalResult) {
    throw new ApiError(
      'การสตรีมข้อมูลสิ้นสุดก่อนได้รับผลลัพธ์สมบูรณ์ กรุณาลองใหม่อีกครั้ง',
      502,
      'INCOMPLETE_STREAM',
    );
  }

  return finalResult;
}

export async function requestAiEpisodeRecap(
  session: SessionState,
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<EpisodeSummary> {
  const data = await postJson<{
    recap: {
      title: string;
      recapBullets: string[];
      affinityHighlight: string;
      nextEpisodeHook: string;
    };
  }>('/api/gemini/episode-recap', { session: compactSessionForApi(session), settings }, { signal });

  return {
    id: `ep-${Date.now()}`,
    arcNumber: session.arcNumber,
    episodeNumber: session.episodeNumber,
    title: data.recap.title || `Episode ${session.episodeNumber}`,
    recapBullets: Array.isArray(data.recap.recapBullets) ? data.recap.recapBullets : [],
    affinityHighlight: data.recap.affinityHighlight || '',
    nextEpisodeHook: data.recap.nextEpisodeHook || '',
    completedAtTurn: session.turn,
  };
}

export async function requestAiSuggestions(
  session: SessionState,
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<string[]> {
  const data = await postJson<{ suggestedActions: string[] }>(
    '/api/gemini/suggestions',
    {
      session: compactSessionForApi(session),
      settings,
    },
    { signal },
  );
  return Array.isArray(data?.suggestedActions)
    ? data.suggestedActions.slice(0, 3).map((s) => String(s).trim()).filter(Boolean)
    : [];
}

export async function compressImageDataUrl(
  dataUrl: string,
  maxWidth = 384,
  maxHeight = 384,
  quality = 0.84,
): Promise<string> {
  if (!dataUrl || dataUrl.startsWith('data:image/svg+xml') || typeof document === 'undefined') {
    return dataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / (img.width || maxWidth), maxHeight / (img.height || maxHeight));
        const targetW = Math.max(64, Math.round((img.width || maxWidth) * scale));
        const targetH = Math.max(64, Math.round((img.height || maxHeight) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/webp', quality);
        resolve(compressed.startsWith('data:image/webp') ? compressed : canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function requestAiPortrait(
  params: {
    name: string;
    gender: string;
    role: string;
    appearance: string;
    mood: string;
    genre: string;
    matureMode?: boolean;
  },
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<string> {
  const data = await postJson<{ imageUrl: string }>(
    '/api/gemini/portrait',
    {
      ...params,
      settings,
    },
    { signal, timeoutMs: 50000 },
  );
  return compressImageDataUrl(data.imageUrl, 384, 384, 0.85);
}

export async function requestAiSceneCg(
  params: {
    title: string;
    genre: string;
    location: string;
    mood: string;
    narration: string;
    matureMode?: boolean;
  },
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<string> {
  const data = await postJson<{ imageUrl: string }>(
    '/api/gemini/scene-cg',
    {
      ...params,
      settings,
    },
    { signal, timeoutMs: 50000 },
  );
  return compressImageDataUrl(data.imageUrl, 960, 540, 0.82);
}

export async function requestAiMemorySummary(
  session: SessionState,
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<string> {
  const data = await postJson<{ summary: string }>(
    '/api/gemini/summarize-memory',
    {
      session: compactSessionForApi(session),
      settings,
    },
    { signal },
  );
  return data.summary;
}

export async function requestAiMapScout(
  session: SessionState,
  fromNode: MapNode,
  settings: AppSettings,
  signal?: AbortSignal,
): Promise<{
  name: string;
  type: MapNode['type'];
  sceneKey: SceneVisualKey;
  description: string;
  dangerLevel: number;
  hook?: string;
}> {
  const data = await postJson<{
    scouted: {
      name: string;
      type: MapNode['type'];
      sceneKey: SceneVisualKey;
      description: string;
      dangerLevel: number;
      hook?: string;
    };
  }>(
    '/api/gemini/map-scout',
    {
      session: compactSessionForApi(session),
      fromNode: {
        id: fromNode.id,
        name: fromNode.name,
        type: fromNode.type,
        description: fromNode.description,
      },
      settings,
    },
    { signal },
  );
  return data.scouted;
}
