import React, { useEffect, useImperativeHandle, useRef, forwardRef, useCallback } from 'react';
import { BrushSpec } from '../engine/brushes';
import { Camera } from '../engine/camera';
import {
  Bookmark,
  DrawingDocument,
  ShapeData,
  ShapeKind,
  StrokeData,
  nextUid,
} from '../engine/document';
import { DrawingGuideState, GuideMode, SymmetryMode, mirrorScreenPoints } from '../engine/guides';
import {
  RecognizedShape,
  StrokePoint,
  finalizePredictiveStroke,
  smoothPreview,
} from '../engine/predictiveStroke';
import { renderDocumentThumbnail, renderScene } from '../engine/renderer';
import { CanvasPaperTheme } from '../engine/storage';

export type ActiveCanvasTool = 'DRAW' | 'SELECT' | 'SHAPE' | 'EYEDROPPER' | 'PAN';

export interface ZoomableCanvasHandle {
  zoomBy: (factor: number) => void;
  resetZoom: () => void;
  fitToScreen: () => void;
  flyToBookmark: (bookmark: Bookmark) => void;
  exportPngDataUrl: () => string;
  captureThumbnail: () => string;
  getViewportSize: () => { width: number; height: number };
  requestRedraw: () => void;
  clearSelection: () => void;
  deleteSelection: () => boolean;
}

interface ZoomableCanvasProps {
  doc: DrawingDocument;
  camera: Camera;
  brushSpec: BrushSpec;
  activeTool: ActiveCanvasTool;
  shapeKind: ShapeKind;
  shapeFilled: boolean;
  paperTheme: CanvasPaperTheme;
  showGrid: boolean;
  guide: DrawingGuideState;
  symmetryMode: SymmetryMode;
  radialAxes: number;
  predictiveLevel: number;
  puckPreview: { radiusPx: number; opacity: number; color: string } | null;
  revision: number;
  cameraTick?: number;
  onCameraChange: () => void;
  onColorPicked: (hex: string) => void;
  onSelectionChange: (count: number) => void;
  onRecognizedShape?: (shape: RecognizedShape) => void;
  onStrokeActivity?: (active: boolean) => void;
}

export const ZoomableCanvas = forwardRef<ZoomableCanvasHandle, ZoomableCanvasProps>(
  function ZoomableCanvas(props, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const propsRef = useRef(props);
    propsRef.current = props;

    const liveStrokesRef = useRef<StrokeData[]>([]);
    const rawScreenPointsRef = useRef<StrokePoint[]>([]);
    const liveShapeRef = useRef<ShapeData | null>(null);
    const selectionBoxRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
    const selectedStrokesRef = useRef<Set<string>>(new Set());
    const selectedShapesRef = useRef<Set<string>>(new Set());

    const pointerModeRef = useRef<
      'IDLE' | 'DRAW' | 'PAN' | 'GUIDE_DRAG' | 'MARQUEE' | 'MOVE_SEL' | 'SHAPE'
    >('IDLE');
    const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
    const startPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
    const moveSelAccumRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
    const spaceHeldRef = useRef(false);
    const rafIdRef = useRef<number | null>(null);
    const flightAnimRef = useRef<number | null>(null);
    const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
    const pinchLastRef = useRef<{ dist: number; cx: number; cy: number } | null>(null);

    const scheduleDrawRef = useRef<() => void>(() => {});

    const drawNow = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const p = propsRef.current;
      const rect = canvas.getBoundingClientRect();
      const viewW = Math.max(1, rect.width);
      const viewH = Math.max(1, rect.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(viewW * dpr);
      const targetH = Math.round(viewH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      p.guide.ensureInitialized(viewW, viewH);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      renderScene(ctx, p.doc, p.camera, viewW, viewH, dpr, {
        paperTheme: p.paperTheme,
        showGrid: p.showGrid,
        liveStrokes: liveStrokesRef.current,
        liveShape: liveShapeRef.current,
        guide: p.guide,
        symmetryMode: p.symmetryMode,
        radialAxes: p.radialAxes,
        selectionBox: selectionBoxRef.current,
        selectedStrokeIds: selectedStrokesRef.current,
        selectedShapeIds: selectedShapesRef.current,
        puckPreview: p.puckPreview,
        onImageLoad: () => scheduleDrawRef.current(),
      });
    }, []);

    const scheduleDraw = useCallback(() => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        drawNow();
      });
    }, [drawNow]);
    scheduleDrawRef.current = scheduleDraw;

    useImperativeHandle(
      ref,
      () => ({
        zoomBy(factor: number) {
          const canvas = canvasRef.current;
          const rect = canvas?.getBoundingClientRect();
          const cx = rect ? rect.width * 0.5 : 500;
          const cy = rect ? rect.height * 0.5 : 400;
          const cam = propsRef.current.camera;
          cam.zoomAt(cx, cy, cam.scale * factor);
          cam.applyLevelTransitions(cx, cy);
          propsRef.current.onCameraChange();
          scheduleDraw();
        },
        resetZoom() {
          const canvas = canvasRef.current;
          const rect = canvas?.getBoundingClientRect();
          const cx = rect ? rect.width * 0.5 : 500;
          const cy = rect ? rect.height * 0.5 : 400;
          const p = propsRef.current;
          p.camera.level = p.doc.levelTree.root;
          p.camera.scale = 1;
          p.camera.transX = cx;
          p.camera.transY = cy;
          p.onCameraChange();
          scheduleDraw();
        },
        fitToScreen() {
          const canvas = canvasRef.current;
          const rect = canvas?.getBoundingClientRect();
          const cx = rect ? rect.width * 0.5 : 500;
          const cy = rect ? rect.height * 0.5 : 400;
          const p = propsRef.current;
          p.camera.level = p.doc.levelTree.root;
          p.camera.scale = Math.min(cx, cy) / 480;
          p.camera.transX = cx;
          p.camera.transY = cy;
          p.onCameraChange();
          scheduleDraw();
        },
        flyToBookmark(bm: Bookmark) {
          if (flightAnimRef.current !== null) {
            cancelAnimationFrame(flightAnimRef.current);
            flightAnimRef.current = null;
          }
          const canvas = canvasRef.current;
          const rect = canvas?.getBoundingClientRect();
          const cx = rect ? rect.width * 0.5 : 500;
          const cy = rect ? rect.height * 0.5 : 400;
          const p = propsRef.current;
          const targetLvl = p.doc.levelTree.byId(bm.levelId) ?? p.doc.levelTree.root;
          const targetCam = new Camera(
            bm.scale,
            cx - bm.worldX * bm.scale,
            cy - bm.worldY * bm.scale,
            targetLvl,
          );
          const startCam = p.camera.clone();
          const startTime = performance.now();
          const duration = 680;
          const step = (now: number) => {
            const rawT = Math.min(1, (now - startTime) / duration);
            const eased = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
            const interp = startCam.interpolatedTo(targetCam, eased);
            p.camera.setTo(interp);
            p.onCameraChange();
            drawNow();
            if (rawT < 1) {
              flightAnimRef.current = requestAnimationFrame(step);
            } else {
              flightAnimRef.current = null;
            }
          };
          flightAnimRef.current = requestAnimationFrame(step);
        },
        exportPngDataUrl() {
          drawNow();
          return canvasRef.current?.toDataURL('image/png') ?? '';
        },
        captureThumbnail() {
          const rect = canvasRef.current?.getBoundingClientRect();
          return renderDocumentThumbnail(
            propsRef.current.doc,
            propsRef.current.camera,
            rect?.width ?? 1000,
            rect?.height ?? 700,
            propsRef.current.paperTheme,
          );
        },
        getViewportSize() {
          const rect = canvasRef.current?.getBoundingClientRect();
          return { width: rect?.width ?? 1000, height: rect?.height ?? 700 };
        },
        requestRedraw: scheduleDraw,
        clearSelection() {
          selectedStrokesRef.current.clear();
          selectedShapesRef.current.clear();
          selectionBoxRef.current = null;
          propsRef.current.onSelectionChange(0);
          scheduleDraw();
        },
        deleteSelection() {
          const ok = propsRef.current.doc.removeSelectedItems(
            selectedStrokesRef.current,
            selectedShapesRef.current,
          );
          selectedStrokesRef.current.clear();
          selectedShapesRef.current.clear();
          propsRef.current.onSelectionChange(0);
          scheduleDraw();
          return ok;
        },
      }),
      [drawNow, scheduleDraw],
    );

    // Redraw whenever reactive props, doc, or camera change
    useEffect(() => {
      drawNow();
    }, [
      props.doc,
      props.revision,
      props.cameraTick,
      props.paperTheme,
      props.showGrid,
      props.symmetryMode,
      props.radialAxes,
      props.puckPreview,
      props.guide.mode,
      props.guide.angleDeg,
      props.guide.frenchCurveVariant,
      drawNow,
    ]);

    // Handle resize (window + ResizeObserver) & keyboard pan (Space)
    useEffect(() => {
      const onResize = () => scheduleDraw();
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.code === 'Space' && !isTypingTarget(e.target)) {
          spaceHeldRef.current = true;
        }
      };
      const onKeyUp = (e: KeyboardEvent) => {
        if (e.code === 'Space') spaceHeldRef.current = false;
      };
      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined' && canvasRef.current) {
        ro = new ResizeObserver(() => scheduleDraw());
        ro.observe(canvasRef.current);
      }
      window.addEventListener('resize', onResize);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      return () => {
        ro?.disconnect();
        window.removeEventListener('resize', onResize);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        if (rafIdRef.current !== null) {
          cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
        if (flightAnimRef.current !== null) {
          cancelAnimationFrame(flightAnimRef.current);
          flightAnimRef.current = null;
        }
      };
    }, [scheduleDraw]);

    // Non-passive wheel listener for smooth zoom at cursor
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const fx = e.clientX - rect.left;
        const fy = e.clientY - rect.top;
        const cam = propsRef.current.camera;
        const zoomFactor = Math.exp(-e.deltaY * 0.0018);
        cam.zoomAt(fx, fy, cam.scale * zoomFactor);
        cam.applyLevelTransitions(fx, fy);
        propsRef.current.onCameraChange();
        scheduleDraw();
      };
      canvas.addEventListener('wheel', onWheel, { passive: false });
      return () => canvas.removeEventListener('wheel', onWheel);
    }, [scheduleDraw]);

    const buildWorldStrokes = (
      screenPoints: StrokePoint[],
      viewW: number,
      viewH: number,
    ): StrokeData[] => {
      const p = propsRef.current;
      const groups = mirrorScreenPoints(
        screenPoints,
        p.symmetryMode,
        viewW * 0.5,
        viewH * 0.5,
        p.radialAxes,
      );
      const levelId = p.camera.level.id;
      const worldWidth = p.brushSpec.baseWidthWorld / Math.max(0.0001, p.camera.scale);
      const spec: BrushSpec = {
        ...p.brushSpec,
        baseWidthWorld: worldWidth,
        spacingWorld: p.brushSpec.spacingWorld / Math.max(0.0001, p.camera.scale),
        scatterWorld: p.brushSpec.scatterWorld / Math.max(0.0001, p.camera.scale),
        dashOn: p.brushSpec.dashOn / Math.max(0.0001, p.camera.scale),
        dashOff: p.brushSpec.dashOff / Math.max(0.0001, p.camera.scale),
      };
      return groups.map((pts) => ({
        id: nextUid('stroke'),
        levelId,
        brush: spec,
        points: pts.map((pt) => ({
          x: p.camera.screenToLocalX(pt.x),
          y: p.camera.screenToLocalY(pt.y),
          pressure: pt.pressure,
        })),
      }));
    };

    const pickColorAt = (sx: number, sy: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const px = Math.max(0, Math.min(canvas.width - 1, Math.round(sx * dpr)));
      const py = Math.max(0, Math.min(canvas.height - 1, Math.round(sy * dpr)));
      const data = ctx.getImageData(px, py, 1, 1).data;
      const hex =
        '#' +
        [data[0], data[1], data[2]]
          .map((v) => v.toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase();
      propsRef.current.onColorPicked(hex);
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.setPointerCapture(e.pointerId);
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      activePointersRef.current.set(e.pointerId, { x, y });
      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        pinchLastRef.current = {
          dist: Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
          cx: (pts[0].x + pts[1].x) * 0.5,
          cy: (pts[0].y + pts[1].y) * 0.5,
        };
        liveStrokesRef.current = [];
        pointerModeRef.current = 'IDLE';
        scheduleDraw();
        return;
      }

      const p = propsRef.current;
      lastPointerRef.current = { x, y };
      startPointerRef.current = { x, y };

      // Middle click, right click, Spacebar, or PAN tool -> pan camera
      if (e.button === 1 || e.button === 2 || spaceHeldRef.current || p.activeTool === 'PAN') {
        pointerModeRef.current = 'PAN';
        return;
      }

      if (p.activeTool === 'EYEDROPPER') {
        pickColorAt(x, y);
        return;
      }

      // Check if grabbing active guide center handle
      if (p.guide.mode !== GuideMode.NONE && Math.hypot(x - p.guide.centerX, y - p.guide.centerY) <= 18) {
        pointerModeRef.current = 'GUIDE_DRAG';
        return;
      }

      if (p.activeTool === 'SELECT') {
        if (selectedStrokesRef.current.size > 0 || selectedShapesRef.current.size > 0) {
          pointerModeRef.current = 'MOVE_SEL';
          moveSelAccumRef.current = { dx: 0, dy: 0 };
        } else {
          pointerModeRef.current = 'MARQUEE';
          selectionBoxRef.current = { x0: x, y0: y, x1: x, y1: y };
        }
        scheduleDraw();
        return;
      }

      if (p.activeTool === 'SHAPE') {
        if (p.doc.activeLayer.locked) return;
        pointerModeRef.current = 'SHAPE';
        const lx = p.camera.screenToLocalX(x);
        const ly = p.camera.screenToLocalY(y);
        liveShapeRef.current = {
          id: nextUid('shape'),
          levelId: p.camera.level.id,
          kind: p.shapeKind,
          x0: lx,
          y0: ly,
          x1: lx,
          y1: ly,
          color: p.brushSpec.color,
          strokeWidth: p.brushSpec.baseWidthWorld / Math.max(0.0001, p.camera.scale),
          opacity: p.brushSpec.opacity,
          filled: p.shapeFilled,
        };
        scheduleDraw();
        return;
      }

      // DRAW mode
      if (p.doc.activeLayer.locked) return;
      p.guide.resetPerspectiveStroke();
      const [gx, gy] = p.guide.constrainScreenPoint(x, y, x, y, true);
      const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.72;
      rawScreenPointsRef.current = [{ x: gx, y: gy, pressure }];
      pointerModeRef.current = 'DRAW';
      p.onStrokeActivity?.(true);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { x, y });
      }
      if (activePointersRef.current.size === 2 && pinchLastRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const cx = (pts[0].x + pts[1].x) * 0.5;
        const cy = (pts[0].y + pts[1].y) * 0.5;
        const cam = propsRef.current.camera;
        cam.panBy(cx - pinchLastRef.current.cx, cy - pinchLastRef.current.cy);
        cam.zoomAt(cx, cy, cam.scale * (dist / pinchLastRef.current.dist));
        cam.applyLevelTransitions(cx, cy);
        pinchLastRef.current = { dist, cx, cy };
        propsRef.current.onCameraChange();
        scheduleDraw();
        return;
      }

      const mode = pointerModeRef.current;
      if (mode === 'IDLE') return;
      const p = propsRef.current;
      const dx = x - lastPointerRef.current.x;
      const dy = y - lastPointerRef.current.y;
      lastPointerRef.current = { x, y };

      if (mode === 'PAN') {
        p.camera.panBy(dx, dy);
        p.onCameraChange();
        scheduleDraw();
      } else if (mode === 'GUIDE_DRAG') {
        p.guide.offsetBy(dx, dy);
        scheduleDraw();
      } else if (mode === 'MARQUEE' && selectionBoxRef.current) {
        selectionBoxRef.current.x1 = x;
        selectionBoxRef.current.y1 = y;
        scheduleDraw();
      } else if (mode === 'MOVE_SEL') {
        const ldx = dx / p.camera.scale;
        const ldy = dy / p.camera.scale;
        moveSelAccumRef.current.dx += ldx;
        moveSelAccumRef.current.dy += ldy;
        // Apply live preview translation directly on selected items
        const layer = p.doc.activeLayer;
        for (const s of layer.strokes) {
          if (selectedStrokesRef.current.has(s.id)) {
            for (const pt of s.points) {
              pt.x += ldx;
              pt.y += ldy;
            }
          }
        }
        for (const sh of layer.shapes) {
          if (selectedShapesRef.current.has(sh.id)) {
            sh.x0 += ldx;
            sh.y0 += ldy;
            sh.x1 += ldx;
            sh.y1 += ldy;
          }
        }
        scheduleDraw();
      } else if (mode === 'SHAPE' && liveShapeRef.current) {
        liveShapeRef.current.x1 = p.camera.screenToLocalX(x);
        liveShapeRef.current.y1 = p.camera.screenToLocalY(y);
        scheduleDraw();
      } else if (mode === 'DRAW') {
        const [gx, gy] = p.guide.constrainScreenPoint(
          x,
          y,
          startPointerRef.current.x,
          startPointerRef.current.y,
          false,
        );
        const last = rawScreenPointsRef.current[rawScreenPointsRef.current.length - 1];
        if (!last || Math.hypot(gx - last.x, gy - last.y) >= 1.5) {
          const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.72;
          rawScreenPointsRef.current.push({ x: gx, y: gy, pressure });
          const previewPts =
            p.predictiveLevel > 0
              ? smoothPreview(rawScreenPointsRef.current, p.predictiveLevel)
              : rawScreenPointsRef.current;
          liveStrokesRef.current = buildWorldStrokes(previewPts, rect.width, rect.height);
          scheduleDraw();
        }
      }
    };

    const finishPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchLastRef.current = null;
      }
      const mode = pointerModeRef.current;
      pointerModeRef.current = 'IDLE';
      const p = propsRef.current;
      const rect = canvasRef.current?.getBoundingClientRect();
      const viewW = rect?.width ?? 1000;
      const viewH = rect?.height ?? 700;

      if (mode === 'DRAW') {
        p.onStrokeActivity?.(false);
        const raw = rawScreenPointsRef.current;
        if (raw.length === 1) {
          // Single tap dot
          raw.push({ x: raw[0].x + 0.8, y: raw[0].y + 0.8, pressure: raw[0].pressure });
        }
        if (raw.length >= 2) {
          let finalScreenPts = raw;
          if (p.predictiveLevel > 0 && p.guide.mode === GuideMode.NONE) {
            const res = finalizePredictiveStroke(raw, p.predictiveLevel);
            finalScreenPts = res.points;
            if (res.recognized !== RecognizedShape.FREEHAND) {
              p.onRecognizedShape?.(res.recognized);
            }
          }
          const worldStrokes = buildWorldStrokes(finalScreenPts, viewW, viewH);
          p.doc.commitStrokeGroup(worldStrokes);
        }
        rawScreenPointsRef.current = [];
        liveStrokesRef.current = [];
        scheduleDraw();
      } else if (mode === 'SHAPE' && liveShapeRef.current) {
        p.doc.commitShape(liveShapeRef.current);
        liveShapeRef.current = null;
        scheduleDraw();
      } else if (mode === 'MARQUEE' && selectionBoxRef.current) {
        const { x0, y0, x1, y1 } = selectionBoxRef.current;
        const minX = Math.min(x0, x1);
        const maxX = Math.max(x0, x1);
        const minY = Math.min(y0, y1);
        const maxY = Math.max(y0, y1);
        selectedStrokesRef.current.clear();
        selectedShapesRef.current.clear();

        if (maxX - minX > 4 || maxY - minY > 4) {
          const layer = p.doc.activeLayer;
          for (const s of layer.strokes) {
            const lvl = p.doc.levelTree.byId(s.levelId);
            if (!lvl) continue;
            const [k, tx, ty] = p.camera.transformToDouble(lvl);
            const hit = s.points.some((pt) => {
              const sx = pt.x * k + tx;
              const sy = pt.y * k + ty;
              return sx >= minX && sx <= maxX && sy >= minY && sy <= maxY;
            });
            if (hit) selectedStrokesRef.current.add(s.id);
          }
          for (const sh of layer.shapes) {
            const lvl = p.doc.levelTree.byId(sh.levelId);
            if (!lvl) continue;
            const [k, tx, ty] = p.camera.transformToDouble(lvl);
            const sx0 = sh.x0 * k + tx;
            const sy0 = sh.y0 * k + ty;
            const sx1 = sh.x1 * k + tx;
            const sy1 = sh.y1 * k + ty;
            if (
              Math.max(sx0, sx1) >= minX &&
              Math.min(sx0, sx1) <= maxX &&
              Math.max(sy0, sy1) >= minY &&
              Math.min(sy0, sy1) <= maxY
            ) {
              selectedShapesRef.current.add(sh.id);
            }
          }
        }
        selectionBoxRef.current = null;
        p.onSelectionChange(selectedStrokesRef.current.size + selectedShapesRef.current.size);
        scheduleDraw();
      } else if (mode === 'MOVE_SEL') {
        const { dx, dy } = moveSelAccumRef.current;
        if (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4) {
          // Revert live move then apply through undoable command
          const layer = p.doc.activeLayer;
          for (const s of layer.strokes) {
            if (selectedStrokesRef.current.has(s.id)) {
              for (const pt of s.points) {
                pt.x -= dx;
                pt.y -= dy;
              }
            }
          }
          for (const sh of layer.shapes) {
            if (selectedShapesRef.current.has(sh.id)) {
              sh.x0 -= dx;
              sh.y0 -= dy;
              sh.x1 -= dx;
              sh.y1 -= dy;
            }
          }
          p.doc.translateSelectedItems(
            new Set(selectedStrokesRef.current),
            new Set(selectedShapesRef.current),
            dx,
            dy,
          );
        }
        moveSelAccumRef.current = { dx: 0, dy: 0 };
        scheduleDraw();
      }
    };

    const cursorClass =
      props.activeTool === 'PAN'
        ? 'cursor-grab active:cursor-grabbing'
        : props.activeTool === 'EYEDROPPER'
          ? 'cursor-copy'
          : props.activeTool === 'SELECT'
            ? 'cursor-default'
            : 'cursor-crosshair';

    return (
      <canvas
        ref={canvasRef}
        data-testid="zoomart-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onContextMenu={(e) => e.preventDefault()}
        className={`block w-full h-full touch-none select-none ${cursorClass}`}
      />
    );
  },
);

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  );
}
