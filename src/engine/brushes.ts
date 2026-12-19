export enum BrushCategory {
  PENCILS = 'PENCILS',
  MARKERS = 'MARKERS',
  AIRBRUSH_PAINT = 'AIRBRUSH_PAINT',
  SMUDGE_ERASE = 'SMUDGE_ERASE',
  CUSTOM = 'CUSTOM',
}

export const BRUSH_CATEGORY_META: Record<
  BrushCategory,
  { displayName: string; shortLabel: string }
> = {
  [BrushCategory.PENCILS]: { displayName: 'Primary / Pencils', shortLabel: 'Pencil' },
  [BrushCategory.MARKERS]: { displayName: 'Markers', shortLabel: 'Copic' },
  [BrushCategory.AIRBRUSH_PAINT]: { displayName: 'Airbrushes & Paint', shortLabel: 'Paint' },
  [BrushCategory.SMUDGE_ERASE]: { displayName: 'Smudge, Blur & Erasers', shortLabel: 'Smudge' },
  [BrushCategory.CUSTOM]: { displayName: 'Custom Brushes', shortLabel: 'Custom' },
};

export enum PresetToolMode {
  DRAW = 'DRAW',
  SMUDGE = 'SMUDGE',
  BLUR = 'BLUR',
  SHARPEN = 'SHARPEN',
  ERASE = 'ERASE',
}

export enum GrainTexture {
  NONE = 'NONE',
  CANVAS = 'CANVAS',
  COLD_PRESS_WATERCOLOR = 'COLD_PRESS_WATERCOLOR',
  ROUGH_TOOTH = 'ROUGH_TOOTH',
  MARKER_BLEED = 'MARKER_BLEED',
  HALFTONE = 'HALFTONE',
}

export const GRAIN_TEXTURE_LABELS: Record<GrainTexture, string> = {
  [GrainTexture.NONE]: 'None',
  [GrainTexture.CANVAS]: 'Canvas',
  [GrainTexture.COLD_PRESS_WATERCOLOR]: 'Cold Press Watercolor',
  [GrainTexture.ROUGH_TOOTH]: 'Rough Tooth',
  [GrainTexture.MARKER_BLEED]: 'Marker Bleed',
  [GrainTexture.HALFTONE]: 'Halftone',
};

export enum StampShape {
  ROUND = 'ROUND',
  CHISEL = 'CHISEL',
  STAR = 'STAR',
  LEAF = 'LEAF',
}

export interface DynamicsCurve {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export const DYNAMICS_CURVES = {
  LINEAR: { x1: 0.25, y1: 0.25, x2: 0.75, y2: 0.75 } as DynamicsCurve,
  SOFT_TOUCH: { x1: 0.15, y1: 0.55, x2: 0.45, y2: 0.9 } as DynamicsCurve,
  FIRM_PRESS: { x1: 0.55, y1: 0.1, x2: 0.85, y2: 0.45 } as DynamicsCurve,
  S_CURVE: { x1: 0.42, y1: 0.05, x2: 0.58, y2: 0.95 } as DynamicsCurve,
};

export function evaluateDynamicsCurve(curve: DynamicsCurve, t: number): number {
  const xTarget = Math.max(0, Math.min(1, t));
  if (xTarget <= 0) return 0;
  if (xTarget >= 1) return 1;
  if (Math.abs(curve.x1 - curve.y1) < 0.01 && Math.abs(curve.x2 - curve.y2) < 0.01) {
    return xTarget;
  }
  const cx1 = Math.max(0, Math.min(1, curve.x1));
  const cx2 = Math.max(0, Math.min(1, curve.x2));
  let lo = 0;
  let hi = 1;
  let u = xTarget;
  for (let i = 0; i < 14; i++) {
    const inv = 1 - u;
    const bx = 3 * inv * inv * u * cx1 + 3 * inv * u * u * cx2 + u * u * u;
    if (bx < xTarget) lo = u;
    else hi = u;
    u = 0.5 * (lo + hi);
  }
  const inv = 1 - u;
  const by =
    3 * inv * inv * u * Math.max(0, Math.min(1, curve.y1)) +
    3 * inv * u * u * Math.max(0, Math.min(1, curve.y2)) +
    u * u * u;
  return Math.max(0, Math.min(1, by));
}

export interface BrushSpec {
  baseWidthWorld: number;
  pressureResponse: number;
  minWidthRatio: number;
  color: string; // #RRGGBB hex
  opacity: number;
  flow: number;
  hardness: number;
  roundness: number;
  angleDeg: number;
  dashOn: number;
  dashOff: number;
  scatterWorld: number;
  spacingWorld: number;
  rotationJitterDeg: number;
  followDirection: boolean;
  streamline: number;
  pressureOpacity: boolean;
  minOpacity: number;
  stampShape: StampShape;
  erase: boolean;
  grainTexture: GrainTexture;
  grainScale: number;
  grainDepth: number;
  grainContrast: number;
  grainWorldSpace: boolean;
  taperStart: number;
  taperEnd: number;
  tipSharpness: number;
  wetMix: number;
  paintLoad: number;
  dilution: number;
  hueJitter: number;
  saturationJitter: number;
  brightnessJitter: number;
  glazeMode: boolean;
  sizeCurve: DynamicsCurve;
  opacityCurve: DynamicsCurve;
  tiltToSize: number;
  tiltToOpacity: number;
  velocityToSize: number;
  velocityToScatter: number;
}

export function createBrushSpec(partial: Partial<BrushSpec> = {}): BrushSpec {
  return {
    baseWidthWorld: 6,
    pressureResponse: 1.5,
    minWidthRatio: 0.25,
    color: '#16181D',
    opacity: 1,
    flow: 1,
    hardness: 1,
    roundness: 1,
    angleDeg: 0,
    dashOn: 0,
    dashOff: 0,
    scatterWorld: 0,
    spacingWorld: 0,
    rotationJitterDeg: 0,
    followDirection: false,
    streamline: 0,
    pressureOpacity: false,
    minOpacity: 0.15,
    stampShape: StampShape.ROUND,
    erase: false,
    grainTexture: GrainTexture.NONE,
    grainScale: 1,
    grainDepth: 0,
    grainContrast: 1,
    grainWorldSpace: true,
    taperStart: 0,
    taperEnd: 0,
    tipSharpness: 0.5,
    wetMix: 0,
    paintLoad: 1,
    dilution: 0,
    hueJitter: 0,
    saturationJitter: 0,
    brightnessJitter: 0,
    glazeMode: false,
    sizeCurve: { ...DYNAMICS_CURVES.LINEAR },
    opacityCurve: { ...DYNAMICS_CURVES.LINEAR },
    tiltToSize: 0,
    tiltToOpacity: 0,
    velocityToSize: 0,
    velocityToScatter: 0,
    ...partial,
  };
}

export interface BrushPreset {
  id: string;
  name: string;
  category: BrushCategory;
  toolMode: PresetToolMode;
  spec: BrushSpec;
  description: string;
  builtIn: boolean;
}

export const DEFAULT_PRESET_ID = 'hb_pencil';

export const BUILT_IN_PRESETS: BrushPreset[] = [
  // ==================== PRIMARY / PENCILS ====================
  {
    id: 'technical_pencil',
    name: 'Technical Pencil',
    category: BrushCategory.PENCILS,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 2.2,
      pressureResponse: 0.8,
      minWidthRatio: 0.72,
      opacity: 0.88,
      pressureOpacity: true,
      minOpacity: 0.25,
      hardness: 0.95,
      spacingWorld: 0.6,
      grainTexture: GrainTexture.ROUGH_TOOTH,
      grainDepth: 0.35,
      grainScale: 1.2,
    }),
    description: 'Crisp mechanical drafting lead with subtle paper tooth.',
    builtIn: true,
  },
  {
    id: 'hb_pencil',
    name: 'HB Pencil',
    category: BrushCategory.PENCILS,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 4.5,
      pressureResponse: 1.1,
      minWidthRatio: 0.55,
      opacity: 0.78,
      pressureOpacity: true,
      minOpacity: 0.16,
      hardness: 0.82,
      spacingWorld: 0.55,
      scatterWorld: 0,
      grainTexture: GrainTexture.ROUGH_TOOTH,
      grainDepth: 0.52,
      grainScale: 1.0,
      tiltToSize: 0.55,
      tiltToOpacity: 0.25,
    }),
    description: 'Balanced everyday graphite sketch pencil with tilt shading.',
    builtIn: true,
  },
  {
    id: '2b_pencil',
    name: '2B Pencil',
    category: BrushCategory.PENCILS,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 7.5,
      pressureResponse: 1.3,
      minWidthRatio: 0.45,
      opacity: 0.85,
      pressureOpacity: true,
      minOpacity: 0.15,
      hardness: 0.72,
      spacingWorld: 1.4,
      scatterWorld: 0.9,
      grainTexture: GrainTexture.ROUGH_TOOTH,
      grainDepth: 0.65,
      grainScale: 0.9,
      tiltToSize: 0.7,
    }),
    description: 'Soft dark graphite for expressive value sketching.',
    builtIn: true,
  },
  {
    id: 'charcoal',
    name: 'Charcoal',
    category: BrushCategory.PENCILS,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 18,
      pressureResponse: 1.2,
      minWidthRatio: 0.4,
      opacity: 0.82,
      pressureOpacity: true,
      minOpacity: 0.12,
      hardness: 0.62,
      roundness: 0.68,
      spacingWorld: 3.2,
      scatterWorld: 3.2,
      rotationJitterDeg: 45,
      grainTexture: GrainTexture.ROUGH_TOOTH,
      grainDepth: 0.82,
      grainContrast: 1.5,
      tiltToSize: 0.8,
    }),
    description: 'Textured vine charcoal with heavy paper grain pickup.',
    builtIn: true,
  },
  {
    id: 'pastel',
    name: 'Pastel',
    category: BrushCategory.PENCILS,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 22,
      pressureResponse: 1.0,
      minWidthRatio: 0.55,
      opacity: 0.72,
      pressureOpacity: true,
      minOpacity: 0.18,
      hardness: 0.68,
      roundness: 0.75,
      spacingWorld: 4,
      scatterWorld: 2.8,
      rotationJitterDeg: 30,
      grainTexture: GrainTexture.CANVAS,
      grainDepth: 0.75,
      grainContrast: 1.35,
    }),
    description: 'Chalky dry pastel stick over woven canvas tooth.',
    builtIn: true,
  },
  {
    id: 'fountain_pen',
    name: 'Fountain Pen',
    category: BrushCategory.PENCILS,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 7,
      pressureResponse: 2.2,
      minWidthRatio: 0.14,
      opacity: 1,
      angleDeg: 32,
      streamline: 0.35,
      taperStart: 0.08,
      taperEnd: 0.14,
      tipSharpness: 0.85,
      sizeCurve: { ...DYNAMICS_CURVES.S_CURVE },
    }),
    description: 'Smooth calligraphic steel nib with responsive pressure swell.',
    builtIn: true,
  },
  {
    id: 'ballpoint_pen',
    name: 'Ballpoint Pen',
    category: BrushCategory.PENCILS,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 3.4,
      pressureResponse: 1.4,
      minWidthRatio: 0.52,
      opacity: 0.92,
      pressureOpacity: true,
      minOpacity: 0.35,
      hardness: 0.92,
      streamline: 0.15,
    }),
    description: 'Clean everyday ink rollerball with light-pressure shading.',
    builtIn: true,
  },
  {
    id: 'inking_pen',
    name: 'Inking Pen',
    category: BrushCategory.PENCILS,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 6.5,
      pressureResponse: 2.6,
      minWidthRatio: 0.06,
      opacity: 1,
      streamline: 0.45,
      taperStart: 0.12,
      taperEnd: 0.16,
      tipSharpness: 0.95,
      sizeCurve: { ...DYNAMICS_CURVES.SOFT_TOUCH },
    }),
    description: 'Tapered comic & manga G-pen for crisp lineart.',
    builtIn: true,
  },

  // ==================== MARKERS ====================
  {
    id: 'chisel_marker',
    name: 'Chisel Tip Marker',
    category: BrushCategory.MARKERS,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 26,
      pressureResponse: 0.4,
      minWidthRatio: 0.78,
      opacity: 0.62,
      angleDeg: 35,
      roundness: 0.28,
      hardness: 0.94,
      stampShape: StampShape.CHISEL,
      spacingWorld: 2.8,
      grainTexture: GrainTexture.MARKER_BLEED,
      grainDepth: 0.28,
      glazeMode: true,
    }),
    description: 'Angled broad chisel tip for architectural & product rendering.',
    builtIn: true,
  },
  {
    id: 'fine_marker',
    name: 'Fine Tip Marker',
    category: BrushCategory.MARKERS,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 8,
      pressureResponse: 0.5,
      minWidthRatio: 0.75,
      opacity: 0.74,
      hardness: 0.95,
      spacingWorld: 1.6,
      grainTexture: GrainTexture.MARKER_BLEED,
      grainDepth: 0.2,
      glazeMode: true,
    }),
    description: 'Precision bullet-nib marker with subtle alcohol feathering.',
    builtIn: true,
  },
  {
    id: 'brush_marker',
    name: 'Brush Marker',
    category: BrushCategory.MARKERS,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 18,
      pressureResponse: 1.9,
      minWidthRatio: 0.18,
      opacity: 0.68,
      hardness: 0.88,
      spacingWorld: 2.2,
      followDirection: true,
      streamline: 0.3,
      taperStart: 0.08,
      taperEnd: 0.14,
      grainTexture: GrainTexture.MARKER_BLEED,
      grainDepth: 0.25,
      glazeMode: true,
    }),
    description: 'Flexible felt brush nib with smooth glazing overlap.',
    builtIn: true,
  },
  {
    id: 'copic_blending_marker',
    name: 'Copic Blending Marker',
    category: BrushCategory.MARKERS,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 24,
      pressureResponse: 0.8,
      minWidthRatio: 0.55,
      opacity: 0.36,
      flow: 0.48,
      hardness: 0.86,
      roundness: 0.42,
      angleDeg: 28,
      stampShape: StampShape.CHISEL,
      spacingWorld: 1.2,
      grainTexture: GrainTexture.MARKER_BLEED,
      grainDepth: 0.32,
      wetMix: 0.25,
      glazeMode: true,
    }),
    description: 'Alcohol glaze marker with true alpha-accumulation layering.',
    builtIn: true,
  },

  // ==================== AIRBRUSHES & PAINT ====================
  {
    id: 'soft_airbrush',
    name: 'Soft Airbrush',
    category: BrushCategory.AIRBRUSH_PAINT,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 56,
      pressureResponse: 0.7,
      minWidthRatio: 0.55,
      opacity: 0.32,
      flow: 0.35,
      pressureOpacity: true,
      minOpacity: 0.06,
      hardness: 0.08,
      spacingWorld: 6,
    }),
    description: 'Ultra-smooth feathered airbrush for glows and gradients.',
    builtIn: true,
  },
  {
    id: 'hard_airbrush',
    name: 'Hard Airbrush',
    category: BrushCategory.AIRBRUSH_PAINT,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 34,
      pressureResponse: 1.0,
      minWidthRatio: 0.4,
      opacity: 0.55,
      flow: 0.6,
      pressureOpacity: true,
      minOpacity: 0.12,
      hardness: 0.62,
      spacingWorld: 4,
    }),
    description: 'Focused airbrush with defined core and soft halo.',
    builtIn: true,
  },
  {
    id: 'watercolor_wash',
    name: 'Watercolor Wash',
    category: BrushCategory.AIRBRUSH_PAINT,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 38,
      pressureResponse: 1.2,
      minWidthRatio: 0.35,
      opacity: 0.38,
      flow: 0.55,
      pressureOpacity: true,
      minOpacity: 0.14,
      hardness: 0.42,
      roundness: 0.78,
      spacingWorld: 5,
      scatterWorld: 2.4,
      rotationJitterDeg: 25,
      grainTexture: GrainTexture.COLD_PRESS_WATERCOLOR,
      grainDepth: 0.72,
      grainContrast: 1.3,
      wetMix: 0.45,
      dilution: 0.65,
      glazeMode: true,
    }),
    description: 'Translucent cold-press pigment wash with organic edge bleed.',
    builtIn: true,
  },
  {
    id: 'wet_oil_brush',
    name: 'Wet Oil Brush',
    category: BrushCategory.AIRBRUSH_PAINT,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 28,
      pressureResponse: 1.3,
      minWidthRatio: 0.35,
      opacity: 0.9,
      flow: 0.82,
      hardness: 0.76,
      roundness: 0.55,
      followDirection: true,
      spacingWorld: 1.8,
      grainTexture: GrainTexture.CANVAS,
      grainDepth: 0.58,
      wetMix: 0.62,
      paintLoad: 0.85,
      dilution: 0.25,
      hueJitter: 0.02,
      brightnessJitter: 0.05,
    }),
    description: 'Rich bristle oil brush with wet pigment pull and canvas tooth.',
    builtIn: true,
  },
  {
    id: 'acrylic_flat',
    name: 'Acrylic Flat',
    category: BrushCategory.AIRBRUSH_PAINT,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 26,
      pressureResponse: 1.1,
      minWidthRatio: 0.45,
      opacity: 0.94,
      flow: 0.9,
      hardness: 0.85,
      roundness: 0.36,
      stampShape: StampShape.CHISEL,
      followDirection: true,
      spacingWorld: 3,
      grainTexture: GrainTexture.CANVAS,
      grainDepth: 0.45,
      wetMix: 0.32,
      paintLoad: 0.95,
    }),
    description: 'Opaque flat-bristle acrylic brush for bold planes.',
    builtIn: true,
  },
  {
    id: 'gouache',
    name: 'Gouache',
    category: BrushCategory.AIRBRUSH_PAINT,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 24,
      pressureResponse: 1.4,
      minWidthRatio: 0.3,
      opacity: 0.88,
      flow: 0.85,
      hardness: 0.78,
      roundness: 0.65,
      spacingWorld: 3.4,
      rotationJitterDeg: 20,
      grainTexture: GrainTexture.COLD_PRESS_WATERCOLOR,
      grainDepth: 0.48,
      wetMix: 0.38,
      dilution: 0.2,
    }),
    description: 'Matte velvety gouache with dry-edge paper grain.',
    builtIn: true,
  },
  {
    id: 'palette_knife',
    name: 'Palette Knife',
    category: BrushCategory.AIRBRUSH_PAINT,
    toolMode: PresetToolMode.DRAW,
    spec: createBrushSpec({
      baseWidthWorld: 30,
      pressureResponse: 0.8,
      minWidthRatio: 0.6,
      opacity: 0.96,
      hardness: 0.96,
      roundness: 0.18,
      stampShape: StampShape.CHISEL,
      followDirection: true,
      spacingWorld: 2.6,
      grainTexture: GrainTexture.CANVAS,
      grainDepth: 0.62,
      grainContrast: 1.6,
      wetMix: 0.72,
      paintLoad: 0.75,
    }),
    description: 'Sharp impasto steel blade for scraping & blending thick paint.',
    builtIn: true,
  },

  // ==================== SMUDGE, BLUR & ERASERS ====================
  {
    id: 'smear',
    name: 'Smear',
    category: BrushCategory.SMUDGE_ERASE,
    toolMode: PresetToolMode.SMUDGE,
    spec: createBrushSpec({
      baseWidthWorld: 36,
      opacity: 0.72,
      hardness: 0.45,
      wetMix: 0.82,
      spacingWorld: 4,
    }),
    description: 'Finger-style color pull that drags underlying strokes.',
    builtIn: true,
  },
  {
    id: 'blend',
    name: 'Blend',
    category: BrushCategory.SMUDGE_ERASE,
    toolMode: PresetToolMode.SMUDGE,
    spec: createBrushSpec({
      baseWidthWorld: 46,
      opacity: 0.48,
      hardness: 0.18,
      wetMix: 0.55,
      spacingWorld: 5,
    }),
    description: 'Soft painterly transition blender for smooth gradients.',
    builtIn: true,
  },
  {
    id: 'blur',
    name: 'Blur',
    category: BrushCategory.SMUDGE_ERASE,
    toolMode: PresetToolMode.BLUR,
    spec: createBrushSpec({
      baseWidthWorld: 48,
      opacity: 0.34,
      hardness: 0.12,
      wetMix: 0.4,
      spacingWorld: 6,
    }),
    description: 'Low-strength atmospheric softener for depth-of-field edges.',
    builtIn: true,
  },
  {
    id: 'sharpen',
    name: 'Sharpen',
    category: BrushCategory.SMUDGE_ERASE,
    toolMode: PresetToolMode.SHARPEN,
    spec: createBrushSpec({
      baseWidthWorld: 26,
      opacity: 0.55,
      hardness: 0.88,
      wetMix: 0.35,
      spacingWorld: 3,
    }),
    description: 'Crisp edge-pull blender for tightening painted details.',
    builtIn: true,
  },
  {
    id: 'hard_eraser',
    name: 'Hard Eraser',
    category: BrushCategory.SMUDGE_ERASE,
    toolMode: PresetToolMode.ERASE,
    spec: createBrushSpec({
      baseWidthWorld: 28,
      pressureResponse: 0.6,
      minWidthRatio: 0.6,
      opacity: 1,
      hardness: 0.96,
      erase: true,
    }),
    description: 'Clean vinyl eraser that removes crisp regions.',
    builtIn: true,
  },
  {
    id: 'soft_kneaded_eraser',
    name: 'Soft Kneaded Eraser',
    category: BrushCategory.SMUDGE_ERASE,
    toolMode: PresetToolMode.ERASE,
    spec: createBrushSpec({
      baseWidthWorld: 44,
      pressureResponse: 1.0,
      minWidthRatio: 0.45,
      opacity: 0.55,
      pressureOpacity: true,
      minOpacity: 0.15,
      hardness: 0.18,
      spacingWorld: 5,
      erase: true,
    }),
    description: 'Gentle feathered eraser for lifting graphite highlights.',
    builtIn: true,
  },
];

export function getPresetsByCategory(
  category: BrushCategory,
  customPresets: BrushPreset[] = [],
): BrushPreset[] {
  if (category === BrushCategory.CUSTOM) return customPresets;
  return [
    ...BUILT_IN_PRESETS.filter((p) => p.category === category),
    ...customPresets.filter((p) => p.category === category),
  ];
}

export function getPresetById(
  id: string,
  customPresets: BrushPreset[] = [],
): BrushPreset | undefined {
  return (
    customPresets.find((p) => p.id === id) ??
    BUILT_IN_PRESETS.find((p) => p.id === id)
  );
}

export function correspondingEraserFor(preset: BrushPreset | undefined): BrushPreset {
  const soft =
    preset !== undefined &&
    (preset.spec.hardness < 0.65 || preset.category === BrushCategory.AIRBRUSH_PAINT);
  return (
    getPresetById(soft ? 'soft_kneaded_eraser' : 'hard_eraser') ??
    BUILT_IN_PRESETS[BUILT_IN_PRESETS.length - 1]
  );
}

export function serializeBrushPreset(preset: BrushPreset): string {
  return JSON.stringify(preset, null, 2);
}

export function deserializeBrushPreset(json: string): BrushPreset | null {
  try {
    const raw = JSON.parse(json) as Partial<BrushPreset>;
    if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
    const category = Object.values(BrushCategory).includes(raw.category as BrushCategory)
      ? (raw.category as BrushCategory)
      : BrushCategory.CUSTOM;
    const toolMode = Object.values(PresetToolMode).includes(raw.toolMode as PresetToolMode)
      ? (raw.toolMode as PresetToolMode)
      : PresetToolMode.DRAW;
    return {
      id: raw.id,
      name: raw.name,
      category,
      toolMode,
      description: typeof raw.description === 'string' ? raw.description : '',
      builtIn: false,
      spec: createBrushSpec(raw.spec ?? {}),
    };
  } catch {
    return null;
  }
}
