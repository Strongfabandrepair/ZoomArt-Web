import { LevelTree, ZOOM_LEVELS, ZoomLevel } from './zoomLevel';

export interface RelativeLevelTransform {
  scale: number;
  originX: number;
  originY: number;
  screenOffsetX: number;
  screenOffsetY: number;
  isValid: boolean;
}

export class Camera {
  public static readonly MIN_SCALE = 0.05;
  public static readonly MIN_LOCAL_SCALE = 0.02;
  public static readonly OVERSHOOT_SCALE = 10_000;

  public scale: number;
  public transX: number;
  public transY: number;
  public level: ZoomLevel;
  public lastLimitHit: 'DEPTH' | 'LEVELS' | null = null;

  constructor(
    scale = 1,
    transX = 0,
    transY = 0,
    level: ZoomLevel = new LevelTree().root,
  ) {
    this.scale = scale;
    this.transX = transX;
    this.transY = transY;
    this.level = level;
  }

  localToScreenX(localX: number): number {
    return localX * this.scale + this.transX;
  }

  localToScreenY(localY: number): number {
    return localY * this.scale + this.transY;
  }

  screenToLocalX(screenX: number): number {
    return (screenX - this.transX) / this.scale;
  }

  screenToLocalY(screenY: number): number {
    return (screenY - this.transY) / this.scale;
  }

  panBy(dxScreen: number, dyScreen: number): void {
    this.transX += dxScreen;
    this.transY += dyScreen;
  }

  zoomAt(fx: number, fy: number, newScale: number): void {
    const minS = this.level.isRoot ? Camera.MIN_SCALE : Camera.MIN_LOCAL_SCALE;
    const clamped = Math.max(minS, Math.min(Camera.OVERSHOOT_SCALE, newScale));
    const ratio = clamped / this.scale;
    this.transX = fx - (fx - this.transX) * ratio;
    this.transY = fy - (fy - this.transY) * ratio;
    this.scale = clamped;
  }

  /**
   * Promotes/demotes after a zoom so localScale stays within [1, 100) while
   * keeping every point at its exact screen coordinates across level hops.
   */
  applyLevelTransitions(focusScreenX: number, focusScreenY: number): boolean {
    this.lastLimitHit = null;
    let changed = false;
    while (this.scale >= ZOOM_LEVELS.THRESHOLD) {
      if (this.level.depth >= ZOOM_LEVELS.MAX_DEPTH) {
        this.lastLimitHit = 'DEPTH';
        this.zoomAt(focusScreenX, focusScreenY, Math.min(this.scale, ZOOM_LEVELS.THRESHOLD * 0.999));
        break;
      }
      const lx = this.screenToLocalX(focusScreenX);
      const ly = this.screenToLocalY(focusScreenY);
      const existing = this.level.tree.existingChildAt(this.level, lx, ly);
      if (!existing && this.level.tree.levelCount() >= ZOOM_LEVELS.MAX_LEVELS) {
        this.lastLimitHit = 'LEVELS';
        this.zoomAt(focusScreenX, focusScreenY, Math.min(this.scale, ZOOM_LEVELS.THRESHOLD * 0.999));
        break;
      }
      this.promote(focusScreenX, focusScreenY);
      changed = true;
    }
    while (this.scale < 1 && !this.level.isRoot) {
      this.demote();
      changed = true;
    }
    return changed;
  }

  promote(focusScreenX: number, focusScreenY: number): void {
    const parent = this.level;
    const lx = this.screenToLocalX(focusScreenX);
    const ly = this.screenToLocalY(focusScreenY);
    const child = parent.tree.childAt(parent, lx, ly);
    const sL = this.scale;
    const newScale = sL / child.scaleToParent;
    const newTransX = child.originX * sL + this.transX;
    const newTransY = child.originY * sL + this.transY;
    this.level = child;
    this.scale = newScale;
    this.transX = newTransX;
    this.transY = newTransY;
  }

  demote(): void {
    const parent = this.level.parent;
    if (!parent) return;
    const child = this.level;
    const newScale = this.scale * child.scaleToParent;
    const newTransX = this.transX - child.originX * newScale;
    const newTransY = this.transY - child.originY * newScale;
    this.level = parent;
    this.scale = newScale;
    this.transX = newTransX;
    this.transY = newTransY;
  }

  visibleLocalRect(screenWidth: number, screenHeight: number): [number, number, number, number] {
    return [
      this.screenToLocalX(0),
      this.screenToLocalY(0),
      this.screenToLocalX(screenWidth),
      this.screenToLocalY(screenHeight),
    ];
  }

  localToRoot(lvl: ZoomLevel, x: number, y: number): [number, number] {
    let vx = x;
    let vy = y;
    let cur: ZoomLevel = lvl;
    while (cur.parent) {
      vx = cur.originX + vx / cur.scaleToParent;
      vy = cur.originY + vy / cur.scaleToParent;
      cur = cur.parent;
    }
    return [vx, vy];
  }

  rootToLocal(lvl: ZoomLevel, rootX: number, rootY: number): [number, number] {
    const chain: ZoomLevel[] = [];
    let cur: ZoomLevel | null = lvl;
    while (cur) {
      chain.push(cur);
      cur = cur.parent;
    }
    let vx = rootX;
    let vy = rootY;
    for (let i = chain.length - 2; i >= 0; i--) {
      const node = chain[i];
      vx = (vx - node.originX) * node.scaleToParent;
      vy = (vy - node.originY) * node.scaleToParent;
    }
    return [vx, vy];
  }

  rootMagnification(): number {
    return this.scale * this.level.chainScaleProduct();
  }

  totalLog10Magnification(): number {
    return Math.log10(Math.max(this.scale, 1e-30)) + this.level.log10Magnification();
  }

  /**
   * Exact double-precision affine [k, tx, ty] mapping target's local coordinates
   * to screen pixels: screenX = localX * k + tx, screenY = localY * k + ty.
   */
  transformToDouble(target: ZoomLevel): [number, number, number] {
    if (target === this.level) {
      return [this.scale, this.transX, this.transY];
    }
    const ancestors = new Set<ZoomLevel>();
    let a: ZoomLevel | null = this.level;
    while (a) {
      ancestors.add(a);
      a = a.parent;
    }
    const targetPath: ZoomLevel[] = [];
    let common: ZoomLevel | null = target;
    while (common && !ancestors.has(common)) {
      targetPath.push(common);
      common = common.parent;
    }
    if (!common) return [NaN, NaN, NaN];

    let k = this.scale;
    let x = this.transX;
    let y = this.transY;
    let node: ZoomLevel = this.level;
    while (node !== common) {
      k *= node.scaleToParent;
      if (!Number.isFinite(k)) return [NaN, NaN, NaN];
      x -= node.originX * k;
      y -= node.originY * k;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return [NaN, NaN, NaN];
      node = node.parent!;
    }
    for (let i = targetPath.length - 1; i >= 0; i--) {
      const child = targetPath[i];
      x += child.originX * k;
      y += child.originY * k;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return [NaN, NaN, NaN];
      k /= child.scaleToParent;
      if (!Number.isFinite(k)) return [NaN, NaN, NaN];
      if (k <= 0) return [0, x, y];
    }
    return [k, x, y];
  }

  relativeTransformTo(
    target: ZoomLevel,
    viewWidth: number,
    viewHeight: number,
  ): RelativeLevelTransform {
    const [k, tx, ty] = this.transformToDouble(target);
    if (!Number.isFinite(k) || k <= 0 || !Number.isFinite(tx) || !Number.isFinite(ty)) {
      return {
        scale: NaN,
        originX: 0,
        originY: 0,
        screenOffsetX: 0,
        screenOffsetY: 0,
        isValid: false,
      };
    }
    const cx = viewWidth * 0.5;
    const cy = viewHeight * 0.5;
    return {
      scale: k,
      originX: (cx - tx) / k,
      originY: (cy - ty) / k,
      screenOffsetX: cx,
      screenOffsetY: cy,
      isValid: true,
    };
  }

  clone(): Camera {
    return new Camera(this.scale, this.transX, this.transY, this.level);
  }

  setTo(other: Camera): void {
    this.scale = other.scale;
    this.transX = other.transX;
    this.transY = other.transY;
    this.level = other.level;
  }

  /**
   * Smooth logarithmic zoom flight interpolation between this camera and [other].
   */
  interpolatedTo(other: Camera, t: number): Camera {
    const c = Math.max(0, Math.min(1, t));
    if (c <= 0) return this.clone();
    if (c >= 1) return other.clone();
    if (other.level === this.level) {
      const ratio = other.scale / this.scale;
      return new Camera(
        this.scale * Math.pow(ratio, c),
        this.transX + (other.transX - this.transX) * c,
        this.transY + (other.transY - this.transY) * c,
        this.level,
      );
    }
    if (other.level.tree !== this.level.tree) {
      return c < 0.5 ? this.clone() : other.clone();
    }

    const path = this.flightPathTo(other.level);
    const logFrom = Math.log(this.scale) + this.level.log10Magnification() * Math.LN10;
    const logTo = Math.log(other.scale) + other.level.log10Magnification() * Math.LN10;
    const logMag = logFrom + (logTo - logFrom) * c;

    let best = this.level;
    let bestScore = Infinity;
    const lnThresh = Math.log(ZOOM_LEVELS.THRESHOLD);
    const lnMid = Math.log(10);
    for (const node of path) {
      const localLog = logMag - node.log10Magnification() * Math.LN10;
      const score = localLog >= 0 && localLog < lnThresh ? 0 : Math.abs(localLog - lnMid);
      if (score < bestScore) {
        bestScore = score;
        best = node;
      }
    }

    const common = path.reduce((min, n) => (n.depth < min.depth ? n : min), path[0]);
    const toCommon = (cam: Camera, isX: boolean): number => {
      let v = -(isX ? cam.transX : cam.transY) / cam.scale;
      let node = cam.level;
      while (node !== common && node.parent) {
        v = v / node.scaleToParent + (isX ? node.originX : node.originY);
        node = node.parent;
      }
      return v;
    };
    const fromCommon = (val: number, target: ZoomLevel, isX: boolean): number => {
      const down: ZoomLevel[] = [];
      let cur: ZoomLevel | null = target;
      while (cur && cur !== common) {
        down.push(cur);
        cur = cur.parent;
      }
      let v = val;
      for (let i = down.length - 1; i >= 0; i--) {
        const node = down[i];
        v = (v - (isX ? node.originX : node.originY)) * node.scaleToParent;
      }
      return v;
    };

    const nextScale = Math.exp(logMag - best.log10Magnification() * Math.LN10);
    const cxCommon = toCommon(this, true) + (toCommon(other, true) - toCommon(this, true)) * c;
    const cyCommon = toCommon(this, false) + (toCommon(other, false) - toCommon(this, false)) * c;
    const lx = fromCommon(cxCommon, best, true);
    const ly = fromCommon(cyCommon, best, false);
    return new Camera(nextScale, -lx * nextScale, -ly * nextScale, best);
  }

  private flightPathTo(target: ZoomLevel): ZoomLevel[] {
    const targetChain = new Set<ZoomLevel>();
    let t: ZoomLevel | null = target;
    while (t) {
      targetChain.add(t);
      t = t.parent;
    }
    const path: ZoomLevel[] = [];
    let l: ZoomLevel | null = this.level;
    while (l && !targetChain.has(l)) {
      path.push(l);
      l = l.parent;
    }
    if (l) path.push(l);
    const down: ZoomLevel[] = [];
    let d: ZoomLevel | null = target;
    while (d && d !== l) {
      down.push(d);
      d = d.parent;
    }
    for (let i = down.length - 1; i >= 0; i--) path.push(down[i]);
    return path.length > 0 ? path : [this.level];
  }
}

export function formatZoomReadout(camera: Camera): string {
  const depth = camera.level.depth;
  const log10 = camera.totalLog10Magnification();
  let scaleLabel: string;
  if (log10 >= 6) {
    const exp = Math.floor(log10);
    const mantissa = Math.pow(10, log10 - exp);
    scaleLabel = `${mantissa.toFixed(1)}e${exp}x`;
  } else {
    const mag = camera.rootMagnification();
    if (mag >= 1000) {
      scaleLabel = `${(mag / 1000).toFixed(1)}kx`;
    } else if (mag >= 10) {
      scaleLabel = `${Math.round(mag)}x`;
    } else {
      scaleLabel = `${mag.toFixed(1)}x`;
    }
  }
  return `${scaleLabel} · level ${depth}`;
}
