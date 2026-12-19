import test from 'node:test';
import assert from 'node:assert/strict';
import { Camera, formatZoomReadout } from './camera';
import { LevelTree, ZOOM_LEVELS } from './zoomLevel';

test('Camera promote and demote preserve exact screen position of focal point', () => {
  const tree = new LevelTree();
  const cam = new Camera(1, 400, 300, tree.root);

  const focalX = 520;
  const focalY = 340;
  const localBeforeX = cam.screenToLocalX(focalX);
  const localBeforeY = cam.screenToLocalY(focalY);

  cam.zoomAt(focalX, focalY, 150);
  const changed = cam.applyLevelTransitions(focalX, focalY);

  assert.equal(changed, true);
  assert.equal(cam.level.depth, 1);
  assert.ok(cam.scale >= 1 && cam.scale < ZOOM_LEVELS.THRESHOLD);

  // Verify the original root point still maps to the exact focal screen coordinate
  const [k, tx, ty] = cam.transformToDouble(tree.root);
  const sxAfter = localBeforeX * k + tx;
  const syAfter = localBeforeY * k + ty;
  assert.ok(Math.abs(sxAfter - focalX) < 1e-4, `Expected ${focalX}, got ${sxAfter}`);
  assert.ok(Math.abs(syAfter - focalY) < 1e-4, `Expected ${focalY}, got ${syAfter}`);

  // Zoom back out below 1x -> demotes cleanly back to root
  cam.zoomAt(focalX, focalY, 0.5);
  const demoted = cam.applyLevelTransitions(focalX, focalY);
  assert.equal(demoted, true);
  assert.equal(cam.level, tree.root);
  assert.ok(Math.abs(cam.localToScreenX(localBeforeX) - focalX) < 1e-3);
  assert.ok(Math.abs(cam.localToScreenY(localBeforeY) - focalY) < 1e-3);
});

test('Deep infinite zoom stays finite and formats scientific readout beyond 10^6x', () => {
  const tree = new LevelTree();
  const cam = new Camera(1, 500, 400, tree.root);

  for (let i = 0; i < 6; i++) {
    cam.zoomAt(500, 400, 120);
    cam.applyLevelTransitions(500, 400);
  }
  assert.equal(cam.level.depth, 6);
  assert.ok(cam.totalLog10Magnification() > 12);
  const readout = formatZoomReadout(cam);
  assert.match(readout, /e12x · level 6/);
});

test('Camera interpolatedTo smoothly traverses across nested levels', () => {
  const tree = new LevelTree();
  const lvl1 = tree.childAt(tree.root, 20, -15);
  const start = new Camera(1, 300, 200, tree.root);
  const end = new Camera(2, 300, 200, lvl1);

  const mid = start.interpolatedTo(end, 0.5);
  assert.ok(Number.isFinite(mid.scale) && mid.scale > 0);
  const midLog = mid.totalLog10Magnification();
  assert.ok(midLog > start.totalLog10Magnification());
  assert.ok(midLog < end.totalLog10Magnification());
});
