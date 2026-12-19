export enum GuideMode {
  NONE = 'NONE',
  STRAIGHT_RULER = 'STRAIGHT_RULER',
  ELLIPSE_GUIDE = 'ELLIPSE_GUIDE',
  FRENCH_CURVE = 'FRENCH_CURVE',
  PERSPECTIVE_GRID = 'PERSPECTIVE_GRID',
}

export const GUIDE_MODE_LABELS: Record<GuideMode, string> = {
  [GuideMode.NONE]: 'Off',
  [GuideMode.STRAIGHT_RULER]: 'Straight Ruler',
  [GuideMode.ELLIPSE_GUIDE]: 'Ellipse Guide',
  [GuideMode.FRENCH_CURVE]: 'French Curve',
  [GuideMode.PERSPECTIVE_GRID]: 'Perspective Grid',
};

export enum SymmetryMode {
  OFF = 'OFF',
  VERTICAL = 'VERTICAL',
  HORIZONTAL = 'HORIZONTAL',
  QUAD = 'QUAD',
  RADIAL = 'RADIAL',
}

export const SYMMETRY_MODE_LABELS: Record<SymmetryMode, string> = {
  [SymmetryMode.OFF]: 'Off',
  [SymmetryMode.VERTICAL]: 'Vertical Mirror',
  [SymmetryMode.HORIZONTAL]: 'Horizontal Mirror',
  [SymmetryMode.QUAD]: '4-Way Mirror',
  [SymmetryMode.RADIAL]: 'Radial Symmetry',
};

export class DrawingGuideState {
  public mode: GuideMode = GuideMode.NONE;
  public centerX = 540;
  public centerY = 450;
  public angleDeg = 0;
  public radiusX = 220;
  public radiusY = 130;
  public perspectiveHorizonY = 380;
  public perspectiveSpreadX = 360;
  public frenchCurveVariant = 0;
  public initialized = false;

  private activeRayOriginX = 0;
  private activeRayOriginY = 0;
  private activeRayDirX = 1;
  private activeRayDirY = 0;
  private hasActivePerspectiveRay = false;

  ensureInitialized(viewW: number, viewH: number): void {
    if (this.initialized || viewW <= 0 || viewH <= 0) return;
    this.centerX = viewW * 0.5;
    this.centerY = viewH * 0.5;
    this.radiusX = Math.min(viewW, viewH) * 0.28;
    this.radiusY = this.radiusX * 0.6;
    this.perspectiveHorizonY = viewH * 0.45;
    this.perspectiveSpreadX = viewW * 0.36;
    this.initialized = true;
  }

  resetPerspectiveStroke(): void {
    this.hasActivePerspectiveRay = false;
  }

  constrainScreenPoint(
    x: number,
    y: number,
    startX: number,
    startY: number,
    isStrokeStart: boolean,
  ): [number, number] {
    switch (this.mode) {
      case GuideMode.NONE:
        return [x, y];
      case GuideMode.STRAIGHT_RULER:
        return this.projectOntoLine(x, y, this.centerX, this.centerY, this.angleDeg);
      case GuideMode.ELLIPSE_GUIDE:
        return this.projectOntoEllipse(x, y);
      case GuideMode.FRENCH_CURVE:
        return this.projectOntoFrenchCurve(x, y);
      case GuideMode.PERSPECTIVE_GRID:
        return this.projectOntoPerspective(x, y, startX, startY, isStrokeStart);
    }
  }

  private projectOntoLine(
    x: number,
    y: number,
    ox: number,
    oy: number,
    deg: number,
  ): [number, number] {
    const rad = (deg * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);
    const t = (x - ox) * dx + (y - oy) * dy;
    return [ox + dx * t, oy + dy * t];
  }

  private projectOntoEllipse(x: number, y: number): [number, number] {
    const rad = (this.angleDeg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const rx = Math.max(16, this.radiusX);
    const ry = Math.max(16, this.radiusY);
    const lx = (x - this.centerX) * c + (y - this.centerY) * s;
    const ly = -(x - this.centerX) * s + (y - this.centerY) * c;
    const theta = Math.atan2(ly / ry, lx / rx);
    const ex = rx * Math.cos(theta);
    const ey = ry * Math.sin(theta);
    return [
      this.centerX + ex * c - ey * s,
      this.centerY + ex * s + ey * c,
    ];
  }

  frenchCurvePoints(samples = 64): Array<[number, number]> {
    const scale = Math.max(100, this.radiusX);
    let pts: Array<[number, number]>;
    const variant = ((this.frenchCurveVariant % 3) + 3) % 3;
    if (variant === 1) {
      pts = [
        [-scale, scale * 0.45],
        [-scale * 0.45, -scale * 0.95],
        [scale * 0.45, -scale * 0.95],
        [scale, scale * 0.45],
      ];
    } else if (variant === 2) {
      pts = [
        [-scale, scale * 0.55],
        [-scale * 0.25, -scale * 0.95],
        [scale * 0.25, scale * 0.95],
        [scale, -scale * 0.55],
      ];
    } else {
      pts = [
        [-scale, scale * 0.5],
        [-scale * 0.85, -scale * 0.9],
        [scale * 0.55, -scale * 0.55],
        [scale, scale * 0.1],
      ];
    }
    const [p0, p1, p2, p3] = pts;
    const rad = (this.angleDeg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const out: Array<[number, number]> = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const inv = 1 - t;
      const lx =
        inv * inv * inv * p0[0] +
        3 * inv * inv * t * p1[0] +
        3 * inv * t * t * p2[0] +
        t * t * t * p3[0];
      const ly =
        inv * inv * inv * p0[1] +
        3 * inv * inv * t * p1[1] +
        3 * inv * t * t * p2[1] +
        t * t * t * p3[1];
      out.push([this.centerX + lx * c - ly * s, this.centerY + lx * s + ly * c]);
    }
    return out;
  }

  private projectOntoFrenchCurve(x: number, y: number): [number, number] {
    const pts = this.frenchCurvePoints(72);
    let bestX = x;
    let bestY = y;
    let bestDistSq = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      const dx = bx - ax;
      const dy = by - ay;
      const lenSq = dx * dx + dy * dy;
      const t =
        lenSq < 1e-6 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lenSq));
      const px = ax + dx * t;
      const py = ay + dy * t;
      const dSq = (x - px) * (x - px) + (y - py) * (y - py);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestX = px;
        bestY = py;
      }
    }
    return [bestX, bestY];
  }

  leftVanishingPoint(): [number, number] {
    return [this.centerX - this.perspectiveSpreadX, this.perspectiveHorizonY];
  }

  rightVanishingPoint(): [number, number] {
    return [this.centerX + this.perspectiveSpreadX, this.perspectiveHorizonY];
  }

  private projectOntoPerspective(
    x: number,
    y: number,
    startX: number,
    startY: number,
    isStrokeStart: boolean,
  ): [number, number] {
    if (isStrokeStart) {
      this.hasActivePerspectiveRay = false;
      this.activeRayOriginX = x;
      this.activeRayOriginY = y;
      return [x, y];
    }
    const moveDx = x - startX;
    const moveDy = y - startY;
    const moveLen = Math.hypot(moveDx, moveDy);
    if (!this.hasActivePerspectiveRay) {
      if (moveLen < 10) return [x, y];
      const mx = moveDx / moveLen;
      const my = moveDy / moveLen;
      const [lvx, lvy] = this.leftVanishingPoint();
      const [rvx, rvy] = this.rightVanishingPoint();
      const candidates: Array<[number, number]> = [[0, 1]];
      const lLen = Math.hypot(lvx - startX, lvy - startY);
      if (lLen > 1) candidates.push([(lvx - startX) / lLen, (lvy - startY) / lLen]);
      const rLen = Math.hypot(rvx - startX, rvy - startY);
      if (rLen > 1) candidates.push([(rvx - startX) / rLen, (rvy - startY) / rLen]);

      let bestDot = -1;
      let bestDir: [number, number] = [0, 1];
      for (const dir of candidates) {
        const dot = Math.abs(mx * dir[0] + my * dir[1]);
        if (dot > bestDot) {
          bestDot = dot;
          bestDir = dir;
        }
      }
      this.activeRayOriginX = startX;
      this.activeRayOriginY = startY;
      this.activeRayDirX = bestDir[0];
      this.activeRayDirY = bestDir[1];
      this.hasActivePerspectiveRay = true;
    }
    const t =
      (x - this.activeRayOriginX) * this.activeRayDirX +
      (y - this.activeRayOriginY) * this.activeRayDirY;
    return [
      this.activeRayOriginX + this.activeRayDirX * t,
      this.activeRayOriginY + this.activeRayDirY * t,
    ];
  }

  offsetBy(dx: number, dy: number): void {
    this.centerX += dx;
    this.centerY += dy;
    this.perspectiveHorizonY += dy;
  }

  rotateBy(deltaDeg: number): void {
    this.angleDeg = ((this.angleDeg + deltaDeg) % 360 + 360) % 360;
  }
}

export function mirrorScreenPoints(
  points: Array<{ x: number; y: number; pressure: number }>,
  mode: SymmetryMode,
  cx: number,
  cy: number,
  radialAxes: number,
): Array<Array<{ x: number; y: number; pressure: number }>> {
  if (mode === SymmetryMode.OFF) return [points];
  if (mode === SymmetryMode.VERTICAL) {
    return [points, points.map((p) => ({ ...p, x: 2 * cx - p.x }))];
  }
  if (mode === SymmetryMode.HORIZONTAL) {
    return [points, points.map((p) => ({ ...p, y: 2 * cy - p.y }))];
  }
  if (mode === SymmetryMode.QUAD) {
    return [
      points,
      points.map((p) => ({ ...p, x: 2 * cx - p.x })),
      points.map((p) => ({ ...p, y: 2 * cy - p.y })),
      points.map((p) => ({ ...p, x: 2 * cx - p.x, y: 2 * cy - p.y })),
    ];
  }
  const axes = Math.max(2, Math.min(16, Math.round(radialAxes)));
  const groups: Array<Array<{ x: number; y: number; pressure: number }>> = [];
  for (let k = 0; k < axes; k++) {
    const theta = (2 * Math.PI * k) / axes;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    groups.push(
      points.map((p) => {
        const dx = p.x - cx;
        const dy = p.y - cy;
        return {
          ...p,
          x: cx + dx * c - dy * s,
          y: cy + dx * s + dy * c,
        };
      }),
    );
  }
  return groups;
}
