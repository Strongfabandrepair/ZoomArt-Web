import React, { useRef, useState } from 'react';
import { IconErase, IconPencil, IconSparkle } from './AtelierIcons';

interface BrushPuckProps {
  brushSize: number;
  opacity: number;
  color: string;
  isEraser: boolean;
  onChangeSize: (size: number) => void;
  onChangeOpacity: (opacity: number) => void;
  onChangeColor: (hex: string) => void;
  onCenterTap: () => void;
  onOpenColorPicker: () => void;
  onPreviewChange: (preview: { radiusPx: number; opacity: number; color: string } | null) => void;
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export const BrushPuck: React.FC<BrushPuckProps> = ({
  brushSize,
  opacity,
  color,
  isEraser,
  onChangeSize,
  onChangeOpacity,
  onChangeColor,
  onCenterTap,
  onOpenColorPicker,
  onPreviewChange,
}) => {
  const [puckMode, setPuckMode] = useState<'brush' | 'color'>('brush');
  const [hue, setHue] = useState(28);
  const [sat, setSat] = useState(82);
  const [light, setLight] = useState(54);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{
    type: 'scrub' | 'move' | null;
    startX: number;
    startY: number;
    initSize: number;
    initOpacity: number;
    initOffX: number;
    initOffY: number;
    initHue: number;
    initLight: number;
    moved: boolean;
  }>({
    type: null,
    startX: 0,
    startY: 0,
    initSize: brushSize,
    initOpacity: opacity,
    initOffX: 0,
    initOffY: 0,
    initHue: 28,
    initLight: 54,
    moved: false,
  });

  const sizePct = Math.min(1, Math.max(0.04, Math.log(Math.max(1, brushSize)) / Math.log(160)));
  const opacityPct = Math.min(1, Math.max(0.05, opacity));
  const outerCircum = 2 * Math.PI * 44;
  const innerCircum = 2 * Math.PI * 35;

  const onScrubDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      type: 'scrub',
      startX: e.clientX,
      startY: e.clientY,
      initSize: brushSize,
      initOpacity: opacity,
      initOffX: offset.x,
      initOffY: offset.y,
      initHue: hue,
      initLight: light,
      moved: false,
    };
  };

  const onMoveDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      type: 'move',
      startX: e.clientX,
      startY: e.clientY,
      initSize: brushSize,
      initOpacity: opacity,
      initOffX: offset.x,
      initOffY: offset.y,
      initHue: hue,
      initLight: light,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d.type) return;
    e.stopPropagation();
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 5) d.moved = true;

    if (d.type === 'move') {
      const nextX = Math.max(-window.innerWidth + 160, Math.min(20, d.initOffX + dx));
      const nextY = Math.max(-40, Math.min(window.innerHeight - 200, d.initOffY + dy));
      setOffset({ x: nextX, y: nextY });
      return;
    }

    if (!d.moved) return;

    if (puckMode === 'brush') {
      if (Math.abs(dx) >= Math.abs(dy)) {
        const nextSize = Math.max(1, Math.min(160, Math.round(d.initSize * Math.exp(dx * 0.012) * 10) / 10));
        onChangeSize(nextSize);
        onPreviewChange({ radiusPx: nextSize * 0.5, opacity, color });
      } else {
        const nextOp = Math.max(0.05, Math.min(1, d.initOpacity - dy * 0.005));
        onChangeOpacity(Math.round(nextOp * 100) / 100);
        onPreviewChange({ radiusPx: brushSize * 0.5, opacity: nextOp, color });
      }
    } else {
      const nextHue = ((d.initHue + dx * 1.4) % 360 + 360) % 360;
      const nextLight = Math.max(12, Math.min(88, d.initLight - dy * 0.35));
      setHue(nextHue);
      setLight(nextLight);
      const hex = hslToHex(nextHue, sat, nextLight);
      onChangeColor(hex);
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d.type) return;
    e.stopPropagation();
    const wasScrub = d.type === 'scrub';
    const wasTap = !d.moved;
    dragRef.current.type = null;
    onPreviewChange(null);
    if (wasScrub && wasTap) {
      onCenterTap();
    }
  };

  return (
    <div
      data-testid="brush-puck"
      style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      className="pointer-events-auto relative w-[132px] h-[132px] select-none touch-none drop-shadow-[0_10px_22px_rgba(5,13,16,0.65)]"
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {/* Ornate ZoomArt Medallion Bezel */}
      <img
        src="/assets/hud_puck_medallion_bezel.webp"
        alt=""
        draggable={false}
        className="pointer-events-none absolute inset-0 w-full h-full object-contain"
      />

      {/* Interactive Dual-Ring Scrub Core */}
      <div
        role="button"
        tabIndex={0}
        aria-label={
          puckMode === 'brush'
            ? `Brush Puck: ${Math.round(brushSize)}px, ${Math.round(opacity * 100)}% opacity. Drag horizontally for size, vertically for opacity, click to toggle eraser.`
            : 'Color Puck: Drag horizontally for hue, vertically for lightness.'
        }
        onPointerDown={onScrubDown}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onCenterTap();
          }
        }}
        className="absolute inset-[14px] rounded-full cursor-grab active:cursor-grabbing flex items-center justify-center"
      >
        <svg viewBox="0 0 104 104" className="w-full h-full">
          {/* Dark Enamel Dial Plate */}
          <circle cx="52" cy="52" r="46" fill="#0A2126" fillOpacity="0.92" />
          {/* Outer Track */}
          <circle cx="52" cy="52" r="44" fill="none" stroke="rgba(217,164,65,0.22)" strokeWidth="4.5" />
          {/* Outer Ring: Brushed Gold Size Arc (or Hue Ring in Color mode) */}
          <circle
            cx="52"
            cy="52"
            r="44"
            fill="none"
            stroke={puckMode === 'brush' ? '#D9A441' : color}
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray={`${outerCircum * (puckMode === 'brush' ? sizePct : 1)} ${outerCircum}`}
            transform="rotate(-90 52 52)"
          />
          {/* Inner Track */}
          <circle cx="52" cy="52" r="35" fill="none" stroke="rgba(78,220,230,0.18)" strokeWidth="3.5" />
          {/* Inner Ring: Luminous Cyan Opacity Arc */}
          <circle
            cx="52"
            cy="52"
            r="35"
            fill="none"
            stroke="#4EDCE6"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={`${innerCircum * opacityPct} ${innerCircum}`}
            transform="rotate(-90 52 52)"
          />
        </svg>

        {/* Center Live Readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
          {puckMode === 'brush' ? (
            <>
              <span className="text-[12px] font-semibold text-[#F3E7D2] tracking-tight">
                {brushSize < 10 ? brushSize.toFixed(1) : Math.round(brushSize)}px
              </span>
              <span className="text-[10px] font-medium text-[#4EDCE6]">
                {Math.round(opacity * 100)}%
              </span>
              {isEraser && (
                <span className="mt-0.5 text-[8px] uppercase tracking-wider text-[#F09446] font-bold">
                  Eraser
                </span>
              )}
            </>
          ) : (
            <>
              <span
                className="w-6 h-6 rounded-full border border-[#F3CF7A] shadow-inner"
                style={{ backgroundColor: color }}
              />
              <span className="mt-0.5 text-[9px] font-mono text-[#F3E7D2]">{color}</span>
            </>
          )}
        </div>
      </div>

      {/* Corner Socket 1 (Top-Left): Switch Brush Puck / Color Puck */}
      <button
        type="button"
        aria-label={puckMode === 'brush' ? 'Switch to Color Puck' : 'Switch to Brush Puck'}
        title={puckMode === 'brush' ? 'Switch to Color Puck' : 'Switch to Brush Puck'}
        onClick={(e) => {
          e.stopPropagation();
          setPuckMode((m) => (m === 'brush' ? 'color' : 'brush'));
        }}
        className="absolute top-[7px] left-[7px] w-7 h-7 rounded-full bg-[#0A2126]/90 border border-[#D9A441]/80 flex items-center justify-center hover:border-[#F3CF7A] active:scale-95 transition"
      >
        {puckMode === 'brush' ? (
          <span
            className="w-3.5 h-3.5 rounded-full border border-[#F3CF7A]"
            style={{ backgroundColor: color }}
          />
        ) : (
          <IconPencil size={13} color="#4EDCE6" />
        )}
      </button>

      {/* Corner Socket 2 (Top-Right): Drag to Reposition Puck */}
      <button
        type="button"
        aria-label="Drag to move Brush Puck"
        title="Drag to move Brush Puck"
        onPointerDown={onMoveDown}
        className="absolute top-[7px] right-[7px] w-7 h-7 rounded-full bg-[#0A2126]/90 border border-[#D9A441]/80 flex items-center justify-center cursor-move hover:border-[#F3CF7A] transition"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#4EDCE6" strokeWidth="2" aria-hidden="true">
          <path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />
        </svg>
      </button>

      {/* Corner Socket 3 (Bottom-Right): Open Color Editor */}
      <button
        type="button"
        aria-label="Open Color Editor"
        title="Color Editor"
        onClick={(e) => {
          e.stopPropagation();
          onOpenColorPicker();
        }}
        className="absolute bottom-[7px] right-[7px] w-7 h-7 rounded-full bg-[#0A2126]/90 border border-[#D9A441]/80 flex items-center justify-center hover:border-[#F3CF7A] active:scale-95 transition"
      >
        {isEraser ? <IconErase size={13} color="#F09446" /> : <IconSparkle size={13} color="#4EDCE6" />}
      </button>
    </div>
  );
};
