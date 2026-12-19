import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILT_IN_PRESETS,
  BrushCategory,
  DYNAMICS_CURVES,
  correspondingEraserFor,
  deserializeBrushPreset,
  evaluateDynamicsCurve,
  getPresetById,
  serializeBrushPreset,
} from './brushes';
import { DrawingGuideState, GuideMode, SymmetryMode, mirrorScreenPoints } from './guides';
import { RecognizedShape, finalizePredictiveStroke } from './predictiveStroke';
import { DrawingDocument, LayerBlend, createInfiniteZoomDemoDocument } from './document';

test('BrushLibraryCatalog has 25 built-in presets and JSON round-trip works', () => {
  assert.equal(BUILT_IN_PRESETS.length, 25);
  const copic = getPresetById('copic_blending_marker');
  assert.ok(copic);
  assert.equal(copic.spec.glazeMode, true);
  assert.equal(copic.category, BrushCategory.MARKERS);

  const roundTrip = deserializeBrushPreset(serializeBrushPreset(copic));
  assert.ok(roundTrip);
  assert.equal(roundTrip.name, copic.name);
  assert.equal(roundTrip.spec.glazeMode, true);
  assert.equal(roundTrip.spec.baseWidthWorld, copic.spec.baseWidthWorld);

  const softBrush = getPresetById('soft_airbrush');
  assert.equal(correspondingEraserFor(softBrush).id, 'soft_kneaded_eraser');
  const pencil = getPresetById('hb_pencil');
  assert.equal(correspondingEraserFor(pencil).id, 'hard_eraser');
});

test('DynamicsCurve evaluates endpoints and nonlinear soft-touch curve accurately', () => {
  assert.equal(evaluateDynamicsCurve(DYNAMICS_CURVES.LINEAR, 0), 0);
  assert.equal(evaluateDynamicsCurve(DYNAMICS_CURVES.LINEAR, 1), 1);
  assert.ok(Math.abs(evaluateDynamicsCurve(DYNAMICS_CURVES.LINEAR, 0.5) - 0.5) < 1e-4);
  assert.ok(evaluateDynamicsCurve(DYNAMICS_CURVES.SOFT_TOUCH, 0.3) > 0.5);
  assert.ok(evaluateDynamicsCurve(DYNAMICS_CURVES.FIRM_PRESS, 0.3) < 0.25);
});

test('DrawingGuideState projects points onto Straight Ruler and Ellipse Guide', () => {
  const guide = new DrawingGuideState();
  guide.centerX = 200;
  guide.centerY = 150;
  guide.angleDeg = 0;
  guide.mode = GuideMode.STRAIGHT_RULER;

  const [rx, ry] = guide.constrainScreenPoint(260, 220, 200, 150, false);
  assert.ok(Math.abs(rx - 260) < 1e-4);
  assert.ok(Math.abs(ry - 150) < 1e-4);

  guide.mode = GuideMode.ELLIPSE_GUIDE;
  guide.radiusX = 100;
  guide.radiusY = 50;
  const [ex, ey] = guide.constrainScreenPoint(400, 150, 400, 150, false);
  assert.ok(Math.abs(ex - 300) < 1e-3);
  assert.ok(Math.abs(ey - 150) < 1e-3);

  const mirrored = mirrorScreenPoints([{ x: 100, y: 50, pressure: 0.5 }], SymmetryMode.RADIAL, 0, 0, 6);
  assert.equal(mirrored.length, 6);
});

test('PredictiveStrokeEngine recognizes straight lines and circles at level >= 2', () => {
  const linePts = Array.from({ length: 16 }, (_, i) => ({
    x: i * 15,
    y: 40 + (i % 2 === 0 ? 1 : -1),
    pressure: 0.7,
  }));
  const lineRes = finalizePredictiveStroke(linePts, 3);
  assert.equal(lineRes.recognized, RecognizedShape.LINE);

  const circlePts = Array.from({ length: 40 }, (_, i) => {
    const a = (2 * Math.PI * i) / 39;
    return { x: 100 + Math.cos(a) * 80, y: 100 + Math.sin(a) * 80, pressure: 0.7 };
  });
  const circleRes = finalizePredictiveStroke(circlePts, 3);
  assert.equal(circleRes.recognized, RecognizedShape.CIRCLE);
});

test('DrawingDocument undo/redo works across layers, blend modes, and demo serialization', () => {
  const doc = createInfiniteZoomDemoDocument();
  assert.equal(doc.levelTree.levelCount(), 3);
  assert.equal(doc.bookmarks.length, 3);

  const added = doc.addLayerAboveActive();
  assert.equal(doc.activeLayer.id, added.id);
  doc.setLayerBlend(doc.activeLayerIndex, LayerBlend.MULTIPLY);
  assert.equal(doc.activeLayer.blend, LayerBlend.MULTIPLY);

  doc.undo();
  assert.equal(doc.activeLayer.blend, LayerBlend.NORMAL);
  doc.undo();
  assert.equal(doc.layers.length, 3);
  doc.redo();
  assert.equal(doc.layers.length, 4);

  const roundTrip = DrawingDocument.deserialize(doc.serialize());
  assert.equal(roundTrip.layers.length, 4);
  assert.equal(roundTrip.levelTree.levelCount(), 3);
});
