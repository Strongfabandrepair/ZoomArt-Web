import React, { useState } from 'react';
import { BrushPreset, getPresetById } from '../engine/brushes';
import { Bookmark, ShapeKind } from '../engine/document';
import {
  DrawingGuideState,
  GUIDE_MODE_LABELS,
  GuideMode,
  SYMMETRY_MODE_LABELS,
  SymmetryMode,
} from '../engine/guides';
import { DEFAULT_HUD_PREFS, HudPreferences, QuickToolsState } from '../engine/storage';
import {
  IconClose,
  IconDelete,
  IconEyedropper,
  IconPins,
  IconRuler,
  IconShapes,
  IconSparkle,
  IconSymmetry,
} from './AtelierIcons';

const ATELIER_SWATCHES = [
  '#16181D', '#2B2B2B', '#F3E7D2', '#FFFFFF',
  '#D9A441', '#F3CF7A', '#C8652B', '#F09446',
  '#FF4D00', '#E63946', '#1CA7B8', '#4EDCE6',
  '#0E2D33', '#1D3557', '#6A4C93', '#2A9D8F',
];

interface ColorPickerPopoverProps {
  color: string;
  onChangeColor: (hex: string) => void;
  onActivateEyedropper: () => void;
  onClose: () => void;
}

export const ColorPickerPopover: React.FC<ColorPickerPopoverProps> = ({
  color,
  onChangeColor,
  onActivateEyedropper,
  onClose,
}) => {
  const [hexInput, setHexInput] = useState(color);

  const applyHex = (val: string) => {
    setHexInput(val);
    if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
      onChangeColor(val.toUpperCase());
    }
  };

  return (
    <section
      aria-label="Color Editor"
      data-testid="color-picker-popover"
      className="pointer-events-auto atelier-enamel rounded-2xl w-[268px] p-3.5 flex flex-col gap-3"
    >
      <header className="flex items-center justify-between">
        <h2 className="text-[13px] font-semibold text-[#F3CF7A]">Color Editor</h2>
        <button
          type="button"
          aria-label="Close Color Editor"
          onClick={onClose}
          className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-[#16424A]"
        >
          <IconClose size={15} color="#4EDCE6" />
        </button>
      </header>

      {/* Native Full Spectrum Picker + Eyedropper */}
      <div className="flex items-center gap-2.5">
        <input
          type="color"
          aria-label="Pick custom brush color"
          value={color}
          onChange={(e) => {
            const v = e.target.value.toUpperCase();
            setHexInput(v);
            onChangeColor(v);
          }}
          className="w-12 h-10 rounded-lg border border-[#D9A441] bg-transparent cursor-pointer"
        />
        <input
          type="text"
          aria-label="Hex color code"
          value={hexInput}
          onChange={(e) => applyHex(e.target.value)}
          className="flex-1 bg-[#0A2126] text-xs font-mono text-[#F3E7D2] px-2.5 py-2 rounded-lg border border-[#D9A441]/45 focus:outline-none focus:border-[#4EDCE6]"
        />
        <button
          type="button"
          aria-label="Eyedropper tool"
          title="Sample color from canvas"
          onClick={() => {
            onActivateEyedropper();
            onClose();
          }}
          className="w-10 h-10 rounded-lg atelier-well flex items-center justify-center hover:border-[#4EDCE6]"
        >
          <IconEyedropper size={18} color="#4EDCE6" />
        </button>
      </div>

      {/* Atelier & Artist Swatch Grid */}
      <div>
        <span className="text-[11px] text-[#C7BBA6] block mb-1.5">Atelier Swatches</span>
        <div className="grid grid-cols-8 gap-1.5">
          {ATELIER_SWATCHES.map((sw) => (
            <button
              key={sw}
              type="button"
              aria-label={`Select color ${sw}`}
              onClick={() => {
                setHexInput(sw);
                onChangeColor(sw);
              }}
              className={`w-6 h-6 rounded-full border transition ${
                color.toUpperCase() === sw
                  ? 'border-[#FCE4A6] scale-110 ring-2 ring-[#F09446]'
                  : 'border-[#D9A441]/50 hover:scale-105'
              }`}
              style={{ backgroundColor: sw }}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

interface QuickToolsPopoverProps {
  quickTools: QuickToolsState;
  customPresets: BrushPreset[];
  activePresetId: string;
  predictiveLevel: number;
  guideMode: GuideMode;
  symmetryMode: SymmetryMode;
  onSelectPreset: (preset: BrushPreset) => void;
  onSetPredictiveLevel: (lvl: number) => void;
  onOpenGuidesPanel: () => void;
  onOpenShapesPanel: () => void;
  onOpenPinsPanel: () => void;
  onOpenBrushStudio: () => void;
  onOpenHudCustomize: () => void;
  onClose: () => void;
}

export const QuickToolsPopover: React.FC<QuickToolsPopoverProps> = ({
  quickTools,
  customPresets,
  activePresetId,
  predictiveLevel,
  guideMode,
  symmetryMode,
  onSelectPreset,
  onSetPredictiveLevel,
  onOpenGuidesPanel,
  onOpenShapesPanel,
  onOpenPinsPanel,
  onOpenBrushStudio,
  onOpenHudCustomize,
  onClose,
}) => {
  const recentPresets = quickTools.recentIds
    .map((id) => getPresetById(id, customPresets))
    .filter((p): p is BrushPreset => Boolean(p));

  return (
    <section
      aria-label="Quick Tools Popover"
      data-testid="quick-tools-popover"
      className="pointer-events-auto atelier-enamel rounded-2xl w-[328px] p-3.5 flex flex-col gap-3"
    >
      <header className="flex items-center justify-between border-b border-[#D9A441]/30 pb-2">
        <h2 className="text-[13px] font-semibold text-[#F3CF7A]">Quick Tools & Assists</h2>
        <button
          type="button"
          aria-label="Close Quick Tools"
          onClick={onClose}
          className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-[#16424A]"
        >
          <IconClose size={15} color="#4EDCE6" />
        </button>
      </header>

      {/* Recent / Frequent Brushes */}
      <div>
        <div className="text-[11px] font-medium text-[#C7BBA6] mb-1.5">Recent Brushes</div>
        <div className="grid grid-cols-2 gap-1.5">
          {recentPresets.slice(0, 6).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onSelectPreset(preset);
                onClose();
              }}
              className={`px-2.5 py-2 rounded-lg text-left text-xs font-medium truncate border transition ${
                preset.id === activePresetId
                  ? 'atelier-active-copper text-[#FCE4A6]'
                  : 'atelier-well text-[#F3E7D2] hover:border-[#D9A441]'
              }`}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* Predictive Stroke Level 0-5 */}
      <div className="atelier-well rounded-xl p-2.5">
        <div className="flex items-center justify-between text-[11px] mb-1.5">
          <span className="font-medium text-[#F3E7D2]">Predictive Stroke</span>
          <span className="font-mono text-[#4EDCE6]">
            {predictiveLevel === 0 ? 'Off' : `Level ${predictiveLevel}`}
          </span>
        </div>
        <div className="grid grid-cols-6 gap-1">
          {[0, 1, 2, 3, 4, 5].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => onSetPredictiveLevel(lvl)}
              className={`py-1 rounded text-[11px] font-semibold transition ${
                predictiveLevel === lvl
                  ? 'bg-[#C8652B] text-[#FCE4A6] border border-[#F3CF7A]'
                  : 'bg-[#0A2126] text-[#C7BBA6] hover:text-[#F3E7D2]'
              }`}
            >
              {lvl === 0 ? 'Off' : `P${lvl}`}
            </button>
          ))}
        </div>
      </div>

      {/* Precision Tools Launchers */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenGuidesPanel();
          }}
          className="px-2.5 py-2 rounded-xl atelier-well flex items-center gap-2 text-xs text-[#F3E7D2] hover:border-[#D9A441]"
        >
          <IconRuler size={16} color="#4EDCE6" />
          <div className="text-left min-w-0">
            <div className="font-medium leading-tight">Guides</div>
            <div className="text-[10px] text-[#4EDCE6] truncate">{GUIDE_MODE_LABELS[guideMode]}</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenGuidesPanel();
          }}
          className="px-2.5 py-2 rounded-xl atelier-well flex items-center gap-2 text-xs text-[#F3E7D2] hover:border-[#D9A441]"
        >
          <IconSymmetry size={16} color="#4EDCE6" />
          <div className="text-left min-w-0">
            <div className="font-medium leading-tight">Symmetry</div>
            <div className="text-[10px] text-[#4EDCE6] truncate">
              {SYMMETRY_MODE_LABELS[symmetryMode]}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenShapesPanel();
          }}
          className="px-2.5 py-2 rounded-xl atelier-well flex items-center gap-2 text-xs text-[#F3E7D2] hover:border-[#D9A441]"
        >
          <IconShapes size={16} color="#4EDCE6" />
          <span className="font-medium">Shapes</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenPinsPanel();
          }}
          className="px-2.5 py-2 rounded-xl atelier-well flex items-center gap-2 text-xs text-[#F3E7D2] hover:border-[#D9A441]"
        >
          <IconPins size={16} color="#4EDCE6" />
          <span className="font-medium">Zoom Pins</span>
        </button>
      </div>

      <div className="flex gap-1.5 pt-1 border-t border-[#D9A441]/25">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenBrushStudio();
          }}
          className="flex-1 py-2 rounded-lg atelier-sculpted-pill text-xs font-semibold text-[#F3CF7A] flex items-center justify-center gap-1.5"
        >
          <IconSparkle size={14} color="#4EDCE6" />
          <span>Brush Studio</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenHudCustomize();
          }}
          className="flex-1 py-2 rounded-lg atelier-well text-xs font-semibold text-[#F3E7D2] hover:border-[#D9A441]"
        >
          Customize HUD
        </button>
      </div>
    </section>
  );
};

interface GuidesAndSymmetryPanelProps {
  guide: DrawingGuideState;
  symmetryMode: SymmetryMode;
  radialAxes: number;
  onGuideMutated: () => void;
  onSetSymmetryMode: (m: SymmetryMode) => void;
  onSetRadialAxes: (n: number) => void;
  onClose: () => void;
}

export const GuidesAndSymmetryPanel: React.FC<GuidesAndSymmetryPanelProps> = ({
  guide,
  symmetryMode,
  radialAxes,
  onGuideMutated,
  onSetSymmetryMode,
  onSetRadialAxes,
  onClose,
}) => (
  <section
    aria-label="Guides and Symmetry Panel"
    data-testid="guides-panel"
    className="pointer-events-auto atelier-enamel rounded-2xl w-[296px] p-3.5 flex flex-col gap-3"
  >
    <header className="flex items-center justify-between border-b border-[#D9A441]/30 pb-2">
      <h2 className="text-[13px] font-semibold text-[#F3CF7A]">Drawing Guides & Symmetry</h2>
      <button
        type="button"
        aria-label="Close Guides panel"
        onClick={onClose}
        className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-[#16424A]"
      >
        <IconClose size={15} color="#4EDCE6" />
      </button>
    </header>

    <div>
      <div className="text-[11px] font-medium text-[#C7BBA6] mb-1.5">Interactive Guide</div>
      <div className="grid grid-cols-2 gap-1.5">
        {Object.values(GuideMode).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              guide.mode = m;
              onGuideMutated();
            }}
            className={`px-2 py-2 rounded-lg text-xs font-medium border transition ${
              guide.mode === m
                ? 'atelier-active-copper text-[#FCE4A6]'
                : 'atelier-well text-[#F3E7D2] hover:border-[#D9A441]'
            }`}
          >
            {GUIDE_MODE_LABELS[m]}
          </button>
        ))}
      </div>
    </div>

    {guide.mode !== GuideMode.NONE && (
      <div className="atelier-well rounded-xl p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#C7BBA6]">Guide Angle</span>
          <span className="font-mono text-[#4EDCE6]">{Math.round(guide.angleDeg)}°</span>
        </div>
        <input
          type="range"
          aria-label="Guide angle"
          min={0}
          max={360}
          value={Math.round(guide.angleDeg)}
          onChange={(e) => {
            guide.angleDeg = Number(e.target.value);
            onGuideMutated();
          }}
          className="atelier-range w-full"
        />
        {guide.mode === GuideMode.FRENCH_CURVE && (
          <div className="flex gap-1 pt-1">
            {['Scroll', 'Arch', 'S-Curve'].map((name, idx) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  guide.frenchCurveVariant = idx;
                  onGuideMutated();
                }}
                className={`flex-1 py-1 rounded text-[11px] ${
                  guide.frenchCurveVariant === idx
                    ? 'bg-[#C8652B] text-[#FCE4A6]'
                    : 'bg-[#0A2126] text-[#C7BBA6]'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </div>
    )}

    <div className="border-t border-[#D9A441]/25 pt-2.5">
      <div className="text-[11px] font-medium text-[#C7BBA6] mb-1.5">Dynamic Symmetry</div>
      <div className="grid grid-cols-2 gap-1.5">
        {Object.values(SymmetryMode).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onSetSymmetryMode(m)}
            className={`px-2 py-2 rounded-lg text-xs font-medium border transition ${
              symmetryMode === m
                ? 'atelier-active-copper text-[#FCE4A6]'
                : 'atelier-well text-[#F3E7D2] hover:border-[#D9A441]'
            }`}
          >
            {SYMMETRY_MODE_LABELS[m]}
          </button>
        ))}
      </div>
      {symmetryMode === SymmetryMode.RADIAL && (
        <div className="mt-2.5 flex flex-col gap-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#C7BBA6]">Radial Axes</span>
            <span className="font-mono text-[#4EDCE6]">{radialAxes} axes</span>
          </div>
          <input
            type="range"
            aria-label="Radial symmetry axes"
            min={2}
            max={16}
            value={radialAxes}
            onChange={(e) => onSetRadialAxes(Number(e.target.value))}
            className="atelier-range w-full"
          />
        </div>
      )}
    </div>
  </section>
);

interface PinsPanelProps {
  bookmarks: Bookmark[];
  onAddPin: (label: string) => void;
  onFlyToPin: (bm: Bookmark) => void;
  onRemovePin: (id: string) => void;
  onClose: () => void;
}

export const PinsPanel: React.FC<PinsPanelProps> = ({
  bookmarks,
  onAddPin,
  onFlyToPin,
  onRemovePin,
  onClose,
}) => {
  const [label, setLabel] = useState('');

  return (
    <section
      aria-label="Zoom Pins Panel"
      data-testid="pins-panel"
      className="pointer-events-auto atelier-enamel rounded-2xl w-[288px] p-3.5 flex flex-col gap-3"
    >
      <header className="flex items-center justify-between border-b border-[#D9A441]/30 pb-2">
        <h2 className="text-[13px] font-semibold text-[#F3CF7A]">Zoom Bookmarks (Pins)</h2>
        <button
          type="button"
          aria-label="Close Zoom Pins"
          onClick={onClose}
          className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-[#16424A]"
        >
          <IconClose size={15} color="#4EDCE6" />
        </button>
      </header>

      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          onAddPin(label);
          setLabel('');
        }}
      >
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Pin current zoom..."
          className="flex-1 bg-[#0A2126] text-xs text-[#F3E7D2] px-2.5 py-2 rounded-lg border border-[#D9A441]/45 focus:outline-none focus:border-[#4EDCE6]"
        />
        <button
          type="submit"
          className="px-3 py-2 rounded-lg atelier-active-copper text-xs font-semibold text-[#FCE4A6]"
        >
          Pin
        </button>
      </form>

      <div className="atelier-scroll max-h-56 overflow-y-auto flex flex-col gap-1.5">
        {bookmarks.length === 0 ? (
          <p className="text-xs text-[#C7BBA6] text-center py-4">
            Zoom deep anywhere and drop a pin to fly back smoothly across levels.
          </p>
        ) : (
          bookmarks.map((bm) => (
            <div
              key={bm.id}
              className="flex items-center justify-between gap-2 p-2 rounded-xl atelier-well"
            >
              <button
                type="button"
                onClick={() => onFlyToPin(bm)}
                className="flex-1 text-left min-w-0"
              >
                <div className="text-xs font-semibold text-[#F3E7D2] truncate">{bm.label}</div>
                <div className="text-[10px] text-[#4EDCE6] font-mono">
                  Level #{bm.levelId} · {bm.scale.toFixed(1)}×
                </div>
              </button>
              <button
                type="button"
                aria-label={`Delete pin ${bm.label}`}
                onClick={() => onRemovePin(bm.id)}
                className="p-1.5 rounded hover:bg-[#8F3D18]/60"
              >
                <IconDelete size={14} color="#F09446" />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
};

interface ShapesPanelProps {
  shapeKind: ShapeKind;
  shapeFilled: boolean;
  onSetShapeKind: (k: ShapeKind) => void;
  onSetShapeFilled: (f: boolean) => void;
  onDone: () => void;
}

export const ShapesPanel: React.FC<ShapesPanelProps> = ({
  shapeKind,
  shapeFilled,
  onSetShapeKind,
  onSetShapeFilled,
  onDone,
}) => (
  <section
    aria-label="Shapes Tool Panel"
    data-testid="shapes-panel"
    className="pointer-events-auto atelier-enamel rounded-2xl w-[264px] p-3.5 flex flex-col gap-3"
  >
    <header className="flex items-center justify-between border-b border-[#D9A441]/30 pb-2">
      <h2 className="text-[13px] font-semibold text-[#F3CF7A]">Parametric Shapes</h2>
      <button
        type="button"
        onClick={onDone}
        className="px-2.5 py-1 rounded-lg atelier-active-copper text-[11px] font-semibold text-[#FCE4A6]"
      >
        Done
      </button>
    </header>
    <div className="grid grid-cols-2 gap-1.5">
      {Object.values(ShapeKind).map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onSetShapeKind(k)}
          className={`py-2 rounded-lg text-xs font-medium border transition ${
            shapeKind === k
              ? 'atelier-active-copper text-[#FCE4A6]'
              : 'atelier-well text-[#F3E7D2]'
          }`}
        >
          {k}
        </button>
      ))}
    </div>
    <label className="flex items-center justify-between text-xs text-[#F3E7D2]">
      <span>Fill Shape Interior</span>
      <input
        type="checkbox"
        checked={shapeFilled}
        onChange={(e) => onSetShapeFilled(e.target.checked)}
        className="accent-[#C8652B] w-4 h-4"
      />
    </label>
  </section>
);

interface HudCustomizeModalProps {
  prefs: HudPreferences;
  onChange: (next: HudPreferences) => void;
  onClose: () => void;
}

export const HudCustomizeModal: React.FC<HudCustomizeModalProps> = ({
  prefs,
  onChange,
  onClose,
}) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Customize HUD"
    data-testid="hud-customize-modal"
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
    onClick={onClose}
  >
    <div
      className="atelier-enamel rounded-2xl w-full max-w-[440px] p-5 flex flex-col gap-4"
      onClick={(e) => e.stopPropagation()}
    >
      <header className="flex items-center justify-between border-b border-[#D9A441]/30 pb-2.5">
        <div>
          <h2 className="text-sm font-semibold text-[#F3CF7A]">Customize Hybrid HUD</h2>
          <p className="text-[11px] text-[#C7BBA6]">
            Toggle 4-surface Atelier HUD widgets and Top Pill shortcuts
          </p>
        </div>
        <button
          type="button"
          aria-label="Close Customize HUD"
          onClick={onClose}
          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#16424A]"
        >
          <IconClose size={16} color="#4EDCE6" />
        </button>
      </header>

      <div className="flex flex-col gap-2.5 text-xs">
        <label className="flex items-center justify-between p-2.5 rounded-xl atelier-well">
          <span>Left Floating Brush Palette</span>
          <input
            type="checkbox"
            checked={prefs.showLeftPalette}
            onChange={(e) => onChange({ ...prefs, showLeftPalette: e.target.checked })}
            className="accent-[#C8652B] w-4 h-4"
          />
        </label>
        <label className="flex items-center justify-between p-2.5 rounded-xl atelier-well">
          <span>Floating Brush Puck Medallion</span>
          <input
            type="checkbox"
            checked={prefs.showBrushPuck}
            onChange={(e) => onChange({ ...prefs, showBrushPuck: e.target.checked })}
            className="accent-[#C8652B] w-4 h-4"
          />
        </label>
        <label className="flex items-center justify-between p-2.5 rounded-xl atelier-well">
          <span>Corner Lagoon Radial Menu</span>
          <input
            type="checkbox"
            checked={prefs.showLagoon}
            onChange={(e) => onChange({ ...prefs, showLagoon: e.target.checked })}
            className="accent-[#C8652B] w-4 h-4"
          />
        </label>

        <div className="p-2.5 rounded-xl atelier-well flex items-center justify-between gap-2">
          <span>Brush Puck Center Tap</span>
          <select
            aria-label="Brush Puck center action"
            value={prefs.puckCenterAction}
            onChange={(e) =>
              onChange({
                ...prefs,
                puckCenterAction: e.target.value as HudPreferences['puckCenterAction'],
              })
            }
            className="bg-[#0A2126] text-[#F3E7D2] rounded-lg px-2 py-1 border border-[#D9A441]/45 text-xs"
          >
            <option value="eraser_toggle">Toggle Eraser</option>
            <option value="undo">Quick Undo</option>
            <option value="fit_view">Fit to Screen</option>
          </select>
        </div>
      </div>

      <footer className="flex items-center justify-between pt-2 border-t border-[#D9A441]/25">
        <button
          type="button"
          onClick={() =>
            onChange({
              ...DEFAULT_HUD_PREFS,
              visibleTopTools: { ...DEFAULT_HUD_PREFS.visibleTopTools },
            })
          }
          className="px-3 py-1.5 rounded-lg atelier-well text-xs text-[#C7BBA6] hover:text-[#F3E7D2]"
        >
          Reset Defaults
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 rounded-lg atelier-active-copper text-xs font-semibold text-[#FCE4A6]"
        >
          Done
        </button>
      </footer>
    </div>
  </div>
);
