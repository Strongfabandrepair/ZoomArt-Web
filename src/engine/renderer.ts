import { BrushSpec, GrainTexture, StampShape, evaluateDynamicsCurve } from './brushes';
import { Camera } from './camera';
import {
  DrawingDocument,
  LAYER_BLEND_META,
  LayerData,
  PlacedImage,
  ShapeData,
  ShapeKind,
  StrokeData,
} from './document';
import { DrawingGuideState, GuideMode, SymmetryMode } from './guides';
import { CanvasPaperTheme } from './storage';

const grainPatternCache = new Map<GrainTexture, HTMLCanvasElement>();
const imageCache = new Map<string, HTMLImageElement>();

function getGrainTile(grain: GrainTexture): HTMLCanvasElement | null {
  if (grain === GrainTexture.NONE || typeof document === 'undefined') return null;
  const cached = grainPatternCache.get(grain);
  if (cached) return cached;

  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;
  let seed = 1337 + grain.length * 97;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let val = 1;
      if (grain === GrainTexture.CANVAS) {
        const warp = Math.sin((x / size) * Math.PI * 16) * 0.5 + 0.5;
        const weft = Math.sin((y / size) * Math.PI * 16) * 0.5 + 0.5;
        val = 0.55 + 0.35 * ((warp + weft) * 0.5) + (nextRand() - 0.5) * 0.16;
      } else if (grain === GrainTexture.ROUGH_TOOTH) {
        val = 0.45 + nextRand() * 0.55;
      } else if (grain === GrainTexture.COLD_PRESS_WATERCOLOR) {
        const wave =
          Math.sin(x * 0.25 + Math.cos(y * 0.18) * 1.4) * 0.25 +
          Math.cos(y * 0.23 - Math.sin(x * 0.19) * 1.3) * 0.25;
        val = 0.65 + wave + (nextRand() - 0.5) * 0.2;
      } else if (grain === GrainTexture.MARKER_BLEED) {
        val = 0.78 + (nextRand() - 0.5) * 0.24;
      } else if (grain === GrainTexture.HALFTONE) {
        const gx = (x % 8) - 4;
        const gy = (y % 8) - 4;
        val = Math.hypot(gx, gy) < 2.6 ? 1 : 0.25;
      }
      const alpha = Math.max(0, Math.min(255, Math.round(val * 255)));
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = alpha;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  grainPatternCache.set(grain, canvas);
  return canvas;
}

export function getPaperBackgroundColor(theme: CanvasPaperTheme): string {
  switch (theme) {
    case 'parchment':
      return '#F5EFE4';
    case 'obsidian':
      return '#121110';
    default:
      return '#FFFFFF';
  }
}

function getCachedImage(dataUrl: string, onLoad?: () => void): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = imageCache.get(dataUrl);
  if (!img) {
    img = new Image();
    img.src = dataUrl;
    if (onLoad) img.onload = onLoad;
    imageCache.set(dataUrl, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function deterministicHash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: StrokeData,
  k: number,
  tx: number,
  ty: number,
  viewW: number,
  viewH: number,
): void {
  const pts = stroke.points;
  if (pts.length < 2 || !Number.isFinite(k) || k <= 0) return;

  const spec = stroke.brush;
  const baseScreenWidth = spec.baseWidthWorld * k;
  if (baseScreenWidth < 0.08 || baseScreenWidth > 12000) return;

  // Quick screen-space bounding box culling
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const sx = pts[i].x * k + tx;
    const sy = pts[i].y * k + ty;
    if (sx < minX) minX = sx;
    if (sx > maxX) maxX = sx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
  }
  const pad = Math.max(baseScreenWidth * 2, spec.scatterWorld * k * 2) + 8;
  if (maxX + pad < 0 || minX - pad > viewW || maxY + pad < 0 || minY - pad > viewH) {
    return;
  }

  ctx.save();
  if (spec.erase) {
    ctx.globalCompositeOperation = 'destination-out';
  }

  const useStampMode =
    spec.stampShape !== StampShape.ROUND ||
    spec.scatterWorld > 0.05 ||
    spec.hardness < 0.72 ||
    spec.roundness < 0.85;

  if (!useStampMode) {
    drawContinuousRibbon(ctx, stroke, k, tx, ty, baseScreenWidth);
  } else {
    drawStampedStroke(ctx, stroke, k, tx, ty, baseScreenWidth);
  }

  ctx.restore();
}

function drawContinuousRibbon(
  ctx: CanvasRenderingContext2D,
  stroke: StrokeData,
  k: number,
  tx: number,
  ty: number,
  baseScreenWidth: number,
): void {
  const { points: pts, brush: spec } = stroke;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = spec.erase ? '#000000' : spec.color;
  if (spec.dashOn > 0 && spec.dashOff > 0) {
    ctx.setLineDash([Math.max(1, spec.dashOn * k), Math.max(1, spec.dashOff * k)]);
  }

  // Uniform or near-uniform stroke fast path (band-free single path!)
  const avgP = pts.reduce((a, p) => a + p.pressure, 0) / pts.length;
  const curvedP = evaluateDynamicsCurve(spec.sizeCurve, avgP);
  const widthFactor = spec.minWidthRatio + (1 - spec.minWidthRatio) * Math.pow(curvedP, Math.max(0.2, spec.pressureResponse * 0.5));
  const strokeAlpha = Math.max(0.02, Math.min(1, spec.opacity * (spec.pressureOpacity ? spec.minOpacity + (1 - spec.minOpacity) * evaluateDynamicsCurve(spec.opacityCurve, avgP) : 1)));

  ctx.globalAlpha = strokeAlpha;
  ctx.lineWidth = Math.max(0.5, baseScreenWidth * widthFactor);

  ctx.beginPath();
  ctx.moveTo(pts[0].x * k + tx, pts[0].y * k + ty);
  for (let i = 1; i < pts.length - 1; i++) {
    const cx = pts[i].x * k + tx;
    const cy = pts[i].y * k + ty;
    const nx = (pts[i].x + pts[i + 1].x) * 0.5 * k + tx;
    const ny = (pts[i].y + pts[i + 1].y) * 0.5 * k + ty;
    ctx.quadraticCurveTo(cx, cy, nx, ny);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x * k + tx, last.y * k + ty);
  ctx.stroke();

  // Subtle grain pass for pencils/charcoal on continuous ribbons
  if (spec.grainTexture !== GrainTexture.NONE && spec.grainDepth > 0.15 && !spec.erase) {
    const tile = getGrainTile(spec.grainTexture);
    if (tile) {
      const pattern = ctx.createPattern(tile, 'repeat');
      if (pattern) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.globalAlpha = Math.min(0.45, spec.grainDepth * 0.38);
        ctx.strokeStyle = pattern;
        ctx.stroke();
      }
    }
  }
}

function drawStampedStroke(
  ctx: CanvasRenderingContext2D,
  stroke: StrokeData,
  k: number,
  tx: number,
  ty: number,
  baseScreenWidth: number,
): void {
  const { points: pts, brush: spec } = stroke;
  const spacingPx = Math.max(
    1.5,
    spec.spacingWorld > 0 ? spec.spacingWorld * k : baseScreenWidth * (spec.hardness < 0.5 ? 0.26 : 0.22),
  );
  const color = spec.erase ? '#000000' : spec.color;
  const dabAlpha = Math.max(
    0.02,
    Math.min(1, spec.opacity * spec.flow * (spec.glazeMode ? 0.42 : spec.hardness < 0.4 ? 0.25 : 0.65)),
  );

  let carry = 0;
  let dabIdx = 0;
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1].x * k + tx;
    const ay = pts[i - 1].y * k + ty;
    const bx = pts[i].x * k + tx;
    const by = pts[i].y * k + ty;
    const segLen = Math.hypot(bx - ax, by - ay);
    if (segLen < 0.01) continue;
    const dirAngle = Math.atan2(by - ay, bx - ax);

    let dist = carry;
    while (dist <= segLen && dabIdx < 4500) {
      const t = dist / segLen;
      const px = ax + (bx - ax) * t;
      const py = ay + (by - ay) * t;
      const p = pts[i - 1].pressure + (pts[i].pressure - pts[i - 1].pressure) * t;

      // Taper near start/end of stroke
      const progress = (i - 1 + t) / Math.max(1, pts.length - 1);
      let taper = 1;
      if (spec.taperStart > 0 && progress < spec.taperStart) {
        taper = Math.min(taper, 0.2 + 0.8 * (progress / spec.taperStart));
      }
      if (spec.taperEnd > 0 && progress > 1 - spec.taperEnd) {
        taper = Math.min(taper, 0.2 + 0.8 * ((1 - progress) / spec.taperEnd));
      }

      const curved = evaluateDynamicsCurve(spec.sizeCurve, p);
      const radius = Math.max(
        0.75,
        0.5 * baseScreenWidth * (spec.minWidthRatio + (1 - spec.minWidthRatio) * curved) * taper,
      );

      let ox = px;
      let oy = py;
      if (spec.scatterWorld > 0.05) {
        const sc = spec.scatterWorld * k;
        ox += (deterministicHash(dabIdx * 3 + 1) - 0.5) * 2 * sc;
        oy += (deterministicHash(dabIdx * 3 + 2) - 0.5) * 2 * sc;
      }

      const rotRad =
        (spec.angleDeg * Math.PI) / 180 +
        (spec.followDirection ? dirAngle : 0) +
        (spec.rotationJitterDeg > 0
          ? ((deterministicHash(dabIdx * 5 + 7) - 0.5) * spec.rotationJitterDeg * Math.PI) / 180
          : 0);

      drawDab(ctx, ox, oy, radius, rotRad, color, dabAlpha, spec);
      dist += spacingPx;
      dabIdx++;
    }
    carry = dist - segLen;
  }
}

function drawDab(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rotRad: number,
  color: string,
  alpha: number,
  spec: BrushSpec,
): void {
  ctx.save();
  ctx.translate(x, y);
  if (rotRad !== 0) ctx.rotate(rotRad);
  ctx.globalAlpha = alpha;

  if (spec.stampShape === StampShape.CHISEL) {
    ctx.fillStyle = color;
    const h = Math.max(1.2, r * 2 * spec.roundness);
    const w = r * 2;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, Math.min(h * 0.45, 4));
    ctx.fill();
  } else if (spec.stampShape === StampShape.STAR) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.42;
      if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath();
    ctx.fill();
  } else if (spec.stampShape === StampShape.LEAF) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.hardness < 0.72 && r >= 2) {
    const grad = ctx.createRadialGradient(0, 0, r * spec.hardness * 0.5, 0, 0, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * spec.roundness, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * spec.roundness, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: ShapeData,
  k: number,
  tx: number,
  ty: number,
): void {
  const x0 = shape.x0 * k + tx;
  const y0 = shape.y0 * k + ty;
  const x1 = shape.x1 * k + tx;
  const y1 = shape.y1 * k + ty;
  const sw = Math.max(0.75, shape.strokeWidth * k);

  ctx.save();
  ctx.globalAlpha = shape.opacity;
  ctx.strokeStyle = shape.color;
  ctx.fillStyle = shape.color;
  ctx.lineWidth = sw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (shape.kind === ShapeKind.LINE || shape.kind === ShapeKind.ARROW) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    if (shape.kind === ShapeKind.ARROW) {
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const head = Math.max(10, sw * 4);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - head * Math.cos(ang - 0.45), y1 - head * Math.sin(ang - 0.45));
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - head * Math.cos(ang + 0.45), y1 - head * Math.sin(ang + 0.45));
      ctx.stroke();
    }
  } else if (shape.kind === ShapeKind.RECT) {
    const rx = Math.min(x0, x1);
    const ry = Math.min(y0, y1);
    const rw = Math.abs(x1 - x0);
    const rh = Math.abs(y1 - y0);
    if (shape.filled) ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeRect(rx, ry, rw, rh);
  } else if (shape.kind === ShapeKind.ELLIPSE) {
    const cx = (x0 + x1) * 0.5;
    const cy = (y0 + y1) * 0.5;
    const rx = Math.abs(x1 - x0) * 0.5;
    const ry = Math.abs(y1 - y0) * 0.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    if (shape.filled) ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlacedImage(
  ctx: CanvasRenderingContext2D,
  item: PlacedImage,
  k: number,
  tx: number,
  ty: number,
  onImageLoad?: () => void,
): void {
  const img = getCachedImage(item.dataUrl, onImageLoad);
  if (!img) return;
  const sx = item.x * k + tx;
  const sy = item.y * k + ty;
  const sw = item.w * k;
  const sh = item.h * k;
  if (sw < 1 || sh < 1) return;

  ctx.save();
  ctx.globalAlpha = item.alpha;
  ctx.translate(sx + sw * 0.5, sy + sh * 0.5);
  if (item.rotation) ctx.rotate((item.rotation * Math.PI) / 180);
  if (item.flipH) ctx.scale(-1, 1);
  ctx.drawImage(img, -sw * 0.5, -sh * 0.5, sw, sh);
  ctx.restore();
}

let layerScratchCanvas: HTMLCanvasElement | null = null;

function getScratchCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!layerScratchCanvas) layerScratchCanvas = document.createElement('canvas');
  if (layerScratchCanvas.width !== w || layerScratchCanvas.height !== h) {
    layerScratchCanvas.width = w;
    layerScratchCanvas.height = h;
  }
  return layerScratchCanvas;
}

function renderLayerContent(
  ctx: CanvasRenderingContext2D,
  layer: LayerData,
  doc: DrawingDocument,
  camera: Camera,
  viewW: number,
  viewH: number,
  liveStrokes: StrokeData[],
  liveShape: ShapeData | null,
  onImageLoad?: () => void,
): void {
  const transformCache = new Map<number, [number, number, number]>();
  const getTransform = (levelId: number): [number, number, number] | null => {
    const hit = transformCache.get(levelId);
    if (hit) return hit;
    const lvl = doc.levelTree.byId(levelId);
    if (!lvl) return null;
    const t = camera.transformToDouble(lvl);
    if (!Number.isFinite(t[0]) || t[0] <= 0) return null;
    transformCache.set(levelId, t);
    return t;
  };

  for (const img of layer.images) {
    const t = getTransform(img.levelId);
    if (t) drawPlacedImage(ctx, img, t[0], t[1], t[2], onImageLoad);
  }
  for (const s of layer.strokes) {
    const t = getTransform(s.levelId);
    if (t) drawStroke(ctx, s, t[0], t[1], t[2], viewW, viewH);
  }
  for (const sh of layer.shapes) {
    const t = getTransform(sh.levelId);
    if (t) drawShape(ctx, sh, t[0], t[1], t[2]);
  }
  for (const ls of liveStrokes) {
    const t = getTransform(ls.levelId);
    if (t) drawStroke(ctx, ls, t[0], t[1], t[2], viewW, viewH);
  }
  if (liveShape) {
    const t = getTransform(liveShape.levelId);
    if (t) drawShape(ctx, liveShape, t[0], t[1], t[2]);
  }
}

export interface SceneRenderOptions {
  paperTheme: CanvasPaperTheme;
  showGrid: boolean;
  liveStrokes: StrokeData[];
  liveShape: ShapeData | null;
  guide: DrawingGuideState;
  symmetryMode: SymmetryMode;
  radialAxes: number;
  selectionBox: { x0: number; y0: number; x1: number; y1: number } | null;
  selectedStrokeIds: Set<string>;
  selectedShapeIds: Set<string>;
  puckPreview: { radiusPx: number; opacity: number; color: string } | null;
  onImageLoad?: () => void;
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  doc: DrawingDocument,
  camera: Camera,
  viewW: number,
  viewH: number,
  dpr: number,
  opts: SceneRenderOptions,
): void {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Paper ground
  ctx.fillStyle = getPaperBackgroundColor(opts.paperTheme);
  ctx.fillRect(0, 0, viewW, viewH);

  // Optional subtle scale-adaptive architectural dot/line grid
  if (opts.showGrid) {
    drawAdaptiveGrid(ctx, camera, viewW, viewH, opts.paperTheme);
  }

  // Render visible layers
  for (let i = 0; i < doc.layers.length; i++) {
    const layer = doc.layers[i];
    if (!layer.isVisible || layer.opacity <= 0.001) continue;
    const isActive = i === doc.activeLayerIndex;
    const liveS = isActive ? opts.liveStrokes : [];
    const liveSh = isActive ? opts.liveShape : null;
    const hasEraser =
      layer.strokes.some((s) => s.brush.erase) || liveS.some((s) => s.brush.erase);
    const needsOffscreen =
      layer.opacity < 0.999 ||
      layer.blend !== 'NORMAL' ||
      hasEraser ||
      layer.clippingMask;

    if (!needsOffscreen) {
      renderLayerContent(ctx, layer, doc, camera, viewW, viewH, liveS, liveSh, opts.onImageLoad);
    } else {
      const scratch = getScratchCanvas(Math.max(1, Math.round(viewW * dpr)), Math.max(1, Math.round(viewH * dpr)));
      const sctx = scratch?.getContext('2d');
      if (scratch && sctx) {
        sctx.setTransform(1, 0, 0, 1, 0, 0);
        sctx.clearRect(0, 0, scratch.width, scratch.height);
        sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderLayerContent(sctx, layer, doc, camera, viewW, viewH, liveS, liveSh, opts.onImageLoad);

        ctx.save();
        ctx.globalAlpha = layer.opacity;
        ctx.globalCompositeOperation = LAYER_BLEND_META[layer.blend].compositeOp;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(scratch, 0, 0);
        ctx.restore();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
  }

  // Selected items highlight bounding box
  if (opts.selectedStrokeIds.size > 0 || opts.selectedShapeIds.size > 0) {
    drawSelectionHighlight(ctx, doc, camera, opts.selectedStrokeIds, opts.selectedShapeIds);
  }

  // Active marquee drag box
  if (opts.selectionBox) {
    const { x0, y0, x1, y1 } = opts.selectionBox;
    ctx.save();
    ctx.strokeStyle = '#1CA7B8';
    ctx.fillStyle = 'rgba(78, 220, 230, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    ctx.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    ctx.restore();
  }

  // Drawing guides overlay
  if (opts.guide.mode !== GuideMode.NONE) {
    drawGuideOverlay(ctx, opts.guide, viewW, viewH);
  }

  // Dynamic symmetry axes overlay
  if (opts.symmetryMode !== SymmetryMode.OFF) {
    drawSymmetryOverlay(ctx, opts.symmetryMode, opts.radialAxes, viewW, viewH);
  }

  // Brush Puck live center-viewport concentric size/opacity preview
  if (opts.puckPreview) {
    drawPuckCenterPreview(ctx, viewW, viewH, opts.puckPreview);
  }

  ctx.restore();
}

function drawAdaptiveGrid(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  viewW: number,
  viewH: number,
  theme: CanvasPaperTheme,
): void {
  let step = 40 * camera.scale;
  while (step < 24) step *= 5;
  while (step > 140) step /= 5;
  const startX = ((camera.transX % step) + step) % step;
  const startY = ((camera.transY % step) + step) % step;

  ctx.save();
  ctx.strokeStyle = theme === 'obsidian' ? 'rgba(78, 220, 230, 0.10)' : 'rgba(14, 45, 51, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = startX; x < viewW; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, viewH);
  }
  for (let y = startY; y < viewH; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(viewW, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawGuideOverlay(
  ctx: CanvasRenderingContext2D,
  guide: DrawingGuideState,
  viewW: number,
  viewH: number,
): void {
  ctx.save();
  ctx.strokeStyle = '#1CA7B8';
  ctx.lineWidth = 1.75;
  ctx.setLineDash([7, 5]);

  if (guide.mode === GuideMode.STRAIGHT_RULER) {
    const rad = (guide.angleDeg * Math.PI) / 180;
    const span = Math.hypot(viewW, viewH);
    const dx = Math.cos(rad) * span;
    const dy = Math.sin(rad) * span;
    ctx.beginPath();
    ctx.moveTo(guide.centerX - dx, guide.centerY - dy);
    ctx.lineTo(guide.centerX + dx, guide.centerY + dy);
    ctx.stroke();
  } else if (guide.mode === GuideMode.ELLIPSE_GUIDE) {
    ctx.save();
    ctx.translate(guide.centerX, guide.centerY);
    ctx.rotate((guide.angleDeg * Math.PI) / 180);
    ctx.beginPath();
    ctx.ellipse(0, 0, guide.radiusX, guide.radiusY, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (guide.mode === GuideMode.FRENCH_CURVE) {
    const pts = guide.frenchCurvePoints(72);
    ctx.beginPath();
    pts.forEach(([x, y], idx) => {
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  } else if (guide.mode === GuideMode.PERSPECTIVE_GRID) {
    const [lvx, lvy] = guide.leftVanishingPoint();
    const [rvx, rvy] = guide.rightVanishingPoint();
    // Horizon line
    ctx.strokeStyle = '#D9A441';
    ctx.beginPath();
    ctx.moveTo(0, guide.perspectiveHorizonY);
    ctx.lineTo(viewW, guide.perspectiveHorizonY);
    ctx.stroke();
    // Radiating rays
    ctx.strokeStyle = 'rgba(28, 167, 184, 0.55)';
    for (let i = -4; i <= 4; i++) {
      const ang = i * 0.22;
      ctx.beginPath();
      ctx.moveTo(lvx, lvy);
      ctx.lineTo(lvx + Math.cos(ang) * viewW * 1.4, lvy + Math.sin(ang) * viewW * 1.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rvx, rvy);
      ctx.lineTo(rvx - Math.cos(ang) * viewW * 1.4, rvy + Math.sin(ang) * viewW * 1.4);
      ctx.stroke();
    }
    // Vanishing point medallions
    for (const [vx, vy] of [[lvx, lvy], [rvx, rvy]]) {
      ctx.setLineDash([]);
      ctx.fillStyle = '#0E2D33';
      ctx.strokeStyle = '#D9A441';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(vx, vy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Center drag handle for guide repositioning
  ctx.setLineDash([]);
  ctx.fillStyle = '#0E2D33';
  ctx.strokeStyle = '#D9A441';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(guide.centerX, guide.centerY, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4EDCE6';
  ctx.beginPath();
  ctx.arc(guide.centerX, guide.centerY, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSymmetryOverlay(
  ctx: CanvasRenderingContext2D,
  mode: SymmetryMode,
  radialAxes: number,
  viewW: number,
  viewH: number,
): void {
  const cx = viewW * 0.5;
  const cy = viewH * 0.5;
  ctx.save();
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);

  if (mode === SymmetryMode.VERTICAL || mode === SymmetryMode.QUAD) {
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, viewH);
    ctx.stroke();
  }
  if (mode === SymmetryMode.HORIZONTAL || mode === SymmetryMode.QUAD) {
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(viewW, cy);
    ctx.stroke();
  }
  if (mode === SymmetryMode.RADIAL) {
    const r = Math.hypot(viewW, viewH);
    const axes = Math.max(2, Math.min(16, radialAxes));
    for (let k = 0; k < axes; k++) {
      const a = (Math.PI * 2 * k) / axes;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.fillStyle = '#D9A441';
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSelectionHighlight(
  ctx: CanvasRenderingContext2D,
  doc: DrawingDocument,
  camera: Camera,
  strokeIds: Set<string>,
  shapeIds: Set<string>,
): void {
  const layer = doc.activeLayer;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const s of layer.strokes) {
    if (!strokeIds.has(s.id)) continue;
    const lvl = doc.levelTree.byId(s.levelId);
    if (!lvl) continue;
    const [k, tx, ty] = camera.transformToDouble(lvl);
    for (const p of s.points) {
      const sx = p.x * k + tx;
      const sy = p.y * k + ty;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }
  }
  for (const sh of layer.shapes) {
    if (!shapeIds.has(sh.id)) continue;
    const lvl = doc.levelTree.byId(sh.levelId);
    if (!lvl) continue;
    const [k, tx, ty] = camera.transformToDouble(lvl);
    for (const [x, y] of [[sh.x0, sh.y0], [sh.x1, sh.y1]]) {
      const sx = x * k + tx;
      const sy = y * k + ty;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }
  }
  if (!Number.isFinite(minX)) return;
  const pad = 10;
  ctx.save();
  ctx.strokeStyle = '#F09446';
  ctx.lineWidth = 1.75;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(minX - pad, minY - pad, maxX - minX + pad * 2, maxY - minY + pad * 2);
  ctx.restore();
}

function drawPuckCenterPreview(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  preview: { radiusPx: number; opacity: number; color: string },
): void {
  const cx = viewW * 0.5;
  const cy = viewH * 0.5;
  const r = Math.max(2, preview.radiusPx);
  ctx.save();
  ctx.globalAlpha = Math.max(0.08, preview.opacity * 0.65);
  ctx.fillStyle = preview.color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 0.95;
  ctx.strokeStyle = '#D9A441';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 1, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#4EDCE6';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(4, r + 6), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * preview.opacity);
  ctx.stroke();
  ctx.restore();
}

export function renderLayerThumbnail(
  layer: LayerData,
  doc: DrawingDocument,
  camera: Camera,
  viewW: number,
  viewH: number,
): string {
  if (typeof document === 'undefined') return '';
  const tw = 64;
  const th = 44;
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  // Subtle checkerboard for transparency
  ctx.fillStyle = '#0B1D22';
  ctx.fillRect(0, 0, tw, th);
  ctx.fillStyle = '#122E35';
  for (let y = 0; y < th; y += 8) {
    for (let x = 0; x < tw; x += 8) {
      if (((x + y) / 8) % 2 === 0) ctx.fillRect(x, y, 8, 8);
    }
  }

  const sx = tw / Math.max(1, viewW);
  const sy = th / Math.max(1, viewH);
  const scale = Math.min(sx, sy);
  ctx.save();
  ctx.scale(scale, scale);
  renderLayerContent(ctx, layer, doc, camera, viewW, viewH, [], null);
  ctx.restore();
  return c.toDataURL('image/png');
}

export function renderDocumentThumbnail(
  doc: DrawingDocument,
  camera: Camera,
  viewW: number,
  viewH: number,
  paperTheme: CanvasPaperTheme,
): string {
  if (typeof document === 'undefined') return '';
  const tw = 320;
  const th = 200;
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const scale = Math.min(tw / Math.max(1, viewW), th / Math.max(1, viewH));
  const thumbCam = new Camera(
    camera.scale * scale,
    camera.transX * scale + (tw - viewW * scale) * 0.5,
    camera.transY * scale + (th - viewH * scale) * 0.5,
    camera.level,
  );
  renderScene(ctx, doc, thumbCam, tw, th, 1, {
    paperTheme,
    showGrid: false,
    liveStrokes: [],
    liveShape: null,
    guide: new DrawingGuideState(),
    symmetryMode: SymmetryMode.OFF,
    radialAxes: 6,
    selectionBox: null,
    selectedStrokeIds: new Set(),
    selectedShapeIds: new Set(),
    puckPreview: null,
  });
  return c.toDataURL('image/png');
}
