import React, { useEffect, useRef, useState } from 'react';
import {
  BrushCategory,
  BrushPreset,
  BrushSpec,
  DYNAMICS_CURVES,
  DynamicsCurve,
  GRAIN_TEXTURE_LABELS,
  GrainTexture,
  PresetToolMode,
  StampShape,
  deserializeBrushPreset,
  evaluateDynamicsCurve,
  serializeBrushPreset,
} from '../engine/brushes';
import { nextUid } from '../engine/document';
import { drawStroke } from '../engine/renderer';
import { IconClose } from './AtelierIcons';

interface BrushStudioModalProps {
  preset: BrushPreset;
  spec: BrushSpec;
  onUpdateSpec: (spec: BrushSpec) => void;
  onSaveCustomPreset: (preset: BrushPreset) => void;
  onClose: () => void;
}

type StudioTab = 'properties' | 'texture' | 'dynamics' | 'wetmix';

export const BrushStudioModal: React.FC<BrushStudioModalProps> = ({
  preset,
  spec,
  onUpdateSpec,
  onSaveCustomPreset,
  onClose,
}) => {
  const [tab, setTab] = useState<StudioTab>('properties');
  const [presetName, setPresetName] = useState(`${preset.name} Custom`);
  const [jsonStatus, setJsonStatus] = useState<string | null>(null);
  const scratchRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const ptsRef = useRef<Array<{ x: number; y: number; pressure: number }>>([]);

  const patch = (partial: Partial<BrushSpec>) => {
    onUpdateSpec({ ...spec, ...partial });
  };

  // Draw initial sample wave in scratchpad whenever spec changes
  const renderSampleStroke = () => {
    const canvas = scratchRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#F5EFE4';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const pts: Array<{ x: number; y: number; pressure: number }> = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      pts.push({
        x: 28 + t * (canvas.width - 56),
        y: canvas.height * 0.5 + Math.sin(t * Math.PI * 2.2) * 24,
        pressure: Math.sin(t * Math.PI) * 0.85 + 0.15,
      });
    }
    drawStroke(
      ctx,
      { id: 'preview', levelId: 0, brush: { ...spec, erase: false }, points: pts },
      1,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  };

  useEffect(() => {
    renderSampleStroke();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec]);

  const onScratchDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = scratchRef.current;
    if (!c) return;
    c.setPointerCapture(e.pointerId);
    const r = c.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * c.width;
    const y = ((e.clientY - r.top) / r.height) * c.height;
    drawingRef.current = true;
    ptsRef.current = [{ x, y, pressure: e.pressure > 0 ? e.pressure : 0.75 }];
  };

  const onScratchMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !scratchRef.current) return;
    const c = scratchRef.current;
    const r = c.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * c.width;
    const y = ((e.clientY - r.top) / r.height) * c.height;
    ptsRef.current.push({ x, y, pressure: e.pressure > 0 ? e.pressure : 0.75 });
    const ctx = c.getContext('2d');
    if (ctx && ptsRef.current.length >= 2) {
      const sub = ptsRef.current.slice(-2);
      drawStroke(
        ctx,
        { id: 'live', levelId: 0, brush: { ...spec, erase: false }, points: sub },
        1,
        0,
        0,
        c.width,
        c.height,
      );
    }
  };

  const onScratchUp = () => {
    drawingRef.current = false;
    ptsRef.current = [];
  };

  const handleSavePreset = () => {
    const custom: BrushPreset = {
      id: nextUid('custom_brush'),
      name: presetName.trim() || 'Custom Brush',
      category: BrushCategory.CUSTOM,
      toolMode: spec.erase ? PresetToolMode.ERASE : PresetToolMode.DRAW,
      spec: { ...spec },
      description: 'Saved from Custom Brush Studio.',
      builtIn: false,
    };
    onSaveCustomPreset(custom);
    setJsonStatus(`Saved "${custom.name}" to Custom Brushes.`);
  };

  const handleExportJson = () => {
    const json = serializeBrushPreset({
      ...preset,
      name: presetName.trim() || preset.name,
      spec,
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(presetName.trim() || preset.id).replace(/\s+/g, '_').toLowerCase()}.zoomart-brush.json`;
    a.click();
    URL.revokeObjectURL(url);
    setJsonStatus('Exported brush preset JSON.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = deserializeBrushPreset(String(reader.result ?? ''));
      if (parsed) {
        onUpdateSpec(parsed.spec);
        onSaveCustomPreset(parsed);
        setPresetName(parsed.name);
        setJsonStatus(`Imported "${parsed.name}".`);
      } else {
        setJsonStatus('Invalid brush preset JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const curvePath = (curve: DynamicsCurve): string => {
    const pts: string[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const y = evaluateDynamicsCurve(curve, t);
      const px = 12 + t * 176;
      const py = 108 - y * 96;
      pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Custom Brush Studio"
      data-testid="brush-studio-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="atelier-enamel rounded-2xl w-full max-w-[680px] max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="flex items-center justify-between px-5 py-3.5 border-b border-[#D9A441]/35 bg-[#0A2126]/80">
          <div>
            <h2 className="text-base font-semibold text-[#F3CF7A]">Custom Brush Studio</h2>
            <p className="text-xs text-[#C7BBA6]">Editing: {preset.name}</p>
          </div>
          <button
            type="button"
            aria-label="Close Brush Studio"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-[#16424A] transition"
          >
            <IconClose size={18} color="#4EDCE6" />
          </button>
        </header>

        {/* Live Scratchpad */}
        <div className="px-5 pt-3.5 pb-2 bg-[#0E2D33]/60 border-b border-[#D9A441]/25">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#C7BBA6]">
              Interactive Scratchpad — Draw to test brush
            </span>
            <button
              type="button"
              onClick={renderSampleStroke}
              className="text-[11px] text-[#4EDCE6] hover:underline"
            >
              Reset preview
            </button>
          </div>
          <canvas
            ref={scratchRef}
            width={620}
            height={110}
            onPointerDown={onScratchDown}
            onPointerMove={onScratchMove}
            onPointerUp={onScratchUp}
            onPointerCancel={onScratchUp}
            className="w-full h-[104px] rounded-xl border border-[#D9A441]/55 cursor-crosshair touch-none shadow-inner"
          />
        </div>

        {/* Tabs */}
        <div role="tablist" className="flex border-b border-[#D9A441]/25 bg-[#0A2126]/60 px-4 pt-2 gap-1.5">
          {(
            [
              ['properties', 'Properties'],
              ['texture', 'Texture & Grain'],
              ['dynamics', 'Stylus Dynamics'],
              ['wetmix', 'Wet Mix & Glaze'],
            ] as Array<[StudioTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 rounded-t-lg text-xs font-semibold transition border-b-2 ${
                tab === id
                  ? 'bg-[#16424A] text-[#FCE4A6] border-[#F09446]'
                  : 'text-[#C7BBA6] border-transparent hover:text-[#F3E7D2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="atelier-scroll overflow-y-auto p-5 flex-1 flex flex-col gap-4">
          {tab === 'properties' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SliderRow
                label="Brush Size"
                valueText={`${spec.baseWidthWorld.toFixed(1)} px`}
                min={1}
                max={160}
                step={0.5}
                value={spec.baseWidthWorld}
                onChange={(v) => patch({ baseWidthWorld: v })}
              />
              <SliderRow
                label="Opacity"
                valueText={`${Math.round(spec.opacity * 100)}%`}
                min={5}
                max={100}
                value={Math.round(spec.opacity * 100)}
                onChange={(v) => patch({ opacity: v / 100 })}
              />
              <SliderRow
                label="Flow"
                valueText={`${Math.round(spec.flow * 100)}%`}
                min={5}
                max={100}
                value={Math.round(spec.flow * 100)}
                onChange={(v) => patch({ flow: v / 100 })}
              />
              <SliderRow
                label="Hardness"
                valueText={`${Math.round(spec.hardness * 100)}%`}
                min={0}
                max={100}
                value={Math.round(spec.hardness * 100)}
                onChange={(v) => patch({ hardness: v / 100 })}
              />
              <SliderRow
                label="Roundness"
                valueText={`${Math.round(spec.roundness * 100)}%`}
                min={15}
                max={100}
                value={Math.round(spec.roundness * 100)}
                onChange={(v) => patch({ roundness: v / 100 })}
              />
              <SliderRow
                label="Nib Angle"
                valueText={`${Math.round(spec.angleDeg)}°`}
                min={0}
                max={180}
                value={Math.round(spec.angleDeg)}
                onChange={(v) => patch({ angleDeg: v })}
              />
              <SliderRow
                label="Scatter"
                valueText={`${spec.scatterWorld.toFixed(1)} px`}
                min={0}
                max={30}
                step={0.5}
                value={spec.scatterWorld}
                onChange={(v) => patch({ scatterWorld: v })}
              />
              <SliderRow
                label="Spacing"
                valueText={`${spec.spacingWorld.toFixed(1)} px`}
                min={0}
                max={24}
                step={0.5}
                value={spec.spacingWorld}
                onChange={(v) => patch({ spacingWorld: v })}
              />
            </div>
          )}

          {tab === 'texture' && (
            <div className="flex flex-col gap-4">
              <div>
                <span className="text-xs font-medium text-[#C7BBA6] block mb-2">Stamp Nib Shape</span>
                <div className="grid grid-cols-4 gap-2">
                  {Object.values(StampShape).map((shape) => (
                    <button
                      key={shape}
                      type="button"
                      onClick={() => patch({ stampShape: shape })}
                      className={`py-2 px-2 rounded-lg text-xs font-medium border transition ${
                        spec.stampShape === shape
                          ? 'atelier-active-copper text-[#FCE4A6]'
                          : 'atelier-well text-[#F3E7D2]'
                      }`}
                    >
                      {shape}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="text-xs font-medium text-[#C7BBA6] block mb-2">
                  Procedural Paper Grain
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Object.values(GrainTexture).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => patch({ grainTexture: g })}
                      className={`py-2 px-2.5 rounded-lg text-xs font-medium border transition ${
                        spec.grainTexture === g
                          ? 'atelier-active-copper text-[#FCE4A6]'
                          : 'atelier-well text-[#F3E7D2]'
                      }`}
                    >
                      {GRAIN_TEXTURE_LABELS[g]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SliderRow
                  label="Grain Depth"
                  valueText={`${Math.round(spec.grainDepth * 100)}%`}
                  min={0}
                  max={100}
                  value={Math.round(spec.grainDepth * 100)}
                  onChange={(v) => patch({ grainDepth: v / 100 })}
                />
                <SliderRow
                  label="Rotation Jitter"
                  valueText={`${Math.round(spec.rotationJitterDeg)}°`}
                  min={0}
                  max={180}
                  value={Math.round(spec.rotationJitterDeg)}
                  onChange={(v) => patch({ rotationJitterDeg: v })}
                />
              </div>
            </div>
          )}

          {tab === 'dynamics' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">
              <div className="atelier-well rounded-xl p-3">
                <div className="text-xs font-semibold text-[#F3CF7A] mb-2">
                  Pressure → Size Bezier Curve
                </div>
                <svg viewBox="0 0 200 120" className="w-full h-32 bg-[#07191D] rounded-lg border border-[#D9A441]/35">
                  <line x1="12" y1="108" x2="188" y2="12" stroke="rgba(199,187,166,0.22)" strokeDasharray="3 3" />
                  <path d={curvePath(spec.sizeCurve)} fill="none" stroke="#4EDCE6" strokeWidth="2.5" strokeLinecap="round" />
                  <circle cx={12 + spec.sizeCurve.x1 * 176} cy={108 - spec.sizeCurve.y1 * 96} r="4.5" fill="#F09446" />
                  <circle cx={12 + spec.sizeCurve.x2 * 176} cy={108 - spec.sizeCurve.y2 * 96} r="4.5" fill="#F09446" />
                </svg>
                <div className="grid grid-cols-2 gap-1.5 mt-2.5">
                  {(
                    [
                      ['Linear', DYNAMICS_CURVES.LINEAR],
                      ['Soft Touch', DYNAMICS_CURVES.SOFT_TOUCH],
                      ['Firm Press', DYNAMICS_CURVES.FIRM_PRESS],
                      ['S-Curve', DYNAMICS_CURVES.S_CURVE],
                    ] as Array<[string, DynamicsCurve]>
                  ).map(([label, curve]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => patch({ sizeCurve: { ...curve } })}
                      className="py-1.5 px-2 rounded-lg text-[11px] bg-[#0E2D33] border border-[#D9A441]/40 text-[#F3E7D2] hover:border-[#4EDCE6]"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-3.5">
                <SliderRow
                  label="Min Width Ratio"
                  valueText={`${Math.round(spec.minWidthRatio * 100)}%`}
                  min={5}
                  max={100}
                  value={Math.round(spec.minWidthRatio * 100)}
                  onChange={(v) => patch({ minWidthRatio: v / 100 })}
                />
                <SliderRow
                  label="Start Taper"
                  valueText={`${Math.round(spec.taperStart * 100)}%`}
                  min={0}
                  max={45}
                  value={Math.round(spec.taperStart * 100)}
                  onChange={(v) => patch({ taperStart: v / 100 })}
                />
                <SliderRow
                  label="End Taper"
                  valueText={`${Math.round(spec.taperEnd * 100)}%`}
                  min={0}
                  max={45}
                  value={Math.round(spec.taperEnd * 100)}
                  onChange={(v) => patch({ taperEnd: v / 100 })}
                />
                <label className="flex items-center justify-between text-xs text-[#F3E7D2] pt-1">
                  <span>Pressure controls Opacity</span>
                  <input
                    type="checkbox"
                    checked={spec.pressureOpacity}
                    onChange={(e) => patch({ pressureOpacity: e.target.checked })}
                    className="accent-[#C8652B] w-4 h-4"
                  />
                </label>
              </div>
            </div>
          )}

          {tab === 'wetmix' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SliderRow
                  label="Wet Mix"
                  valueText={`${Math.round(spec.wetMix * 100)}%`}
                  min={0}
                  max={100}
                  value={Math.round(spec.wetMix * 100)}
                  onChange={(v) => patch({ wetMix: v / 100 })}
                />
                <SliderRow
                  label="Paint Load"
                  valueText={`${Math.round(spec.paintLoad * 100)}%`}
                  min={0}
                  max={100}
                  value={Math.round(spec.paintLoad * 100)}
                  onChange={(v) => patch({ paintLoad: v / 100 })}
                />
                <SliderRow
                  label="Dilution"
                  valueText={`${Math.round(spec.dilution * 100)}%`}
                  min={0}
                  max={100}
                  value={Math.round(spec.dilution * 100)}
                  onChange={(v) => patch({ dilution: v / 100 })}
                />
                <SliderRow
                  label="Hue Jitter"
                  valueText={`${Math.round(spec.hueJitter * 100)}%`}
                  min={0}
                  max={50}
                  value={Math.round(spec.hueJitter * 100)}
                  onChange={(v) => patch({ hueJitter: v / 100 })}
                />
              </div>
              <label className="flex items-center justify-between p-3 rounded-xl atelier-well text-xs text-[#F3E7D2]">
                <div>
                  <div className="font-semibold text-[#F3CF7A]">Copic Glaze Mode</div>
                  <div className="text-[11px] text-[#C7BBA6]">
                    Band-free single-stroke alpha accumulation for alcohol marker layering.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={spec.glazeMode}
                  onChange={(e) => patch({ glazeMode: e.target.checked })}
                  className="accent-[#C8652B] w-4 h-4"
                />
              </label>
            </div>
          )}
        </div>

        {/* Footer: Save Custom Preset & JSON Import/Export */}
        <footer className="px-5 py-3 border-t border-[#D9A441]/35 bg-[#0A2126]/85 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <input
              type="text"
              aria-label="Custom brush preset name"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Preset name..."
              className="flex-1 bg-[#0E2D33] text-xs text-[#F3E7D2] px-2.5 py-2 rounded-lg border border-[#D9A441]/45 focus:outline-none focus:border-[#4EDCE6]"
            />
            <button
              type="button"
              onClick={handleSavePreset}
              className="px-3 py-2 rounded-lg atelier-active-copper text-xs font-semibold text-[#FCE4A6] whitespace-nowrap"
            >
              Save Preset
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="px-2.5 py-2 rounded-lg atelier-well text-xs text-[#4EDCE6] hover:border-[#D9A441]"
            >
              Export JSON
            </button>
            <label className="px-2.5 py-2 rounded-lg atelier-well text-xs text-[#F3E7D2] hover:border-[#D9A441] cursor-pointer">
              Import JSON
              <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
            </label>
          </div>
          {jsonStatus && <div className="w-full text-[11px] text-[#4EDCE6]">{jsonStatus}</div>}
        </footer>
      </div>
    </div>
  );
};

interface SliderRowProps {
  label: string;
  valueText: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (v: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  valueText,
  min,
  max,
  step = 1,
  value,
  onChange,
}) => (
  <div className="flex flex-col gap-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-[#C7BBA6] font-medium">{label}</span>
      <span className="font-mono text-[#4EDCE6]">{valueText}</span>
    </div>
    <input
      type="range"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="atelier-range w-full"
    />
  </div>
);
