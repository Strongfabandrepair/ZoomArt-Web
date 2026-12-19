import { BrushSpec, createBrushSpec } from './brushes';
import { Camera } from './camera';
import { StrokePoint } from './predictiveStroke';
import { LevelTree, SerializedZoomLevel, ZOOM_LEVELS } from './zoomLevel';

export enum LayerBlend {
  NORMAL = 'NORMAL',
  MULTIPLY = 'MULTIPLY',
  SCREEN = 'SCREEN',
  OVERLAY = 'OVERLAY',
  DARKEN = 'DARKEN',
  LIGHTEN = 'LIGHTEN',
  COLOR_DODGE = 'COLOR_DODGE',
  COLOR_BURN = 'COLOR_BURN',
  SOFT_LIGHT = 'SOFT_LIGHT',
  HARD_LIGHT = 'HARD_LIGHT',
  ADD_GLOW = 'ADD_GLOW',
}

export const LAYER_BLEND_META: Record<
  LayerBlend,
  { displayName: string; compositeOp: GlobalCompositeOperation }
> = {
  [LayerBlend.NORMAL]: { displayName: 'Normal', compositeOp: 'source-over' },
  [LayerBlend.MULTIPLY]: { displayName: 'Multiply', compositeOp: 'multiply' },
  [LayerBlend.SCREEN]: { displayName: 'Screen', compositeOp: 'screen' },
  [LayerBlend.OVERLAY]: { displayName: 'Overlay', compositeOp: 'overlay' },
  [LayerBlend.DARKEN]: { displayName: 'Darken', compositeOp: 'darken' },
  [LayerBlend.LIGHTEN]: { displayName: 'Lighten', compositeOp: 'lighten' },
  [LayerBlend.COLOR_DODGE]: { displayName: 'Color Dodge', compositeOp: 'color-dodge' },
  [LayerBlend.COLOR_BURN]: { displayName: 'Color Burn', compositeOp: 'color-burn' },
  [LayerBlend.SOFT_LIGHT]: { displayName: 'Soft Light', compositeOp: 'soft-light' },
  [LayerBlend.HARD_LIGHT]: { displayName: 'Hard Light', compositeOp: 'hard-light' },
  [LayerBlend.ADD_GLOW]: { displayName: 'Add / Glow', compositeOp: 'lighter' },
};

export interface StrokeData {
  id: string;
  levelId: number;
  brush: BrushSpec;
  points: StrokePoint[];
}

export enum ShapeKind {
  LINE = 'LINE',
  RECT = 'RECT',
  ELLIPSE = 'ELLIPSE',
  ARROW = 'ARROW',
}

export interface ShapeData {
  id: string;
  levelId: number;
  kind: ShapeKind;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: string;
  strokeWidth: number;
  opacity: number;
  filled: boolean;
}

export interface PlacedImage {
  id: string;
  levelId: number;
  dataUrl: string;
  x: number;
  y: number;
  w: number;
  h: number;
  alpha: number;
  locked: boolean;
  rotation: number;
  flipH: boolean;
}

export interface Bookmark {
  id: string;
  label: string;
  levelId: number;
  worldX: number;
  worldY: number;
  scale: number;
}

export interface LayerData {
  id: string;
  name: string;
  isVisible: boolean;
  opacity: number;
  locked: boolean;
  blend: LayerBlend;
  alphaLock: boolean;
  clippingMask: boolean;
  strokes: StrokeData[];
  shapes: ShapeData[];
  images: PlacedImage[];
}

export interface SerializedDocument {
  version: number;
  title: string;
  activeLayerIndex: number;
  levels: SerializedZoomLevel[];
  layers: LayerData[];
  bookmarks: Bookmark[];
}

interface Command {
  redo(): void;
  undo(): void;
}

let uidCounter = 1;
export function nextUid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${uidCounter++}`;
}

export function createLayer(partial: Partial<LayerData> = {}): LayerData {
  return {
    id: partial.id ?? nextUid('layer'),
    name: partial.name ?? 'Layer',
    isVisible: partial.isVisible ?? true,
    opacity: partial.opacity ?? 1,
    locked: partial.locked ?? false,
    blend: partial.blend ?? LayerBlend.NORMAL,
    alphaLock: partial.alphaLock ?? false,
    clippingMask: partial.clippingMask ?? false,
    strokes: partial.strokes ?? [],
    shapes: partial.shapes ?? [],
    images: partial.images ?? [],
  };
}

export function cloneLayer(layer: LayerData): LayerData {
  return {
    ...layer,
    id: nextUid('layer'),
    strokes: layer.strokes.map((s) => ({
      ...s,
      id: nextUid('stroke'),
      brush: {
        ...s.brush,
        sizeCurve: { ...s.brush.sizeCurve },
        opacityCurve: { ...s.brush.opacityCurve },
      },
      points: s.points.map((p) => ({ ...p })),
    })),
    shapes: layer.shapes.map((sh) => ({ ...sh, id: nextUid('shape') })),
    images: layer.images.map((im) => ({ ...im, id: nextUid('img') })),
  };
}

export class DrawingDocument {
  public title: string;
  public layers: LayerData[];
  public activeLayerIndex: number;
  public bookmarks: Bookmark[];
  public levelTree: LevelTree;
  public contentRevision = 0;

  private undoStack: Command[] = [];
  private redoStack: Command[] = [];
  private listeners = new Set<() => void>();

  constructor(title = 'Untitled Artwork') {
    this.title = title;
    this.levelTree = new LevelTree();
    this.layers = [
      createLayer({ name: 'Background' }),
      createLayer({ name: 'Layer 1' }),
    ];
    this.activeLayerIndex = 1;
    this.bookmarks = [];
  }

  get activeLayer(): LayerData {
    return this.layers[Math.max(0, Math.min(this.layers.length - 1, this.activeLayerIndex))];
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    this.contentRevision++;
    for (const fn of this.listeners) fn();
  }

  private execute(cmd: Command): void {
    cmd.redo();
    this.undoStack.push(cmd);
    if (this.undoStack.length > 150) this.undoStack.shift();
    this.redoStack.length = 0;
    this.notify();
  }

  commitStrokeGroup(strokes: StrokeData[]): boolean {
    const layer = this.activeLayer;
    if (layer.locked || strokes.length === 0 || strokes.some((s) => s.points.length < 2)) {
      return false;
    }
    this.execute({
      redo: () => {
        for (const s of strokes) layer.strokes.push(s);
      },
      undo: () => {
        for (let i = strokes.length - 1; i >= 0; i--) {
          const idx = layer.strokes.lastIndexOf(strokes[i]);
          if (idx >= 0) layer.strokes.splice(idx, 1);
        }
      },
    });
    return true;
  }

  commitStroke(stroke: StrokeData): boolean {
    return this.commitStrokeGroup([stroke]);
  }

  commitShape(shape: ShapeData): boolean {
    const layer = this.activeLayer;
    if (layer.locked) return false;
    if (Math.hypot(shape.x1 - shape.x0, shape.y1 - shape.y0) < 1e-3) return false;
    this.execute({
      redo: () => layer.shapes.push(shape),
      undo: () => {
        const idx = layer.shapes.lastIndexOf(shape);
        if (idx >= 0) layer.shapes.splice(idx, 1);
      },
    });
    return true;
  }

  importImageOnNewLayer(dataUrl: string, aspect: number, camera: Camera, viewW: number, viewH: number): PlacedImage {
    const [minX, minY, maxX, maxY] = camera.visibleLocalRect(viewW, viewH);
    const w = (maxX - minX) * 0.56;
    const h = w / Math.max(0.1, aspect);
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const img: PlacedImage = {
      id: nextUid('img'),
      levelId: camera.level.id,
      dataUrl,
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
      alpha: 1,
      locked: false,
      rotation: 0,
      flipH: false,
    };
    const layer = createLayer({ name: `Image ${this.layers.length + 1}`, images: [img] });
    const insertIdx = this.activeLayerIndex + 1;
    const prevActive = this.activeLayerIndex;
    this.execute({
      redo: () => {
        this.layers.splice(insertIdx, 0, layer);
        this.activeLayerIndex = insertIdx;
      },
      undo: () => {
        this.layers.splice(insertIdx, 1);
        this.activeLayerIndex = prevActive;
      },
    });
    return img;
  }

  beginTracingMode(imageId: string): boolean {
    const layerIdx = this.layers.findIndex((l) => l.images.some((im) => im.id === imageId));
    if (layerIdx < 0) return false;
    const owner = this.layers[layerIdx];
    const image = owner.images.find((im) => im.id === imageId);
    if (!image) return false;
    const beforeAlpha = image.alpha;
    const beforeLocked = image.locked;
    const traceLayer = createLayer({ name: `${owner.name} trace` });
    const insertIdx = layerIdx + 1;
    const prevActive = this.activeLayerIndex;
    this.execute({
      redo: () => {
        image.alpha = 0.4;
        image.locked = true;
        this.layers.splice(insertIdx, 0, traceLayer);
        this.activeLayerIndex = insertIdx;
      },
      undo: () => {
        this.layers.splice(insertIdx, 1);
        this.activeLayerIndex = prevActive;
        image.alpha = beforeAlpha;
        image.locked = beforeLocked;
      },
    });
    return true;
  }

  removeSelectedItems(strokeIds: Set<string>, shapeIds: Set<string>): boolean {
    const layer = this.activeLayer;
    if (layer.locked) return false;
    const removedStrokes = layer.strokes.filter((s) => strokeIds.has(s.id));
    const removedShapes = layer.shapes.filter((sh) => shapeIds.has(sh.id));
    if (removedStrokes.length === 0 && removedShapes.length === 0) return false;
    this.execute({
      redo: () => {
        layer.strokes = layer.strokes.filter((s) => !strokeIds.has(s.id));
        layer.shapes = layer.shapes.filter((sh) => !shapeIds.has(sh.id));
      },
      undo: () => {
        layer.strokes.push(...removedStrokes);
        layer.shapes.push(...removedShapes);
      },
    });
    return true;
  }

  translateSelectedItems(strokeIds: Set<string>, shapeIds: Set<string>, dx: number, dy: number): boolean {
    const layer = this.activeLayer;
    if (layer.locked || (dx === 0 && dy === 0)) return false;
    const targetStrokes = layer.strokes.filter((s) => strokeIds.has(s.id));
    const targetShapes = layer.shapes.filter((sh) => shapeIds.has(sh.id));
    if (targetStrokes.length === 0 && targetShapes.length === 0) return false;
    const apply = (mx: number, my: number) => {
      for (const s of targetStrokes) {
        for (const p of s.points) {
          p.x += mx;
          p.y += my;
        }
      }
      for (const sh of targetShapes) {
        sh.x0 += mx;
        sh.y0 += my;
        sh.x1 += mx;
        sh.y1 += my;
      }
    };
    this.execute({
      redo: () => apply(dx, dy),
      undo: () => apply(-dx, -dy),
    });
    return true;
  }

  addLayerAboveActive(): LayerData {
    const layer = createLayer({ name: `Layer ${this.layers.length + 1}` });
    const idx = this.activeLayerIndex + 1;
    const prev = this.activeLayerIndex;
    this.execute({
      redo: () => {
        this.layers.splice(idx, 0, layer);
        this.activeLayerIndex = idx;
      },
      undo: () => {
        this.layers.splice(idx, 1);
        this.activeLayerIndex = prev;
      },
    });
    return layer;
  }

  removeLayer(index: number): void {
    if (this.layers.length <= 1 || index < 0 || index >= this.layers.length) return;
    const layer = this.layers[index];
    const prev = this.activeLayerIndex;
    this.execute({
      redo: () => {
        this.layers.splice(index, 1);
        if (index < this.activeLayerIndex) this.activeLayerIndex--;
        this.activeLayerIndex = Math.max(0, Math.min(this.layers.length - 1, this.activeLayerIndex));
      },
      undo: () => {
        this.layers.splice(index, 0, layer);
        this.activeLayerIndex = prev;
      },
    });
  }

  duplicateLayer(index: number): LayerData | null {
    if (index < 0 || index >= this.layers.length) return null;
    const source = this.layers[index];
    const copy = cloneLayer(source);
    copy.name = `${source.name} copy`;
    const insertIdx = index + 1;
    const prev = this.activeLayerIndex;
    this.execute({
      redo: () => {
        this.layers.splice(insertIdx, 0, copy);
        this.activeLayerIndex = insertIdx;
      },
      undo: () => {
        this.layers.splice(insertIdx, 1);
        this.activeLayerIndex = prev;
      },
    });
    return copy;
  }

  moveLayer(from: number, to: number): void {
    if (from < 0 || from >= this.layers.length || to < 0 || to >= this.layers.length || from === to) {
      return;
    }
    const active = this.activeLayer;
    const move = (f: number, t: number) => {
      const [item] = this.layers.splice(f, 1);
      this.layers.splice(t, 0, item);
      this.activeLayerIndex = Math.max(0, this.layers.indexOf(active));
    };
    this.execute({
      redo: () => move(from, to),
      undo: () => move(to, from),
    });
  }

  setActiveLayer(index: number): void {
    if (index >= 0 && index < this.layers.length && index !== this.activeLayerIndex) {
      this.activeLayerIndex = index;
      this.notify();
    }
  }

  renameLayer(index: number, name: string): void {
    const trimmed = name.trim();
    if (index < 0 || index >= this.layers.length || !trimmed) return;
    const layer = this.layers[index];
    const prev = layer.name;
    if (prev === trimmed) return;
    this.execute({
      redo: () => {
        layer.name = trimmed;
      },
      undo: () => {
        layer.name = prev;
      },
    });
  }

  setLayerVisible(index: number, visible: boolean): void {
    if (index < 0 || index >= this.layers.length) return;
    const layer = this.layers[index];
    if (layer.isVisible === visible) return;
    layer.isVisible = visible;
    this.notify();
  }

  setLayerOpacity(index: number, opacity: number, before?: number): void {
    if (index < 0 || index >= this.layers.length) return;
    const layer = this.layers[index];
    const prior = Math.max(0, Math.min(1, before ?? layer.opacity));
    const after = Math.max(0, Math.min(1, opacity));
    if (layer.opacity === after && prior === after) return;
    this.execute({
      redo: () => {
        layer.opacity = after;
      },
      undo: () => {
        layer.opacity = prior;
      },
    });
  }

  setLayerLocked(index: number, locked: boolean): void {
    if (index < 0 || index >= this.layers.length) return;
    const layer = this.layers[index];
    if (layer.locked === locked) return;
    const prev = layer.locked;
    this.execute({
      redo: () => {
        layer.locked = locked;
      },
      undo: () => {
        layer.locked = prev;
      },
    });
  }

  setLayerBlend(index: number, blend: LayerBlend): void {
    if (index < 0 || index >= this.layers.length) return;
    const layer = this.layers[index];
    if (layer.blend === blend) return;
    const prev = layer.blend;
    this.execute({
      redo: () => {
        layer.blend = blend;
      },
      undo: () => {
        layer.blend = prev;
      },
    });
  }

  setLayerAlphaLock(index: number, alphaLock: boolean): void {
    if (index < 0 || index >= this.layers.length) return;
    const layer = this.layers[index];
    if (layer.alphaLock === alphaLock) return;
    const prev = layer.alphaLock;
    this.execute({
      redo: () => {
        layer.alphaLock = alphaLock;
      },
      undo: () => {
        layer.alphaLock = prev;
      },
    });
  }

  setLayerClippingMask(index: number, clippingMask: boolean): void {
    if (index < 0 || index >= this.layers.length) return;
    const layer = this.layers[index];
    if (layer.clippingMask === clippingMask) return;
    const prev = layer.clippingMask;
    this.execute({
      redo: () => {
        layer.clippingMask = clippingMask;
      },
      undo: () => {
        layer.clippingMask = prev;
      },
    });
  }

  clearActiveLayer(): boolean {
    const layer = this.activeLayer;
    if (layer.locked) return false;
    if (layer.strokes.length === 0 && layer.shapes.length === 0 && layer.images.length === 0) {
      return false;
    }
    const strokes = [...layer.strokes];
    const shapes = [...layer.shapes];
    const images = [...layer.images];
    this.execute({
      redo: () => {
        layer.strokes.length = 0;
        layer.shapes.length = 0;
        layer.images.length = 0;
      },
      undo: () => {
        layer.strokes.push(...strokes);
        layer.shapes.push(...shapes);
        layer.images.push(...images);
      },
    });
    return true;
  }

  addBookmark(label: string, camera: Camera, viewW: number, viewH: number): Bookmark {
    const bm: Bookmark = {
      id: nextUid('pin'),
      label: label.trim() || `Pin ${this.bookmarks.length + 1}`,
      levelId: camera.level.id,
      worldX: camera.screenToLocalX(viewW * 0.5),
      worldY: camera.screenToLocalY(viewH * 0.5),
      scale: camera.scale,
    };
    this.bookmarks.push(bm);
    this.notify();
    return bm;
  }

  removeBookmark(id: string): void {
    const idx = this.bookmarks.findIndex((b) => b.id === id);
    if (idx >= 0) {
      this.bookmarks.splice(idx, 1);
      this.notify();
    }
  }

  undo(): boolean {
    const cmd = this.undoStack.pop();
    if (!cmd) return false;
    cmd.undo();
    this.redoStack.push(cmd);
    this.notify();
    return true;
  }

  redo(): boolean {
    const cmd = this.redoStack.pop();
    if (!cmd) return false;
    cmd.redo();
    this.undoStack.push(cmd);
    this.notify();
    return true;
  }

  totalStrokeCount(): number {
    return this.layers.reduce((acc, l) => acc + l.strokes.length + l.shapes.length, 0);
  }

  serialize(): SerializedDocument {
    return {
      version: 3,
      title: this.title,
      activeLayerIndex: this.activeLayerIndex,
      levels: this.levelTree.serialize(),
      layers: this.layers,
      bookmarks: this.bookmarks,
    };
  }

  static deserialize(data: SerializedDocument): DrawingDocument {
    const doc = new DrawingDocument(data.title || 'Untitled Artwork');
    doc.levelTree = LevelTree.deserialize(data.levels || []);
    doc.layers =
      Array.isArray(data.layers) && data.layers.length > 0
        ? data.layers.map((l) => createLayer(l))
        : [createLayer({ name: 'Background' }), createLayer({ name: 'Layer 1' })];
    doc.activeLayerIndex = Math.max(
      0,
      Math.min(doc.layers.length - 1, data.activeLayerIndex ?? doc.layers.length - 1),
    );
    doc.bookmarks = Array.isArray(data.bookmarks) ? [...data.bookmarks] : [];
    return doc;
  }
}

function circlePoints(cx: number, cy: number, r: number, segments = 64): StrokePoint[] {
  const pts: StrokePoint[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (2 * Math.PI * i) / segments;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, pressure: 0.72 });
  }
  return pts;
}

/**
 * Deterministic multi-level Infinite-Zoom demo inspired by ZoomArt's orbital solar
 * reference scene: a glowing sun orb at level 0, orbiting planets, and nested micro-worlds
 * tucked inside a planetary ring at level 1 and level 2 (10,000x deeper).
 */
export function createInfiniteZoomDemoDocument(): DrawingDocument {
  const doc = new DrawingDocument('Orbital Cosmos (Demo)');
  const bg = doc.layers[0];
  bg.name = 'Solar Wash';
  const ink = doc.layers[1];
  ink.name = 'Orbital Ink';
  const micro = createLayer({ name: 'Nested Worlds', blend: LayerBlend.NORMAL });
  doc.layers.push(micro);
  doc.activeLayerIndex = 1;

  // Deterministic pseudo-random helper
  let seed = 20261214;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Level 0: warm painterly sun core made of layered glaze strokes
  const sunColors = ['#F56918', '#FF4D00', '#F09446', '#D94312', '#F3CF7A'];
  for (let i = 0; i < 48; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 165;
    const x0 = Math.cos(ang) * rad;
    const y0 = Math.sin(ang) * rad;
    const len = 18 + rand() * 34;
    const a2 = ang + (rand() - 0.5) * 1.4;
    bg.strokes.push({
      id: nextUid('demo_sun'),
      levelId: ZOOM_LEVELS.ROOT_ID,
      brush: createBrushSpec({
        baseWidthWorld: 36 + rand() * 32,
        color: sunColors[i % sunColors.length],
        opacity: 0.34,
        hardness: 0.25,
        glazeMode: true,
      }),
      points: [
        { x: x0, y: y0, pressure: 0.7 },
        { x: x0 + Math.cos(a2) * len, y: y0 + Math.sin(a2) * len, pressure: 0.75 },
      ],
    });
  }

  // Level 0: crisp concentric orbits & moons
  const orbitSpec = createBrushSpec({
    baseWidthWorld: 3.2,
    color: '#16181D',
    opacity: 0.92,
    hardness: 0.96,
  });
  for (const r of [190, 265, 340, 425]) {
    ink.strokes.push({
      id: nextUid('demo_orbit'),
      levelId: ZOOM_LEVELS.ROOT_ID,
      brush: orbitSpec,
      points: circlePoints(0, 0, r, 72),
    });
  }
  // North moon & south planet
  ink.strokes.push({
    id: nextUid('demo_moon_n'),
    levelId: ZOOM_LEVELS.ROOT_ID,
    brush: orbitSpec,
    points: circlePoints(0, -340, 62, 48),
  });
  ink.strokes.push({
    id: nextUid('demo_planet_s'),
    levelId: ZOOM_LEVELS.ROOT_ID,
    brush: orbitSpec,
    points: circlePoints(-65, 375, 118, 56),
  });
  // Small glowing emerald-teal seed planet at (185, 185) containing Level 1!
  ink.strokes.push({
    id: nextUid('demo_seed_ring'),
    levelId: ZOOM_LEVELS.ROOT_ID,
    brush: createBrushSpec({ baseWidthWorld: 2.5, color: '#1CA7B8', opacity: 0.95 }),
    points: circlePoints(185, 185, 11, 32),
  });

  // Level 1 (100x deeper inside the teal seed planet at 185, 185)
  const lvl1 = doc.levelTree.childAt(doc.levelTree.root, 185, 185);
  micro.strokes.push({
    id: nextUid('demo_l1_ring'),
    levelId: lvl1.id,
    brush: createBrushSpec({ baseWidthWorld: 8, color: '#16424A', opacity: 0.85 }),
    points: circlePoints(0, 0, 260, 64),
  });
  // 8-petal golden mandala at level 1
  for (let p = 0; p < 8; p++) {
    const a = (Math.PI * 2 * p) / 8;
    const px = Math.cos(a) * 120;
    const py = Math.sin(a) * 120;
    micro.strokes.push({
      id: nextUid('demo_l1_petal'),
      levelId: lvl1.id,
      brush: createBrushSpec({ baseWidthWorld: 6, color: '#D9A441', opacity: 0.9 }),
      points: circlePoints(px, py, 75, 40),
    });
  }
  micro.strokes.push({
    id: nextUid('demo_l1_core'),
    levelId: lvl1.id,
    brush: createBrushSpec({ baseWidthWorld: 4, color: '#C8652B', opacity: 0.95 }),
    points: circlePoints(0, 0, 18, 32),
  });

  // Level 2 (10,000x deeper inside the mandala core at 0, 0)
  const lvl2 = doc.levelTree.childAt(lvl1, 0, 0);
  // Infinity ribbon sketched at 10,000x magnification!
  const infPts: StrokePoint[] = [];
  for (let i = 0; i <= 80; i++) {
    const t = (Math.PI * 2 * i) / 80;
    const denom = 1 + Math.sin(t) * Math.sin(t);
    const x = (240 * Math.cos(t)) / denom;
    const y = (240 * Math.sin(t) * Math.cos(t)) / denom;
    infPts.push({ x, y, pressure: 0.8 });
  }
  micro.strokes.push({
    id: nextUid('demo_l2_inf'),
    levelId: lvl2.id,
    brush: createBrushSpec({ baseWidthWorld: 14, color: '#1CA7B8', opacity: 0.92 }),
    points: infPts,
  });
  micro.strokes.push({
    id: nextUid('demo_l2_slash'),
    levelId: lvl2.id,
    brush: createBrushSpec({ baseWidthWorld: 16, color: '#D9A441', opacity: 0.96 }),
    points: [
      { x: -165, y: 155, pressure: 0.6 },
      { x: 165, y: -155, pressure: 0.95 },
    ],
  });

  // Bookmarks across all 3 zoom levels!
  doc.bookmarks.push(
    { id: nextUid('pin'), label: 'Solar Overview (1×)', levelId: ZOOM_LEVELS.ROOT_ID, worldX: 0, worldY: 0, scale: 0.9 },
    { id: nextUid('pin'), label: 'Golden Mandala (100×)', levelId: lvl1.id, worldX: 0, worldY: 0, scale: 1.2 },
    { id: nextUid('pin'), label: 'Infinity Emblem (10,000×)', levelId: lvl2.id, worldX: 0, worldY: 0, scale: 1.1 },
  );

  return doc;
}
