export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
  tilt?: number;
  azimuth?: number;
}

export enum RecognizedShape {
  FREEHAND = 'FREEHAND',
  LINE = 'LINE',
  CIRCLE = 'CIRCLE',
  ELLIPSE = 'ELLIPSE',
  ARC = 'ARC',
  TRIANGLE = 'TRIANGLE',
  RECTANGLE = 'RECTANGLE',
  POLYGON = 'POLYGON',
  STAR = 'STAR',
}

export interface PredictiveResult {
  points: StrokePoint[];
  recognized: RecognizedShape;
}

interface Candidate {
  shape: RecognizedShape;
  meanErr: number;
  points: StrokePoint[];
}

export function smoothPreview(points: StrokePoint[], level: number): StrokePoint[] {
  const clamped = Math.max(0, Math.min(5, Math.round(level)));
  if (clamped === 0 || points.length < 3) return points;
  const passes = clamped === 1 ? 1 : clamped <= 3 ? 2 : clamped === 4 ? 3 : 4;
  return laplacianSmooth(points, passes, 0.25 + clamped * 0.06);
}

export function finalizePredictiveStroke(points: StrokePoint[], level: number): PredictiveResult {
  const clamped = Math.max(0, Math.min(5, Math.round(level)));
  if (clamped === 0 || points.length < 4) {
    return { points, recognized: RecognizedShape.FREEHAND };
  }

  if (clamped >= 2) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let pathLen = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
      if (i > 0) {
        pathLen += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
      }
    }
    const diag = Math.hypot(maxX - minX, maxY - minY);
    if (diag >= 1e-3) {
      const line = tryFitLine(points, clamped);
      if (line) return { points: line, recognized: RecognizedShape.LINE };

      const closeDist = Math.hypot(
        points[points.length - 1].x - points[0].x,
        points[points.length - 1].y - points[0].y,
      );
      const isClosed =
        points.length >= 10 &&
        closeDist <= Math.max(diag * (0.24 + clamped * 0.03), pathLen * 0.14) &&
        pathLen > diag * 1.55;

      if (isClosed) {
        const closed = classifyClosedShape(points, clamped, diag);
        if (closed) return closed;
      } else {
        const arc = tryFitArc(points, clamped, diag);
        if (arc) return { points: arc, recognized: RecognizedShape.ARC };
      }
    }
  }

  const smoothed = laplacianSmooth(points, clamped + 1, 0.3 + clamped * 0.05);
  return { points: smoothed, recognized: RecognizedShape.FREEHAND };
}

function laplacianSmooth(pts: StrokePoint[], passes: number, weight: number): StrokePoint[] {
  let cur = pts;
  const w = Math.max(0.05, Math.min(0.65, weight));
  for (let pass = 0; pass < passes; pass++) {
    if (cur.length < 3) return cur;
    const next: StrokePoint[] = [cur[0]];
    for (let i = 1; i < cur.length - 1; i++) {
      const prev = cur[i - 1];
      const p = cur[i];
      const nxt = cur[i + 1];
      const mx = 0.5 * (prev.x + nxt.x);
      const my = 0.5 * (prev.y + nxt.y);
      const mp = 0.5 * (prev.pressure + nxt.pressure);
      next.push({
        ...p,
        x: p.x + (mx - p.x) * w,
        y: p.y + (my - p.y) * w,
        pressure: p.pressure + (mp - p.pressure) * (w * 0.5),
      });
    }
    next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

function tryFitLine(pts: StrokePoint[], level: number): StrokePoint[] | null {
  const a = pts[0];
  const b = pts[pts.length - 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) return null;

  let pathLen = 0;
  for (let i = 1; i < pts.length; i++) {
    pathLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  if (pathLen > len * (1.06 + level * 0.025)) return null;

  const maxAllowedDev = len * (0.025 + level * 0.012);
  let maxDev = 0;
  for (const p of pts) {
    const cross = Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
    if (cross > maxDev) maxDev = cross;
  }
  if (maxDev > maxAllowedDev) return null;

  const count = Math.max(8, Math.min(32, pts.length));
  const out: StrokePoint[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const src = pts[Math.min(pts.length - 1, Math.floor(t * (pts.length - 1)))];
    out.push({ ...src, x: a.x + dx * t, y: a.y + dy * t });
  }
  return out;
}

function tryFitArc(pts: StrokePoint[], level: number, diag: number): StrokePoint[] | null {
  if (pts.length < 8) return null;
  const openSampled = resampleOpen(pts, 16);
  if (openSampled.length >= 5) {
    let maxTurn = 0;
    for (let i = 1; i < openSampled.length - 1; i++) {
      maxTurn = Math.max(maxTurn, turningAngleDeg(openSampled[i - 1], openSampled[i], openSampled[i + 1]));
    }
    if (maxTurn > 55) return null;
  }
  const p1 = pts[0];
  const p2 = pts[Math.floor(pts.length / 2)];
  const p3 = pts[pts.length - 1];
  const d = 2 * (p1.x * (p2.y - p3.y) + p2.x * (p3.y - p1.y) + p3.x * (p1.y - p2.y));
  if (Math.abs(d) < 1e-4) return null;
  const p1Sq = p1.x * p1.x + p1.y * p1.y;
  const p2Sq = p2.x * p2.x + p2.y * p2.y;
  const p3Sq = p3.x * p3.x + p3.y * p3.y;
  const cx = (p1Sq * (p2.y - p3.y) + p2Sq * (p3.y - p1.y) + p3Sq * (p1.y - p2.y)) / d;
  const cy = (p1Sq * (p3.x - p2.x) + p2Sq * (p1.x - p3.x) + p3Sq * (p2.x - p1.x)) / d;
  const radius = Math.hypot(p1.x - cx, p1.y - cy);
  const chord = Math.hypot(p3.x - p1.x, p3.y - p1.y);
  if (!Number.isFinite(radius) || radius < chord * 0.45 || radius > chord * 6 || radius < diag * 0.2) {
    return null;
  }

  let sumErr = 0;
  let maxErr = 0;
  for (const p of pts) {
    const err = Math.abs(Math.hypot(p.x - cx, p.y - cy) - radius) / radius;
    sumErr += err;
    if (err > maxErr) maxErr = err;
  }
  const meanErr = sumErr / pts.length;
  if (meanErr > 0.045 + level * 0.012 || maxErr > 0.14 + level * 0.025) return null;

  const a1 = Math.atan2(p1.y - cy, p1.x - cx);
  const a2 = Math.atan2(p2.y - cy, p2.x - cx);
  const a3 = Math.atan2(p3.y - cy, p3.x - cx);
  const d12 = normAngleDelta(a1, a2);
  const d23 = normAngleDelta(a2, a3);
  if (d12 * d23 <= 0) return null;
  const totalSweep = d12 + d23;
  if (Math.abs(totalSweep) < 0.35 || Math.abs(totalSweep) > Math.PI * 1.65) return null;

  const count = Math.max(16, Math.min(48, pts.length));
  const out: StrokePoint[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const ang = a1 + totalSweep * t;
    const src = pts[Math.min(pts.length - 1, Math.floor(t * (pts.length - 1)))];
    out.push({ ...src, x: cx + radius * Math.cos(ang), y: cy + radius * Math.sin(ang) });
  }
  return out;
}

function classifyClosedShape(
  rawPts: StrokePoint[],
  level: number,
  diag: number,
): PredictiveResult | null {
  const closedRaw = [...rawPts];
  if (Math.hypot(rawPts[rawPts.length - 1].x - rawPts[0].x, rawPts[rawPts.length - 1].y - rawPts[0].y) > 1e-3) {
    closedRaw.push(rawPts[0]);
  }
  const loop = resampleOpen(closedRaw, 97).slice(0, -1);
  if (loop.length < 24) return null;

  let cx = 0;
  let cy = 0;
  for (const p of loop) {
    cx += p.x;
    cy += p.y;
  }
  cx /= loop.length;
  cy /= loop.length;

  let avgR = 0;
  let angleSweep = 0;
  let prevAng = Math.atan2(loop[0].y - cy, loop[0].x - cx);
  for (let i = 0; i < loop.length; i++) {
    const dx = loop[i].x - cx;
    const dy = loop[i].y - cy;
    avgR += Math.hypot(dx, dy);
    if (i > 0) {
      const ang = Math.atan2(dy, dx);
      angleSweep += normAngleDelta(prevAng, ang);
      prevAng = ang;
    }
  }
  angleSweep += normAngleDelta(prevAng, Math.atan2(loop[0].y - cy, loop[0].x - cx));
  avgR /= loop.length;
  if (avgR < 1e-3) return null;

  const avgPressure = Math.max(
    0.05,
    Math.min(1, rawPts.reduce((acc, p) => acc + p.pressure, 0) / rawPts.length),
  );
  const dir = angleSweep >= 0 ? 1 : -1;

  if (Math.abs(angleSweep) < Math.PI * 1.45 || Math.abs(angleSweep) > Math.PI * 2.55) {
    return null;
  }

  const starCandidate = tryFitOutlineStar(loop, level, cx, cy, dir, avgPressure);
  if (starCandidate) {
    return { points: starCandidate.points, recognized: RecognizedShape.STAR };
  }

  const ellipseCandidate = tryFitEllipseOrCircle(loop, rawPts, level, cx, cy, angleSweep, avgPressure);
  const polyCandidate = tryFitPolygon(
    loop,
    level,
    diag,
    cx,
    cy,
    avgR,
    dir,
    avgPressure,
    ellipseCandidate?.meanErr ?? null,
  );

  if (polyCandidate) {
    if (!ellipseCandidate) {
      return { points: polyCandidate.points, recognized: polyCandidate.shape };
    }
    const preferPoly =
      polyCandidate.shape === RecognizedShape.TRIANGLE ||
      polyCandidate.shape === RecognizedShape.RECTANGLE
        ? polyCandidate.meanErr <= ellipseCandidate.meanErr * 1.15
        : polyCandidate.meanErr < ellipseCandidate.meanErr * 0.78;
    if (preferPoly) {
      return { points: polyCandidate.points, recognized: polyCandidate.shape };
    }
  }

  return ellipseCandidate
    ? { points: ellipseCandidate.points, recognized: ellipseCandidate.shape }
    : null;
}

function tryFitOutlineStar(
  loop: StrokePoint[],
  level: number,
  cx: number,
  cy: number,
  dir: number,
  avgPressure: number,
): Candidate | null {
  const n = loop.length;
  const radii = loop.map((p) => Math.hypot(p.x - cx, p.y - cy));
  const smoothR = radii.map((_, i) => 0.25 * radii[(i - 1 + n) % n] + 0.5 * radii[i] + 0.25 * radii[(i + 1) % n]);

  const extrema: Array<[number, boolean]> = [];
  for (let i = 0; i < n; i++) {
    const v = smoothR[i];
    let isPeak = true;
    let isValley = true;
    for (let k = 1; k <= 3; k++) {
      const prev = smoothR[(i - k + n) % n];
      const next = smoothR[(i + k) % n];
      if (v < prev || v <= next) isPeak = false;
      if (v > prev || v >= next) isValley = false;
    }
    if (isPeak) extrema.push([i, true]);
    else if (isValley) extrema.push([i, false]);
  }

  const merged: Array<[number, boolean]> = [];
  for (const ex of extrema) {
    if (merged.length === 0 || merged[merged.length - 1][1] !== ex[1]) {
      merged.push(ex);
    } else {
      const prevIdx = merged[merged.length - 1][0];
      const replace = ex[1] ? smoothR[ex[0]] > smoothR[prevIdx] : smoothR[ex[0]] < smoothR[prevIdx];
      if (replace) merged[merged.length - 1] = ex;
    }
  }
  if (merged.length >= 2 && merged[0][1] === merged[merged.length - 1][1]) {
    const first = merged[0];
    const last = merged[merged.length - 1];
    const keepLast = first[1] ? smoothR[last[0]] > smoothR[first[0]] : smoothR[last[0]] < smoothR[first[0]];
    if (keepLast) merged[0] = last;
    merged.pop();
  }

  if (merged.length !== 10) return null;
  const peaks = merged.filter((m) => m[1]).map((m) => m[0]);
  const valleys = merged.filter((m) => !m[1]).map((m) => m[0]);
  if (peaks.length !== 5 || valleys.length !== 5) return null;

  const meanOuter = peaks.reduce((a, idx) => a + radii[idx], 0) / 5;
  const meanInner = valleys.reduce((a, idx) => a + radii[idx], 0) / 5;
  if (meanOuter < 1e-3) return null;
  const ratio = meanInner / meanOuter;
  if (ratio < 0.22 || ratio > 0.76) return null;

  const detectedVerts = merged.map(([idx]) => loop[idx]);
  const rawMeanErr = meanClosedPolylineError(loop, detectedVerts) / meanOuter;
  if (rawMeanErr > 0.065 + level * 0.012) return null;

  let sumSin = 0;
  let sumCos = 0;
  const step = (2 * Math.PI) / 5;
  peaks.forEach((pIdx, k) => {
    const a = Math.atan2(loop[pIdx].y - cy, loop[pIdx].x - cx);
    const phase = a - dir * k * step;
    sumCos += Math.cos(phase);
    sumSin += Math.sin(phase);
  });
  const baseAngle = Math.atan2(sumSin, sumCos);
  const snapped: StrokePoint[] = [];
  for (let k = 0; k < 10; k++) {
    const r = k % 2 === 0 ? meanOuter : meanInner;
    const ang = baseAngle + dir * ((k * Math.PI) / 5);
    snapped.push({ x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang), pressure: avgPressure });
  }
  return {
    shape: RecognizedShape.STAR,
    meanErr: rawMeanErr,
    points: densifyClosedPolygon(snapped, 6, avgPressure),
  };
}

function tryFitPolygon(
  loop: StrokePoint[],
  level: number,
  diag: number,
  cx: number,
  cy: number,
  avgR: number,
  dir: number,
  avgPressure: number,
  ellipseMeanErr: number | null,
): Candidate | null {
  let anchorIdx = 0;
  let bestDist = -1;
  for (let i = 0; i < loop.length; i++) {
    const d = Math.hypot(loop[i].x - cx, loop[i].y - cy);
    if (d > bestDist) {
      bestDist = d;
      anchorIdx = i;
    }
  }
  const anchored: StrokePoint[] = [];
  for (let i = 0; i < loop.length; i++) {
    anchored.push(loop[(anchorIdx + i) % loop.length]);
  }
  anchored.push(anchored[0]);

  const eps = diag * (0.04 + Math.max(0, level - 2) * 0.006);
  const simplified = rdpOpen(anchored, eps).slice(0, -1);
  const verts = pruneClosedVertices(simplified, 24, diag * 0.1);
  const k = verts.length;
  if (k < 3 || k > 6) return null;

  let sign = 0;
  for (let i = 0; i < k; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % k];
    const c = verts[(i + 2) % k];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    const s = cross >= 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return null;
  }

  const polyMeanErr = meanClosedPolylineError(loop, verts) / avgR;
  if (k === 3) {
    if (polyMeanErr > 0.065 + level * 0.012) return null;
    return {
      shape: RecognizedShape.TRIANGLE,
      meanErr: polyMeanErr,
      points: densifyClosedPolygon(verts, 12, avgPressure),
    };
  }
  if (k === 4) {
    const maxCornerDev = 30 + level * 4;
    for (let i = 0; i < 4; i++) {
      const turn = turningAngleDeg(verts[(i + 3) % 4], verts[i], verts[(i + 1) % 4]);
      if (Math.abs(turn - 90) > maxCornerDev) return null;
    }
    const snappedRect = fitOrientedRectangle(loop, verts, level, dir, avgPressure);
    if (!snappedRect) return null;
    const rectErr = meanClosedPolylineError(loop, snappedRect) / avgR;
    if (rectErr > 0.068 + level * 0.012) return null;
    return {
      shape: RecognizedShape.RECTANGLE,
      meanErr: rectErr,
      points: densifyClosedPolygon(snappedRect, 12, avgPressure),
    };
  }
  if (polyMeanErr > 0.048 + level * 0.008) return null;
  if (ellipseMeanErr !== null && polyMeanErr >= ellipseMeanErr * 0.78) return null;
  return {
    shape: RecognizedShape.POLYGON,
    meanErr: polyMeanErr,
    points: densifyClosedPolygon(verts, 10, avgPressure),
  };
}

function fitOrientedRectangle(
  loop: StrokePoint[],
  verts: StrokePoint[],
  level: number,
  dir: number,
  avgPressure: number,
): StrokePoint[] | null {
  let sumSin4 = 0;
  let sumCos4 = 0;
  for (let i = 0; i < 4; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % 4];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    sumCos4 += len * Math.cos(4 * ang);
    sumSin4 += len * Math.sin(4 * ang);
  }
  let theta = 0.25 * Math.atan2(sumSin4, sumCos4);
  const halfPi = Math.PI / 2;
  const mod90 = ((theta % halfPi) + halfPi) % halfPi;
  if (Math.min(mod90, halfPi - mod90) < (12 * Math.PI) / 180) theta = 0;

  const c = Math.cos(theta);
  const s = Math.sin(theta);
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const p of loop) {
    const u = p.x * c + p.y * s;
    const v = -p.x * s + p.y * c;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  let w = maxU - minU;
  let h = maxV - minV;
  if (w < 1e-3 || h < 1e-3) return null;
  const uc = 0.5 * (minU + maxU);
  const vc = 0.5 * (minV + maxV);
  if (Math.abs(w - h) / Math.max(w, h) < 0.14 + Math.max(0, level - 2) * 0.015) {
    const side = 0.5 * (w + h);
    w = side;
    h = side;
  }
  const hw = 0.5 * w;
  const hh = 0.5 * h;
  const toWorld = (u: number, v: number): StrokePoint => ({
    x: u * c - v * s,
    y: u * s + v * c,
    pressure: avgPressure,
  });
  const corners = [
    toWorld(uc - hw, vc - hh),
    toWorld(uc + hw, vc - hh),
    toWorld(uc + hw, vc + hh),
    toWorld(uc - hw, vc + hh),
  ];
  let bestStart = 0;
  let bestD = Infinity;
  for (let i = 0; i < 4; i++) {
    const d = Math.hypot(corners[i].x - loop[0].x, corners[i].y - loop[0].y);
    if (d < bestD) {
      bestD = d;
      bestStart = i;
    }
  }
  const step = dir >= 0 ? 1 : 3;
  return [0, 1, 2, 3].map((idx) => corners[(bestStart + idx * step) % 4]);
}

function tryFitEllipseOrCircle(
  loop: StrokePoint[],
  rawPts: StrokePoint[],
  level: number,
  cx: number,
  cy: number,
  angleSweep: number,
  avgPressure: number,
): Candidate | null {
  let cxx = 0;
  let cyy = 0;
  let cxy = 0;
  for (const p of loop) {
    const dx = p.x - cx;
    const dy = p.y - cy;
    cxx += dx * dx;
    cyy += dy * dy;
    cxy += dx * dy;
  }
  let phi = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
  const tolAng = (12 * Math.PI) / 180;
  if (Math.abs(phi) < tolAng || Math.abs(Math.abs(phi) - Math.PI / 2) < tolAng) phi = 0;

  const c = Math.cos(phi);
  const s = Math.sin(phi);
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const p of loop) {
    const u = (p.x - cx) * c + (p.y - cy) * s;
    const v = -(p.x - cx) * s + (p.y - cy) * c;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  const rx = 0.5 * (maxU - minU);
  const ry = 0.5 * (maxV - minV);
  const avgR = 0.5 * (rx + ry);
  if (rx < 1e-3 || ry < 1e-3 || avgR < 1e-3) return null;

  const uCenter = 0.5 * (minU + maxU);
  const vCenter = 0.5 * (minV + maxV);
  const fitCx = cx + uCenter * c - vCenter * s;
  const fitCy = cy + uCenter * s + vCenter * c;

  let sumErr = 0;
  let maxErr = 0;
  for (const p of loop) {
    const u = (p.x - fitCx) * c + (p.y - fitCy) * s;
    const v = -(p.x - fitCx) * s + (p.y - fitCy) * c;
    const err = Math.abs(Math.hypot(u / rx, v / ry) - 1);
    sumErr += err;
    if (err > maxErr) maxErr = err;
  }
  const meanErr = sumErr / loop.length;
  if (meanErr > 0.055 + Math.max(0, level - 2) * 0.018 || maxErr > 0.14 + Math.max(0, level - 2) * 0.032) {
    return null;
  }

  const isCircle = Math.abs(rx - ry) / Math.max(rx, ry) < 0.12 + Math.max(0, level - 2) * 0.025;
  const finalRx = isCircle ? avgR : rx;
  const finalRy = isCircle ? avgR : ry;
  const finalPhi = isCircle ? 0 : phi;
  const fc = Math.cos(finalPhi);
  const fs = Math.sin(finalPhi);
  const u0 = (rawPts[0].x - fitCx) * fc + (rawPts[0].y - fitCy) * fs;
  const v0 = -(rawPts[0].x - fitCx) * fs + (rawPts[0].y - fitCy) * fc;
  const startAngle = Math.atan2(v0 / finalRy, u0 / finalRx);
  const dir = angleSweep >= 0 ? 1 : -1;
  const samples = 64;
  const out: StrokePoint[] = [];
  for (let i = 0; i <= samples; i++) {
    const theta = startAngle + dir * ((2 * Math.PI * i) / samples);
    const lu = finalRx * Math.cos(theta);
    const lv = finalRy * Math.sin(theta);
    out.push({
      x: fitCx + lu * fc - lv * fs,
      y: fitCy + lu * fs + lv * fc,
      pressure: avgPressure,
    });
  }
  return {
    shape: isCircle ? RecognizedShape.CIRCLE : RecognizedShape.ELLIPSE,
    meanErr,
    points: out,
  };
}

function resampleOpen(pts: StrokePoint[], count: number): StrokePoint[] {
  if (pts.length <= 2 || count <= 2) return pts;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  const total = cum[cum.length - 1];
  if (total < 1e-4) return pts;
  const out: StrokePoint[] = [];
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const target = (total * k) / (count - 1);
    while (seg < pts.length - 2 && cum[seg + 1] < target) seg++;
    const segLen = Math.max(1e-6, cum[seg + 1] - cum[seg]);
    const t = Math.max(0, Math.min(1, (target - cum[seg]) / segLen));
    const a = pts[seg];
    const b = pts[seg + 1];
    out.push({
      ...a,
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      pressure: a.pressure + (b.pressure - a.pressure) * t,
    });
  }
  return out;
}

function rdpOpen(pts: StrokePoint[], eps: number): StrokePoint[] {
  if (pts.length < 3) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  let maxDist = -1;
  let maxIdx = -1;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = pointToSegmentDist(pts[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > eps && maxIdx > 0) {
    const left = rdpOpen(pts.slice(0, maxIdx + 1), eps);
    const right = rdpOpen(pts.slice(maxIdx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function pruneClosedVertices(
  pts: StrokePoint[],
  minTurnDeg: number,
  minEdgeLen: number,
): StrokePoint[] {
  const cur = [...pts];
  let changed = true;
  while (changed && cur.length > 3) {
    changed = false;
    for (let i = 0; i < cur.length; i++) {
      const prev = cur[(i - 1 + cur.length) % cur.length];
      const p = cur[i];
      const next = cur[(i + 1) % cur.length];
      if (Math.hypot(next.x - p.x, next.y - p.y) < minEdgeLen || turningAngleDeg(prev, p, next) < minTurnDeg) {
        cur.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return cur;
}

function densifyClosedPolygon(
  verts: StrokePoint[],
  samplesPerEdge: number,
  pressure: number,
): StrokePoint[] {
  if (verts.length === 0) return [];
  const steps = Math.max(2, samplesPerEdge);
  const out: StrokePoint[] = [];
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, pressure });
    }
  }
  out.push({ ...out[0] });
  return out;
}

function meanClosedPolylineError(pts: StrokePoint[], verts: StrokePoint[]): number {
  if (pts.length === 0 || verts.length < 2) return Infinity;
  let sum = 0;
  for (const p of pts) sum += distToClosedPolyline(p, verts);
  return sum / pts.length;
}

function distToClosedPolyline(p: StrokePoint, verts: StrokePoint[]): number {
  let best = Infinity;
  for (let i = 0; i < verts.length; i++) {
    const d = pointToSegmentDist(p, verts[i], verts[(i + 1) % verts.length]);
    if (d < best) best = d;
  }
  return best;
}

function pointToSegmentDist(p: StrokePoint, a: StrokePoint, b: StrokePoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

function turningAngleDeg(a: StrokePoint, b: StrokePoint, c: StrokePoint): number {
  const ux = b.x - a.x;
  const uy = b.y - a.y;
  const vx = c.x - b.x;
  const vy = c.y - b.y;
  const lenU = Math.hypot(ux, uy);
  const lenV = Math.hypot(vx, vy);
  if (lenU < 1e-5 || lenV < 1e-5) return 0;
  const dot = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lenU * lenV)));
  return (Math.acos(dot) * 180) / Math.PI;
}

function normAngleDelta(from: number, to: number): number {
  let delta = to - from;
  while (delta > Math.PI) delta -= 2 * Math.PI;
  while (delta < -Math.PI) delta += 2 * Math.PI;
  return delta;
}
