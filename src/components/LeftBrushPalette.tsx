import React from 'react';
import {
  BRUSH_CATEGORY_META,
  BrushCategory,
  BrushPreset,
  getPresetsByCategory,
} from '../engine/brushes';
import {
  IconClose,
  IconErase,
  IconMarker,
  IconPaint,
  IconPencil,
  IconSmudge,
  IconSparkle,
} from './AtelierIcons';

interface LeftBrushPaletteProps {
  activePreset: BrushPreset;
  customPresets: BrushPreset[];
  activeColor: string;
  openDrawerCategory: BrushCategory | null;
  onToggleDrawer: (cat: BrushCategory | null) => void;
  onSelectPreset: (preset: BrushPreset) => void;
  onOpenBrushStudio: () => void;
  onOpenColorPicker: () => void;
  onToggleEraser: () => void;
}

const SLOTS: Array<{
  category: BrushCategory;
  label: string;
  renderIcon: (active: boolean) => React.ReactNode;
}> = [
  {
    category: BrushCategory.PENCILS,
    label: 'Pencil',
    renderIcon: (active) => <IconPencil size={19} color={active ? '#F3CF7A' : '#4EDCE6'} />,
  },
  {
    category: BrushCategory.MARKERS,
    label: 'Copic',
    renderIcon: (active) => <IconMarker size={19} color={active ? '#F3CF7A' : '#4EDCE6'} />,
  },
  {
    category: BrushCategory.AIRBRUSH_PAINT,
    label: 'Paint',
    renderIcon: (active) => <IconPaint size={19} color={active ? '#F3CF7A' : '#4EDCE6'} />,
  },
  {
    category: BrushCategory.SMUDGE_ERASE,
    label: 'Smudge',
    renderIcon: (active) => <IconSmudge size={19} color={active ? '#F3CF7A' : '#4EDCE6'} />,
  },
];

export const LeftBrushPalette: React.FC<LeftBrushPaletteProps> = ({
  activePreset,
  customPresets,
  activeColor,
  openDrawerCategory,
  onToggleDrawer,
  onSelectPreset,
  onOpenBrushStudio,
  onOpenColorPicker,
  onToggleEraser,
}) => {
  const drawerPresets = openDrawerCategory
    ? getPresetsByCategory(openDrawerCategory, customPresets)
    : [];

  return (
    <div className="pointer-events-none flex items-start gap-2.5">
      {/* Vertical Quick-Slot Strip (matches ref_canvas_hud.JPG) */}
      <nav
        aria-label="Brush Palette"
        data-testid="left-brush-palette"
        className="pointer-events-auto atelier-enamel rounded-2xl p-1.5 flex flex-col items-center gap-1.5 w-[64px]"
      >
        {/* Top Brass Diamond Grip Stud */}
        <div
          aria-hidden="true"
          className="w-2.5 h-2.5 rotate-45 bg-gradient-to-br from-[#FCE4A6] via-[#D9A441] to-[#8C5E2A] border border-[#5C3A16] my-0.5"
        />

        {SLOTS.map((slot) => {
          const isActiveCategory =
            activePreset.category === slot.category || openDrawerCategory === slot.category;
          return (
            <button
              key={slot.category}
              type="button"
              aria-label={`${slot.label} brushes`}
              aria-expanded={openDrawerCategory === slot.category}
              onClick={() =>
                onToggleDrawer(openDrawerCategory === slot.category ? null : slot.category)
              }
              className={`w-[50px] min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 transition active:scale-95 ${
                isActiveCategory ? 'atelier-active-copper text-[#FCE4A6]' : 'atelier-well text-[#F3E7D2] hover:border-[#D9A441]/75'
              }`}
            >
              {slot.renderIcon(isActiveCategory)}
              <span className="text-[10px] font-medium leading-none tracking-tight">
                {slot.label}
              </span>
            </button>
          );
        })}

        {/* Custom Brush Studio Button */}
        <button
          type="button"
          aria-label="Open Custom Brush Studio"
          onClick={onOpenBrushStudio}
          className="w-[50px] min-h-[48px] rounded-xl atelier-well flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[#F3E7D2] hover:border-[#D9A441]/75 transition active:scale-95"
        >
          <IconSparkle size={18} color="#4EDCE6" />
          <span className="text-[10px] font-medium leading-none">Studio</span>
        </button>

        <div className="w-8 h-px bg-[#D9A441]/35 my-0.5" />

        {/* Live Color Swatch Ring */}
        <button
          type="button"
          aria-label={`Active color ${activeColor}, open Color Picker`}
          title={`Color: ${activeColor}`}
          onClick={onOpenColorPicker}
          className="w-10 h-10 rounded-full p-[3px] border-2 border-[#D9A441] bg-[#0A2126] shadow-inner hover:border-[#FCE4A6] transition active:scale-95 flex items-center justify-center"
        >
          <span
            className="w-full h-full rounded-full border border-black/30"
            style={{ backgroundColor: activeColor }}
          />
        </button>

        {/* Quick Eraser / Colorless Blender Toggle */}
        <button
          type="button"
          aria-label={activePreset.spec.erase ? 'Return to Brush' : 'Switch to Eraser'}
          title={activePreset.spec.erase ? 'Return to Brush' : 'Toggle Eraser'}
          onClick={onToggleEraser}
          className={`w-[50px] min-h-[42px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition active:scale-95 ${
            activePreset.spec.erase
              ? 'atelier-active-copper text-[#FCE4A6]'
              : 'atelier-well text-[#4EDCE6] hover:border-[#D9A441]/75'
          }`}
        >
          <IconErase size={17} color={activePreset.spec.erase ? '#FCE4A6' : '#4EDCE6'} />
          <span className="text-[9px] font-medium leading-none">Erase</span>
        </button>
      </nav>

      {/* Expandable Categorized Brush Library Drawer */}
      {openDrawerCategory && (
        <section
          aria-label={`${BRUSH_CATEGORY_META[openDrawerCategory].displayName} Library`}
          data-testid="brush-library-drawer"
          className="pointer-events-auto atelier-enamel rounded-2xl w-[284px] max-h-[72vh] flex flex-col overflow-hidden"
        >
          <header className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#D9A441]/35 bg-[#0A2126]/60">
            <div>
              <h2 className="text-[13px] font-semibold text-[#F3CF7A] leading-tight">
                {BRUSH_CATEGORY_META[openDrawerCategory].displayName}
              </h2>
              <p className="text-[11px] text-[#C7BBA6]">
                {drawerPresets.length} presets available
              </p>
            </div>
            <button
              type="button"
              aria-label="Close Brush Library"
              onClick={() => onToggleDrawer(null)}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#16424A] transition"
            >
              <IconClose size={16} color="#4EDCE6" />
            </button>
          </header>

          {/* Category Quick-Tabs */}
          <div className="flex gap-1 px-2.5 pt-2 pb-1.5 border-b border-[#D9A441]/20 overflow-x-auto">
            {[
              BrushCategory.PENCILS,
              BrushCategory.MARKERS,
              BrushCategory.AIRBRUSH_PAINT,
              BrushCategory.SMUDGE_ERASE,
              BrushCategory.CUSTOM,
            ].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onToggleDrawer(cat)}
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition ${
                  openDrawerCategory === cat
                    ? 'bg-[#C8652B] text-[#FCE4A6] border border-[#F3CF7A]'
                    : 'bg-[#0A2126]/70 text-[#C7BBA6] hover:text-[#F3E7D2]'
                }`}
              >
                {BRUSH_CATEGORY_META[cat].shortLabel}
              </button>
            ))}
          </div>

          <div className="atelier-scroll overflow-y-auto p-2 flex flex-col gap-1.5">
            {drawerPresets.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[#C7BBA6]">
                No custom presets saved yet. Open Brush Studio to craft and save your own.
              </div>
            ) : (
              drawerPresets.map((preset) => {
                const selected = preset.id === activePreset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPreset(preset)}
                    className={`w-full text-left rounded-xl p-2.5 transition border ${
                      selected
                        ? 'atelier-active-copper text-white'
                        : 'bg-[#0A2126]/75 border-[#D9A441]/25 hover:border-[#D9A441]/70 text-[#F3E7D2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold truncate">{preset.name}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        {preset.spec.glazeMode && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-[#1CA7B8]/30 text-[#4EDCE6] border border-[#4EDCE6]/40">
                            Glaze
                          </span>
                        )}
                        <span className="text-[10px] opacity-85 font-mono">
                          {Math.round(preset.spec.baseWidthWorld)}px
                        </span>
                      </div>
                    </div>
                    {/* Stylistic Stroke Preview Line */}
                    <svg
                      viewBox="0 0 220 20"
                      className="w-full h-4 my-1"
                      aria-hidden="true"
                    >
                      <path
                        d="M 8 13 Q 58 3, 110 10 T 212 8"
                        fill="none"
                        stroke={selected ? '#FCE4A6' : '#4EDCE6'}
                        strokeOpacity={Math.max(0.32, preset.spec.opacity)}
                        strokeWidth={Math.max(1.2, Math.min(8, preset.spec.baseWidthWorld * 0.25))}
                        strokeLinecap={preset.spec.stampShape === 'CHISEL' ? 'butt' : 'round'}
                        strokeDasharray={preset.spec.scatterWorld > 2 ? '3 4' : undefined}
                      />
                    </svg>
                    <p
                      className={`text-[11px] leading-snug line-clamp-2 ${
                        selected ? 'text-[#F3E7D2]' : 'text-[#C7BBA6]'
                      }`}
                    >
                      {preset.description}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          <footer className="p-2 border-t border-[#D9A441]/30 bg-[#0A2126]/70">
            <button
              type="button"
              onClick={() => {
                onToggleDrawer(null);
                onOpenBrushStudio();
              }}
              className="w-full py-2 rounded-lg atelier-sculpted-pill text-[12px] font-semibold text-[#F3CF7A] hover:brightness-110 transition flex items-center justify-center gap-1.5"
            >
              <IconSparkle size={14} color="#4EDCE6" />
              <span>Customize in Brush Studio</span>
            </button>
          </footer>
        </section>
      )}
    </div>
  );
};
