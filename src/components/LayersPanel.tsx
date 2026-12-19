import React, { useMemo, useState } from 'react';
import { Camera } from '../engine/camera';
import { DrawingDocument, LAYER_BLEND_META, LayerBlend } from '../engine/document';
import { renderLayerThumbnail } from '../engine/renderer';
import {
  IconClose,
  IconDelete,
  IconEye,
  IconEyeOff,
  IconLock,
  IconUnlock,
} from './AtelierIcons';

interface LayersPanelProps {
  doc: DrawingDocument;
  camera: Camera;
  viewport: { width: number; height: number };
  revision: number;
  onClose: () => void;
}

const BLEND_MODES = Object.values(LayerBlend);

export const LayersPanel: React.FC<LayersPanelProps> = ({
  doc,
  camera,
  viewport,
  revision,
  onClose,
}) => {
  const [renamingIndex, setRenamingIndex] = useState<number | null>(null);
  const [renameText, setRenameText] = useState('');
  const [opacityStart, setOpacityStart] = useState<number | null>(null);

  const activeLayer = doc.activeLayer;

  // Render live miniature thumbnails when revision updates
  const thumbnails = useMemo(() => {
    const map = new Map<string, string>();
    for (const layer of doc.layers) {
      map.set(
        layer.id,
        renderLayerThumbnail(layer, doc, camera, viewport.width, viewport.height),
      );
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, revision, viewport.width, viewport.height]);

  // Display top-most layer first (matching Sketchbook & ZoomArt Layer Stack)
  const displayIndices = doc.layers.map((_, i) => i).reverse();

  return (
    <section
      aria-label="Layers Panel"
      data-testid="layers-panel"
      className="pointer-events-auto atelier-enamel rounded-2xl w-[304px] max-h-[76vh] flex flex-col overflow-hidden"
    >
      {/* Header */}
      <header className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#D9A441]/35 bg-[#0A2126]/70">
        <div>
          <h2 className="text-[13px] font-semibold text-[#F3CF7A]">Layer Stack</h2>
          <p className="text-[11px] text-[#C7BBA6]">
            {doc.layers.length} {doc.layers.length === 1 ? 'layer' : 'layers'} · Active:{' '}
            <span className="text-[#F3E7D2]">{activeLayer.name}</span>
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Add new layer"
            title="Add new layer"
            onClick={() => doc.addLayerAboveActive()}
            className="px-2.5 py-1.5 rounded-lg bg-[#C8652B] hover:bg-[#F09446] text-[#FCE4A6] text-xs font-semibold transition"
          >
            + Add
          </button>
          <button
            type="button"
            aria-label="Close Layers panel"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#16424A] transition"
          >
            <IconClose size={16} color="#4EDCE6" />
          </button>
        </div>
      </header>

      {/* Active Layer Controls: Opacity, Blend Mode, Alpha Lock, Clipping Mask */}
      <div className="p-3 border-b border-[#D9A441]/25 bg-[#0E2D33]/80 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="active-layer-opacity" className="text-[11px] font-medium text-[#C7BBA6]">
            Opacity
          </label>
          <span className="text-[11px] font-mono text-[#4EDCE6]">
            {Math.round(activeLayer.opacity * 100)}%
          </span>
        </div>
        <input
          id="active-layer-opacity"
          type="range"
          min={0}
          max={100}
          value={Math.round(activeLayer.opacity * 100)}
          onPointerDown={() => setOpacityStart(activeLayer.opacity)}
          onChange={(e) => {
            const val = Number(e.target.value) / 100;
            activeLayer.opacity = val;
            doc.setLayerOpacity(doc.activeLayerIndex, val, opacityStart ?? activeLayer.opacity);
          }}
          onPointerUp={() => setOpacityStart(null)}
          className="atelier-range w-full"
        />

        <div className="flex items-center gap-2">
          <label htmlFor="layer-blend-select" className="text-[11px] text-[#C7BBA6] shrink-0">
            Blend
          </label>
          <select
            id="layer-blend-select"
            value={activeLayer.blend}
            onChange={(e) => doc.setLayerBlend(doc.activeLayerIndex, e.target.value as LayerBlend)}
            className="flex-1 bg-[#0A2126] text-[#F3E7D2] text-xs rounded-lg px-2 py-1.5 border border-[#D9A441]/45 focus:outline-none focus:border-[#4EDCE6]"
          >
            {BLEND_MODES.map((m) => (
              <option key={m} value={m}>
                {LAYER_BLEND_META[m].displayName}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => doc.setLayerAlphaLock(doc.activeLayerIndex, !activeLayer.alphaLock)}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-medium border transition ${
              activeLayer.alphaLock
                ? 'atelier-active-copper text-[#FCE4A6]'
                : 'atelier-well text-[#C7BBA6] hover:text-[#F3E7D2]'
            }`}
          >
            α Lock
          </button>
          <button
            type="button"
            onClick={() =>
              doc.setLayerClippingMask(doc.activeLayerIndex, !activeLayer.clippingMask)
            }
            className={`py-1.5 px-2 rounded-lg text-[11px] font-medium border transition ${
              activeLayer.clippingMask
                ? 'atelier-active-copper text-[#FCE4A6]'
                : 'atelier-well text-[#C7BBA6] hover:text-[#F3E7D2]'
            }`}
          >
            Clip
          </button>
          <button
            type="button"
            onClick={() => doc.clearActiveLayer()}
            className="py-1.5 px-2 rounded-lg text-[11px] font-medium atelier-well text-[#C7BBA6] hover:text-[#F09446] transition"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Layer List */}
      <div className="atelier-scroll overflow-y-auto p-2 flex flex-col gap-1.5">
        {displayIndices.map((idx) => {
          const layer = doc.layers[idx];
          const isActive = idx === doc.activeLayerIndex;
          const thumb = thumbnails.get(layer.id);
          return (
            <div
              key={layer.id}
              className={`rounded-xl p-2 border transition ${
                isActive
                  ? 'bg-[#16424A]/90 border-[#F3CF7A] shadow-[0_0_12px_rgba(217,164,65,0.25)]'
                  : 'bg-[#0A2126]/75 border-[#D9A441]/25 hover:border-[#D9A441]/60'
              }`}
            >
              <div className="flex items-center gap-2">
                {/* Miniature Live Thumbnail */}
                <button
                  type="button"
                  aria-label={`Select layer ${layer.name}`}
                  onClick={() => doc.setActiveLayer(idx)}
                  className="w-14 h-10 rounded-md overflow-hidden border border-[#D9A441]/45 shrink-0 bg-[#0B1D22]"
                >
                  {thumb && (
                    <img src={thumb} alt="" className="w-full h-full object-cover" />
                  )}
                </button>

                {/* Name + metadata */}
                <div className="flex-1 min-w-0">
                  {renamingIndex === idx ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        doc.renameLayer(idx, renameText);
                        setRenamingIndex(null);
                      }}
                    >
                      <input
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onBlur={() => {
                          doc.renameLayer(idx, renameText);
                          setRenamingIndex(null);
                        }}
                        className="w-full bg-[#0A2126] text-xs text-[#F3E7D2] px-1.5 py-0.5 rounded border border-[#4EDCE6] outline-none"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => doc.setActiveLayer(idx)}
                      onDoubleClick={() => {
                        setRenamingIndex(idx);
                        setRenameText(layer.name);
                      }}
                      className="w-full text-left truncate text-[12px] font-semibold text-[#F3E7D2]"
                    >
                      {layer.clippingMask ? '↳ ' : ''}
                      {layer.name}
                    </button>
                  )}
                  <div className="flex items-center gap-1.5 text-[10px] text-[#C7BBA6]">
                    <span>{LAYER_BLEND_META[layer.blend].displayName}</span>
                    <span>·</span>
                    <span>{Math.round(layer.opacity * 100)}%</span>
                    {layer.alphaLock && <span className="text-[#4EDCE6]">· α</span>}
                  </div>
                </div>

                {/* Visibility & Lock */}
                <button
                  type="button"
                  aria-label={layer.isVisible ? `Hide ${layer.name}` : `Show ${layer.name}`}
                  onClick={() => doc.setLayerVisible(idx, !layer.isVisible)}
                  className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-[#16424A]"
                >
                  {layer.isVisible ? (
                    <IconEye size={15} color="#4EDCE6" />
                  ) : (
                    <IconEyeOff size={15} color="#C7BBA6" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label={layer.locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`}
                  onClick={() => doc.setLayerLocked(idx, !layer.locked)}
                  className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-[#16424A]"
                >
                  {layer.locked ? (
                    <IconLock size={14} color="#F09446" />
                  ) : (
                    <IconUnlock size={14} color="#C7BBA6" />
                  )}
                </button>
              </div>

              {/* Layer row action strip when active */}
              {isActive && (
                <div className="mt-2 pt-1.5 border-t border-[#D9A441]/20 flex items-center justify-between gap-1 text-[10px]">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx >= doc.layers.length - 1}
                      onClick={() => doc.moveLayer(idx, idx + 1)}
                      className="px-1.5 py-0.5 rounded bg-[#0A2126] text-[#F3E7D2] disabled:opacity-35 hover:bg-[#16424A]"
                    >
                      ↑ Up
                    </button>
                    <button
                      type="button"
                      disabled={idx <= 0}
                      onClick={() => doc.moveLayer(idx, idx - 1)}
                      className="px-1.5 py-0.5 rounded bg-[#0A2126] text-[#F3E7D2] disabled:opacity-35 hover:bg-[#16424A]"
                    >
                      ↓ Down
                    </button>
                    <button
                      type="button"
                      onClick={() => doc.duplicateLayer(idx)}
                      className="px-1.5 py-0.5 rounded bg-[#0A2126] text-[#4EDCE6] hover:bg-[#16424A]"
                    >
                      Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingIndex(idx);
                        setRenameText(layer.name);
                      }}
                      className="px-1.5 py-0.5 rounded bg-[#0A2126] text-[#C7BBA6] hover:bg-[#16424A]"
                    >
                      Rename
                    </button>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${layer.name}`}
                    disabled={doc.layers.length <= 1}
                    onClick={() => doc.removeLayer(idx)}
                    className="p-1 rounded hover:bg-[#8F3D18]/60 disabled:opacity-30"
                  >
                    <IconDelete size={14} color="#F09446" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
