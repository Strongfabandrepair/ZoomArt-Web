export const ZOOM_LEVELS = {
  ROOT_ID: 0,
  THRESHOLD: 100,
  CHILD_ORIGIN_TOLERANCE: 1,
  MAX_DEPTH: 512,
  MAX_LEVELS: 4096,
} as const;

export interface SerializedZoomLevel {
  id: number;
  parentId: number | null;
  originX: number;
  originY: number;
  scaleToParent: number;
}

/**
 * A float-safe local coordinate frame in ZoomArt's nested infinite-zoom tree.
 * Local (0, 0) sits at (originX, originY) in its parent frame; one local unit
 * equals 1 / scaleToParent parent units (100x magnification per level).
 */
export class ZoomLevel {
  public parent: ZoomLevel | null = null;
  public readonly children: ZoomLevel[] = [];
  public cachedDepth = 0;

  constructor(
    public readonly id: number,
    public originX: number,
    public originY: number,
    public readonly scaleToParent: number,
    public readonly tree: LevelTree,
  ) {}

  get isRoot(): boolean {
    return this.parent === null;
  }

  get depth(): number {
    if (this.parent === null) return 0;
    if (this.cachedDepth > 0) return this.cachedDepth;
    let d = 0;
    let cur: ZoomLevel | null = this;
    while (cur?.parent) {
      d++;
      cur = cur.parent;
    }
    this.cachedDepth = d;
    return d;
  }

  toParentX(x: number): number {
    return this.originX + x / this.scaleToParent;
  }

  toParentY(y: number): number {
    return this.originY + y / this.scaleToParent;
  }

  fromParentX(px: number): number {
    return (px - this.originX) * this.scaleToParent;
  }

  fromParentY(py: number): number {
    return (py - this.originY) * this.scaleToParent;
  }

  chainScaleProduct(): number {
    let p = 1;
    let cur: ZoomLevel | null = this;
    while (cur) {
      p *= cur.scaleToParent;
      cur = cur.parent;
    }
    return p;
  }

  log10Magnification(): number {
    let sum = 0;
    let cur: ZoomLevel | null = this;
    while (cur) {
      if (cur.scaleToParent > 0 && Number.isFinite(cur.scaleToParent)) {
        sum += Math.log10(cur.scaleToParent);
      }
      cur = cur.parent;
    }
    return sum;
  }

  toString(): string {
    return `ZoomLevel#${this.id}(d${this.depth})`;
  }
}

export class LevelTree {
  public readonly root: ZoomLevel;
  private readonly byIdMap = new Map<number, ZoomLevel>();
  private readonly ordered: ZoomLevel[] = [];
  private nextId = 1;

  constructor() {
    this.root = new ZoomLevel(ZOOM_LEVELS.ROOT_ID, 0, 0, 1, this);
    this.byIdMap.set(this.root.id, this.root);
    this.ordered.push(this.root);
  }

  byId(id: number): ZoomLevel | undefined {
    return this.byIdMap.get(id);
  }

  allLevels(): ZoomLevel[] {
    return [...this.ordered];
  }

  levelCount(): number {
    return this.ordered.length;
  }

  existingChildAt(
    parent: ZoomLevel,
    x: number,
    y: number,
    tolerance: number = ZOOM_LEVELS.CHILD_ORIGIN_TOLERANCE,
  ): ZoomLevel | null {
    for (const c of parent.children) {
      if (Math.abs(c.originX - x) <= tolerance && Math.abs(c.originY - y) <= tolerance) {
        return c;
      }
    }
    return null;
  }

  childAt(
    parent: ZoomLevel,
    x: number,
    y: number,
    tolerance: number = ZOOM_LEVELS.CHILD_ORIGIN_TOLERANCE,
  ): ZoomLevel {
    const existing = this.existingChildAt(parent, x, y, tolerance);
    if (existing) return existing;
    const child = new ZoomLevel(this.nextId++, x, y, ZOOM_LEVELS.THRESHOLD, this);
    this.attachInternal(child, parent);
    return child;
  }

  attach(
    id: number,
    parentId: number,
    originX: number,
    originY: number,
    scaleToParent: number,
  ): ZoomLevel {
    if (id === this.root.id || this.byIdMap.has(id)) {
      return this.byIdMap.get(id) ?? this.root;
    }
    const parent = this.byIdMap.get(parentId) ?? this.root;
    const level = new ZoomLevel(id, originX, originY, scaleToParent, this);
    this.attachInternal(level, parent);
    if (id >= this.nextId) this.nextId = id + 1;
    return level;
  }

  clear(): void {
    this.root.children.length = 0;
    this.byIdMap.clear();
    this.byIdMap.set(this.root.id, this.root);
    this.ordered.length = 0;
    this.ordered.push(this.root);
    this.nextId = 1;
  }

  serialize(): SerializedZoomLevel[] {
    return this.ordered.map((lvl) => ({
      id: lvl.id,
      parentId: lvl.parent ? lvl.parent.id : null,
      originX: lvl.originX,
      originY: lvl.originY,
      scaleToParent: lvl.scaleToParent,
    }));
  }

  static deserialize(items: SerializedZoomLevel[]): LevelTree {
    const tree = new LevelTree();
    for (const item of items) {
      if (item.id === ZOOM_LEVELS.ROOT_ID || item.parentId === null) continue;
      tree.attach(item.id, item.parentId, item.originX, item.originY, item.scaleToParent);
    }
    return tree;
  }

  private attachInternal(level: ZoomLevel, parent: ZoomLevel): void {
    level.parent = parent;
    level.cachedDepth = parent.depth + 1;
    parent.children.push(level);
    this.byIdMap.set(level.id, level);
    this.ordered.push(level);
    if (level.id >= this.nextId) this.nextId = level.id + 1;
  }
}
