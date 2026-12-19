import { BrushPreset, deserializeBrushPreset } from './brushes';
import { DrawingDocument, SerializedDocument } from './document';

const KEYS = {
  SESSION: 'zoomart_session_v1',
  PROJECTS: 'zoomart_projects_v1',
  SETTINGS: 'zoomart_settings_v1',
  CUSTOM_BRUSHES: 'zoomart_custom_brushes_v1',
  HUD_PREFS: 'zoomart_hud_prefs_v1',
  QUICK_TOOLS: 'zoomart_quick_tools_v1',
} as const;

export type CanvasPaperTheme = 'white' | 'parchment' | 'obsidian';

export interface AppSettings {
  lagoonMirrored: boolean;
  canvasTheme: CanvasPaperTheme;
  showSubtleGrid: boolean;
  reduceMotion: boolean;
  autosaveEnabled: boolean;
  stylusPressureSim: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  lagoonMirrored: false,
  canvasTheme: 'white',
  showSubtleGrid: false,
  reduceMotion: false,
  autosaveEnabled: true,
  stylusPressureSim: true,
};

export interface SavedProjectMeta {
  id: string;
  title: string;
  updatedAt: number;
  strokeCount: number;
  layerCount: number;
  levelCount: number;
  thumbnailDataUrl: string;
  document: SerializedDocument;
}

export interface HudPreferences {
  showLeftPalette: boolean;
  showBrushPuck: boolean;
  showLagoon: boolean;
  puckCenterAction: 'eraser_toggle' | 'undo' | 'color_puck' | 'fit_view';
  visibleTopTools: {
    undo: boolean;
    redo: boolean;
    select: boolean;
    layers: boolean;
    image: boolean;
    exportPng: boolean;
  };
}

export const DEFAULT_HUD_PREFS: HudPreferences = {
  showLeftPalette: true,
  showBrushPuck: true,
  showLagoon: true,
  puckCenterAction: 'eraser_toggle',
  visibleTopTools: {
    undo: true,
    redo: true,
    select: true,
    layers: true,
    image: true,
    exportPng: true,
  },
};

export interface QuickToolsState {
  recentIds: string[];
  pinnedIds: string[];
}

export const DEFAULT_QUICK_TOOLS: QuickToolsState = {
  recentIds: ['hb_pencil', 'copic_blending_marker', 'wet_oil_brush', 'soft_airbrush'],
  pinnedIds: ['hb_pencil', 'inking_pen', 'copic_blending_marker', 'watercolor_wash', 'hard_eraser'],
};

function safeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadSettings(): AppSettings {
  const store = safeStorage();
  if (!store) return { ...DEFAULT_SETTINGS };
  try {
    const raw = store.getItem(KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Quota exceeded or disabled storage
  }
}

export function loadHudPrefs(): HudPreferences {
  const store = safeStorage();
  if (!store) return { ...DEFAULT_HUD_PREFS, visibleTopTools: { ...DEFAULT_HUD_PREFS.visibleTopTools } };
  try {
    const raw = store.getItem(KEYS.HUD_PREFS);
    if (!raw) return { ...DEFAULT_HUD_PREFS, visibleTopTools: { ...DEFAULT_HUD_PREFS.visibleTopTools } };
    const parsed = JSON.parse(raw) as Partial<HudPreferences>;
    return {
      ...DEFAULT_HUD_PREFS,
      ...parsed,
      visibleTopTools: {
        ...DEFAULT_HUD_PREFS.visibleTopTools,
        ...(parsed.visibleTopTools ?? {}),
      },
    };
  } catch {
    return { ...DEFAULT_HUD_PREFS, visibleTopTools: { ...DEFAULT_HUD_PREFS.visibleTopTools } };
  }
}

export function saveHudPrefs(prefs: HudPreferences): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(KEYS.HUD_PREFS, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadQuickTools(): QuickToolsState {
  const store = safeStorage();
  if (!store) return { ...DEFAULT_QUICK_TOOLS };
  try {
    const raw = store.getItem(KEYS.QUICK_TOOLS);
    if (!raw) return { ...DEFAULT_QUICK_TOOLS };
    const parsed = JSON.parse(raw) as Partial<QuickToolsState>;
    return {
      recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds : DEFAULT_QUICK_TOOLS.recentIds,
      pinnedIds: Array.isArray(parsed.pinnedIds) ? parsed.pinnedIds : DEFAULT_QUICK_TOOLS.pinnedIds,
    };
  } catch {
    return { ...DEFAULT_QUICK_TOOLS };
  }
}

export function saveQuickTools(qt: QuickToolsState): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(KEYS.QUICK_TOOLS, JSON.stringify(qt));
  } catch {
    // ignore
  }
}

export function loadCustomBrushes(): BrushPreset[] {
  const store = safeStorage();
  if (!store) return [];
  try {
    const raw = store.getItem(KEYS.CUSTOM_BRUSHES);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => deserializeBrushPreset(JSON.stringify(item)))
      .filter((x): x is BrushPreset => x !== null);
  } catch {
    return [];
  }
}

export function saveCustomBrushes(presets: BrushPreset[]): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(KEYS.CUSTOM_BRUSHES, JSON.stringify(presets));
  } catch {
    // ignore
  }
}

export function hasResumableSession(): boolean {
  const store = safeStorage();
  if (!store) return false;
  return Boolean(store.getItem(KEYS.SESSION));
}

export function saveSessionDocument(doc: DrawingDocument): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(KEYS.SESSION, JSON.stringify(doc.serialize()));
  } catch {
    // Storage quota guard
  }
}

export function loadSessionDocument(): DrawingDocument | null {
  const store = safeStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(KEYS.SESSION);
    if (!raw) return null;
    return DrawingDocument.deserialize(JSON.parse(raw) as SerializedDocument);
  } catch {
    return null;
  }
}

export function loadSavedProjects(): SavedProjectMeta[] {
  const store = safeStorage();
  if (!store) return [];
  try {
    const raw = store.getItem(KEYS.PROJECTS);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? (list as SavedProjectMeta[]) : [];
  } catch {
    return [];
  }
}

export function saveProjectToLibrary(
  doc: DrawingDocument,
  thumbnailDataUrl: string,
  existingId?: string,
): SavedProjectMeta {
  const projects = loadSavedProjects();
  const id = existingId ?? `proj_${Date.now().toString(36)}`;
  const entry: SavedProjectMeta = {
    id,
    title: doc.title || 'Untitled Artwork',
    updatedAt: Date.now(),
    strokeCount: doc.totalStrokeCount(),
    layerCount: doc.layers.length,
    levelCount: doc.levelTree.levelCount(),
    thumbnailDataUrl,
    document: doc.serialize(),
  };
  const idx = projects.findIndex((p) => p.id === id);
  if (idx >= 0) {
    projects[idx] = entry;
  } else {
    projects.unshift(entry);
  }
  const store = safeStorage();
  if (store) {
    try {
      store.setItem(KEYS.PROJECTS, JSON.stringify(projects.slice(0, 32)));
    } catch {
      // ignore quota error
    }
  }
  return entry;
}

export function deleteProjectFromLibrary(id: string): SavedProjectMeta[] {
  const projects = loadSavedProjects().filter((p) => p.id !== id);
  const store = safeStorage();
  if (store) {
    try {
      store.setItem(KEYS.PROJECTS, JSON.stringify(projects));
    } catch {
      // ignore
    }
  }
  return projects;
}
