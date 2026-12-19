import React, { useState } from 'react';
import {
  IconExport,
  IconEye,
  IconEyeOff,
  IconPencil,
  IconRuler,
  IconSave,
  IconSelect,
  IconZoomIn,
} from './AtelierIcons';

export type LagoonWedgeId = 'file' | 'edit' | 'brush' | 'guides' | 'view' | 'ui';

interface LagoonMenuProps {
  mirrored: boolean;
  uiHidden: boolean;
  onToggleUiHidden: () => void;
  onAction: (action: string) => void;
}

const WEDGES: Array<{
  id: LagoonWedgeId;
  label: string;
  angleDeg: number; // angle along quarter-circle from top (82°) down to right (8°)
  items: Array<{ id: string; label: string }>;
}> = [
  {
    id: 'file',
    label: 'File',
    angleDeg: 81,
    items: [
      { id: 'save_project', label: 'Save to Your Studio' },
      { id: 'export_png', label: 'Export PNG' },
      { id: 'load_demo', label: 'Load Orbital Cosmos Demo' },
      { id: 'new_canvas', label: 'Start New Canvas' },
      { id: 'go_home', label: 'Title Screen' },
    ],
  },
  {
    id: 'edit',
    label: 'Edit',
    angleDeg: 67,
    items: [
      { id: 'undo', label: 'Undo' },
      { id: 'redo', label: 'Redo' },
      { id: 'tool_select', label: 'Select / Transform' },
      { id: 'tool_shapes', label: 'Parametric Shapes' },
      { id: 'clear_layer', label: 'Clear Active Layer' },
    ],
  },
  {
    id: 'brush',
    label: 'Brush',
    angleDeg: 53,
    items: [
      { id: 'open_brush_studio', label: 'Custom Brush Studio' },
      { id: 'open_color_picker', label: 'Color Editor' },
      { id: 'tool_eyedropper', label: 'Eyedropper' },
      { id: 'toggle_eraser', label: 'Toggle Eraser' },
    ],
  },
  {
    id: 'guides',
    label: 'Guides',
    angleDeg: 39,
    items: [
      { id: 'open_guides', label: 'Drawing Guides & Symmetry' },
      { id: 'guide_ruler', label: 'Straight Ruler' },
      { id: 'guide_ellipse', label: 'Ellipse Guide' },
      { id: 'guide_perspective', label: 'Perspective Grid' },
      { id: 'cycle_symmetry', label: 'Cycle Symmetry Mode' },
    ],
  },
  {
    id: 'view',
    label: 'View',
    angleDeg: 25,
    items: [
      { id: 'open_pins', label: 'Zoom Pins / Bookmarks' },
      { id: 'zoom_in', label: 'Zoom In (2×)' },
      { id: 'zoom_out', label: 'Zoom Out (0.5×)' },
      { id: 'reset_zoom', label: 'Reset Infinite Zoom' },
      { id: 'fit_screen', label: 'Fit to Screen' },
    ],
  },
  {
    id: 'ui',
    label: 'UI',
    angleDeg: 11,
    items: [],
  },
];

function renderWedgeIcon(id: LagoonWedgeId, uiHidden: boolean) {
  switch (id) {
    case 'file':
      return <IconSave size={14} color="#4EDCE6" />;
    case 'edit':
      return <IconSelect size={14} color="#4EDCE6" />;
    case 'brush':
      return <IconPencil size={14} color="#4EDCE6" />;
    case 'guides':
      return <IconRuler size={14} color="#4EDCE6" />;
    case 'view':
      return <IconZoomIn size={14} color="#4EDCE6" />;
    case 'ui':
      return uiHidden ? <IconEye size={14} color="#F3CF7A" /> : <IconEyeOff size={14} color="#4EDCE6" />;
  }
}

export const LagoonMenu: React.FC<LagoonMenuProps> = ({
  mirrored,
  uiHidden,
  onToggleUiHidden,
  onAction,
}) => {
  const [openWedge, setOpenWedge] = useState<LagoonWedgeId | null>(null);
  const [hovered, setHovered] = useState<LagoonWedgeId | null>(null);

  const activeWedgeObj = WEDGES.find((w) => w.id === openWedge);

  return (
    <div
      data-testid="lagoon-menu"
      className={`pointer-events-none fixed bottom-0 z-30 ${mirrored ? 'right-0' : 'left-0'}`}
    >
      {/* Floating Submenu Popover */}
      {activeWedgeObj && activeWedgeObj.items.length > 0 && (
        <div
          role="menu"
          aria-label={`${activeWedgeObj.label} Lagoon Menu`}
          className={`pointer-events-auto atelier-enamel rounded-xl p-1.5 w-56 mb-2 absolute bottom-[148px] ${
            mirrored ? 'right-3' : 'left-3'
          }`}
        >
          <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-[#D9A441]/30 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#F3CF7A]">
              {activeWedgeObj.label}
            </span>
            <button
              type="button"
              aria-label="Close Lagoon submenu"
              onClick={() => setOpenWedge(null)}
              className="text-xs text-[#C7BBA6] hover:text-[#F3E7D2] px-1.5 py-0.5 rounded"
            >
              ✕
            </button>
          </div>
          <div className="flex flex-col gap-0.5">
            {activeWedgeObj.items.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenWedge(null);
                  onAction(item.id);
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg text-[13px] text-[#F3E7D2] hover:bg-[#C8652B]/70 hover:text-white transition flex items-center justify-between"
              >
                <span>{item.label}</span>
                {item.id === 'export_png' && <IconExport size={14} color="#4EDCE6" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quarter-Circle Astrolabe Lagoon Dial */}
      <div
        className={`relative w-[156px] h-[156px] pointer-events-none ${
          mirrored ? '-scale-x-100' : ''
        }`}
      >
        {/* Ornate Astrolabe Trim Backdrop */}
        <img
          src="/assets/hud_lagoon_astrolabe_trim.webp"
          alt=""
          draggable={false}
          className="pointer-events-none absolute bottom-0 left-0 w-[144px] h-[144px] object-contain opacity-95 drop-shadow-[0_6px_18px_rgba(5,13,16,0.75)]"
        />

        {/* SVG Quarter-Circle Interactive Wedge Ring */}
        <svg
          viewBox="0 0 156 156"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <path
            d="M 0 156 L 0 24 A 132 132 0 0 1 132 156 Z"
            fill="rgba(10, 33, 38, 0.72)"
            stroke="#D9A441"
            strokeWidth="1.5"
          />
          {WEDGES.map((w, idx) => {
            const a1 = ((90 - idx * 15) * Math.PI) / 180;
            const a2 = ((90 - (idx + 1) * 15) * Math.PI) / 180;
            const rOuter = 130;
            const rInner = 46;
            const x1 = Math.cos(a1) * rOuter;
            const y1 = 156 - Math.sin(a1) * rOuter;
            const x2 = Math.cos(a2) * rOuter;
            const y2 = 156 - Math.sin(a2) * rOuter;
            const x3 = Math.cos(a2) * rInner;
            const y3 = 156 - Math.sin(a2) * rInner;
            const x4 = Math.cos(a1) * rInner;
            const y4 = 156 - Math.sin(a1) * rInner;
            const isActive = openWedge === w.id || hovered === w.id || (w.id === 'ui' && uiHidden);
            return (
              <path
                key={w.id}
                d={`M ${x4} ${y4} L ${x1} ${y1} A ${rOuter} ${rOuter} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 0 0 ${x4} ${y4} Z`}
                fill={isActive ? 'rgba(200, 101, 43, 0.72)' : 'rgba(14, 45, 51, 0.48)'}
                stroke="rgba(217, 164, 65, 0.55)"
                strokeWidth="1"
              />
            );
          })}
          {/* Inner brass hub */}
          <path
            d="M 0 156 L 0 110 A 46 46 0 0 1 46 156 Z"
            fill="#0A2126"
            stroke="#D9A441"
            strokeWidth="1.5"
          />
        </svg>

        {/* Accessible Clickable Buttons positioned along the 6 radial sectors */}
        {WEDGES.map((w) => {
          const rad = (w.angleDeg * Math.PI) / 180;
          const r = 96;
          const cx = Math.cos(rad) * r;
          const cy = 156 - Math.sin(rad) * r;
          const isActive = openWedge === w.id || (w.id === 'ui' && uiHidden);
          return (
            <button
              key={w.id}
              type="button"
              aria-label={`Lagoon ${w.label}`}
              aria-expanded={openWedge === w.id}
              title={w.label}
              onMouseEnter={() => setHovered(w.id)}
              onMouseLeave={() => setHovered(null)}
              onClick={(e) => {
                e.stopPropagation();
                if (w.id === 'ui') {
                  setOpenWedge(null);
                  onToggleUiHidden();
                } else {
                  setOpenWedge((prev) => (prev === w.id ? null : w.id));
                }
              }}
              style={{
                left: `${cx - 14}px`,
                top: `${cy - 14}px`,
              }}
              className={`pointer-events-auto absolute w-7 h-7 rounded-full flex items-center justify-center transition ${
                mirrored ? '-scale-x-100' : ''
              } ${
                isActive
                  ? 'bg-[#C8652B] ring-1 ring-[#F3CF7A] scale-105'
                  : 'bg-[#0A2126]/85 hover:bg-[#16424A] ring-1 ring-[#D9A441]/55'
              }`}
            >
              {renderWedgeIcon(w.id, uiHidden)}
            </button>
          );
        })}

        {/* Corner Hub Button: Quick Hide/Show Tools */}
        <button
          type="button"
          aria-label={uiHidden ? 'Show all floating palettes' : 'Hide floating palettes'}
          title={uiHidden ? 'Show HUD' : 'Hide HUD'}
          onClick={(e) => {
            e.stopPropagation();
            setOpenWedge(null);
            onToggleUiHidden();
          }}
          className={`pointer-events-auto absolute bottom-1.5 left-1.5 w-8 h-8 rounded-full flex items-center justify-center bg-[#0E2D33] border border-[#D9A441] hover:border-[#F3CF7A] ${
            mirrored ? '-scale-x-100' : ''
          }`}
        >
          <span className="text-[9px] font-bold text-[#F3CF7A]">{uiHidden ? 'ON' : 'UI'}</span>
        </button>
      </div>
    </div>
  );
};
