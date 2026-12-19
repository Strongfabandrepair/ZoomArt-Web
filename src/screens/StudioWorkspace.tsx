import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BrushCategory,
  BrushPreset,
  BrushSpec,
  DEFAULT_PRESET_ID,
  correspondingEraserFor,
  getPresetById,
} from '../engine/brushes';
import { Camera, formatZoomReadout } from '../engine/camera';
import {
  Bookmark,
  DrawingDocument,
  ShapeKind,
  createInfiniteZoomDemoDocument,
} from '../engine/document';
import {
  DrawingGuideState,
  GUIDE_MODE_LABELS,
  GuideMode,
  SYMMETRY_MODE_LABELS,
  SymmetryMode,
} from '../engine/guides';
import { RecognizedShape } from '../engine/predictiveStroke';
import {
  AppSettings,
  HudPreferences,
  QuickToolsState,
  loadCustomBrushes,
  loadHudPrefs,
  loadQuickTools,
  saveCustomBrushes,
  saveHudPrefs,
  saveProjectToLibrary,
  saveQuickTools,
  saveSessionDocument,
} from '../engine/storage';
import {
  IconDelete,
  IconExport,
  IconHome,
  IconImage,
  IconLayers,
  IconMore,
  IconPencil,
  IconSave,
  IconSelect,
  IconUndo,
  IconRedo,
  IconZoomIn,
  IconZoomOut,
} from '../components/AtelierIcons';
import { BrushPuck } from '../components/BrushPuck';
import { BrushStudioModal } from '../components/BrushStudioModal';
import { LagoonMenu } from '../components/LagoonMenu';
import { LayersPanel } from '../components/LayersPanel';
import { LeftBrushPalette } from '../components/LeftBrushPalette';
import {
  ColorPickerPopover,
  GuidesAndSymmetryPanel,
  HudCustomizeModal,
  PinsPanel,
  QuickToolsPopover,
  ShapesPanel,
} from '../components/StudioPopovers';
import {
  ActiveCanvasTool,
  ZoomableCanvas,
  ZoomableCanvasHandle,
} from '../components/ZoomableCanvas';

interface StudioWorkspaceProps {
  initialDoc: DrawingDocument;
  linkedProjectId?: string;
  settings: AppSettings;
  onOpenHome: () => void;
  onOpenSettings: () => void;
  onOpenLibrary: () => void;
}

type FloatingShell =
  | null
  | 'layers'
  | 'quickTools'
  | 'colorPicker'
  | 'guides'
  | 'pins'
  | 'shapes'
  | 'more';

export const StudioWorkspace: React.FC<StudioWorkspaceProps> = ({
  initialDoc,
  linkedProjectId,
  settings,
  onOpenHome,
  onOpenSettings,
  onOpenLibrary,
}) => {
  const [doc, setDoc] = useState<DrawingDocument>(initialDoc);
  const [projectId, setProjectId] = useState<string | undefined>(linkedProjectId);
  const [revision, setRevision] = useState(0);
  const [camTick, setCamTick] = useState(0);
  const [guideTick, setGuideTick] = useState(0);

  const cameraRef = useRef<Camera>(new Camera(1, 500, 380, initialDoc.levelTree.root));
  const guideRef = useRef<DrawingGuideState>(new DrawingGuideState());
  const canvasHandleRef = useRef<ZoomableCanvasHandle | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [customPresets, setCustomPresets] = useState<BrushPreset[]>(() => loadCustomBrushes());
  const [hudPrefs, setHudPrefs] = useState<HudPreferences>(() => loadHudPrefs());
  const [quickTools, setQuickTools] = useState<QuickToolsState>(() => loadQuickTools());

  const defaultPreset = useMemo(
    () => getPresetById(DEFAULT_PRESET_ID, customPresets)!,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [activePreset, setActivePreset] = useState<BrushPreset>(defaultPreset);
  const [activeSpec, setActiveSpec] = useState<BrushSpec>(() => ({
    ...defaultPreset.spec,
    color: '#16181D',
  }));
  const [lastDrawPreset, setLastDrawPreset] = useState<BrushPreset>(defaultPreset);

  const [activeTool, setActiveTool] = useState<ActiveCanvasTool>('DRAW');
  const [shapeKind, setShapeKind] = useState<ShapeKind>(ShapeKind.RECT);
  const [shapeFilled, setShapeFilled] = useState(false);
  const [symmetryMode, setSymmetryMode] = useState<SymmetryMode>(SymmetryMode.OFF);
  const [radialAxes, setRadialAxes] = useState(6);
  const [predictiveLevel, setPredictiveLevel] = useState(0);
  const [selectionCount, setSelectionCount] = useState(0);
  const [puckPreview, setPuckPreview] = useState<{
    radiusPx: number;
    opacity: number;
    color: string;
  } | null>(null);

  const [uiHidden, setUiHidden] = useState(false);
  const [openDrawerCat, setOpenDrawerCat] = useState<BrushCategory | null>(null);
  const [openShell, setOpenShell] = useState<FloatingShell>(null);
  const [brushStudioOpen, setBrushStudioOpen] = useState(false);
  const [hudCustomizeOpen, setHudCustomizeOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Center camera on first mount & subscribe to doc mutations
  useEffect(() => {
    const cam = cameraRef.current;
    cam.level = doc.levelTree.root;
    const vp = canvasHandleRef.current?.getViewportSize() ?? {
      width: window.innerWidth,
      height: window.innerHeight,
    };
    cam.scale = doc.bookmarks.length > 0 ? doc.bookmarks[0].scale : 1;
    cam.transX = vp.width * 0.5;
    cam.transY = vp.height * 0.5;
    setCamTick((n) => n + 1);

    const unsub = doc.subscribe(() => {
      setRevision((r) => r + 1);
    });
    return unsub;
  }, [doc]);

  // Debounced autosave to localStorage
  useEffect(() => {
    if (!settings.autosaveEnabled) return;
    const timer = window.setTimeout(() => {
      saveSessionDocument(doc);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [doc, revision, settings.autosaveEnabled]);

  const selectPreset = useCallback(
    (preset: BrushPreset) => {
      setActivePreset(preset);
      setActiveSpec((prev) => ({
        ...preset.spec,
        color: preset.spec.erase ? prev.color : prev.color,
      }));
      if (!preset.spec.erase) {
        setLastDrawPreset(preset);
      }
      setActiveTool('DRAW');
      setQuickTools((qt) => {
        const next: QuickToolsState = {
          ...qt,
          recentIds: [preset.id, ...qt.recentIds.filter((id) => id !== preset.id)].slice(0, 8),
        };
        saveQuickTools(next);
        return next;
      });
    },
    [],
  );

  const toggleEraser = useCallback(() => {
    if (activeSpec.erase) {
      selectPreset(lastDrawPreset);
    } else {
      const eraser = correspondingEraserFor(activePreset);
      selectPreset(eraser);
    }
  }, [activeSpec.erase, activePreset, lastDrawPreset, selectPreset]);

  const handleSaveToStudio = useCallback(() => {
    const thumb = canvasHandleRef.current?.captureThumbnail() ?? '';
    const saved = saveProjectToLibrary(doc, thumb, projectId);
    setProjectId(saved.id);
    saveSessionDocument(doc);
    flashNotice(`Saved "${saved.title}" to Your studio`);
  }, [doc, projectId, flashNotice]);

  const handleExportPng = useCallback(() => {
    const dataUrl = canvasHandleRef.current?.exportPngDataUrl();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${(doc.title || 'zoomart').replace(/\s+/g, '_').toLowerCase()}.png`;
    a.click();
    flashNotice('Exported PNG snapshot');
  }, [doc.title, flashNotice]);

  const handleImportImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const img = new Image();
      img.onload = () => {
        const aspect = img.width / Math.max(1, img.height);
        const vp = canvasHandleRef.current?.getViewportSize() ?? { width: 1000, height: 700 };
        doc.importImageOnNewLayer(dataUrl, aspect, cameraRef.current, vp.width, vp.height);
        flashNotice('Imported image onto new layer');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const cycleSymmetry = useCallback(() => {
    const order = [
      SymmetryMode.OFF,
      SymmetryMode.VERTICAL,
      SymmetryMode.HORIZONTAL,
      SymmetryMode.QUAD,
      SymmetryMode.RADIAL,
    ];
    setSymmetryMode((cur) => {
      const next = order[(order.indexOf(cur) + 1) % order.length];
      flashNotice(`Symmetry: ${SYMMETRY_MODE_LABELS[next]}`);
      return next;
    });
  }, [flashNotice]);

  const handleLagoonAction = useCallback(
    (action: string) => {
      switch (action) {
        case 'save_project':
          handleSaveToStudio();
          break;
        case 'export_png':
          handleExportPng();
          break;
        case 'load_demo': {
          const demo = createInfiniteZoomDemoDocument();
          setDoc(demo);
          setProjectId(undefined);
          flashNotice('Loaded Orbital Cosmos infinite-zoom demo (3 levels)');
          break;
        }
        case 'new_canvas': {
          const fresh = new DrawingDocument('Untitled Artwork');
          setDoc(fresh);
          setProjectId(undefined);
          flashNotice('Started a fresh infinite canvas');
          break;
        }
        case 'go_home':
          saveSessionDocument(doc);
          onOpenHome();
          break;
        case 'undo':
          doc.undo();
          break;
        case 'redo':
          doc.redo();
          break;
        case 'tool_select':
          setActiveTool((t) => (t === 'SELECT' ? 'DRAW' : 'SELECT'));
          break;
        case 'tool_shapes':
          setActiveTool('SHAPE');
          setOpenShell('shapes');
          break;
        case 'clear_layer':
          if (doc.clearActiveLayer()) flashNotice(`Cleared ${doc.activeLayer.name}`);
          break;
        case 'open_brush_studio':
          setBrushStudioOpen(true);
          break;
        case 'open_color_picker':
          setOpenShell('colorPicker');
          break;
        case 'tool_eyedropper':
          setActiveTool('EYEDROPPER');
          flashNotice('Tap canvas to sample color');
          break;
        case 'toggle_eraser':
          toggleEraser();
          break;
        case 'open_guides':
          setOpenShell('guides');
          break;
        case 'guide_ruler':
          guideRef.current.mode =
            guideRef.current.mode === GuideMode.STRAIGHT_RULER
              ? GuideMode.NONE
              : GuideMode.STRAIGHT_RULER;
          setGuideTick((t) => t + 1);
          break;
        case 'guide_ellipse':
          guideRef.current.mode =
            guideRef.current.mode === GuideMode.ELLIPSE_GUIDE
              ? GuideMode.NONE
              : GuideMode.ELLIPSE_GUIDE;
          setGuideTick((t) => t + 1);
          break;
        case 'guide_perspective':
          guideRef.current.mode =
            guideRef.current.mode === GuideMode.PERSPECTIVE_GRID
              ? GuideMode.NONE
              : GuideMode.PERSPECTIVE_GRID;
          setGuideTick((t) => t + 1);
          break;
        case 'cycle_symmetry':
          cycleSymmetry();
          break;
        case 'open_pins':
          setOpenShell('pins');
          break;
        case 'zoom_in':
          canvasHandleRef.current?.zoomBy(2);
          break;
        case 'zoom_out':
          canvasHandleRef.current?.zoomBy(0.5);
          break;
        case 'reset_zoom':
          canvasHandleRef.current?.resetZoom();
          break;
        case 'fit_screen':
          canvasHandleRef.current?.fitToScreen();
          break;
      }
    },
    [doc, handleSaveToStudio, handleExportPng, onOpenHome, toggleEraser, cycleSymmetry, flashNotice],
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) doc.redo();
        else doc.undo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        doc.redo();
      } else if (e.key.toLowerCase() === 'e') {
        toggleEraser();
      } else if (e.key === '[') {
        setActiveSpec((s) => ({ ...s, baseWidthWorld: Math.max(1, s.baseWidthWorld * 0.85) }));
      } else if (e.key === ']') {
        setActiveSpec((s) => ({ ...s, baseWidthWorld: Math.min(160, s.baseWidthWorld * 1.18) }));
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setUiHidden((h) => !h);
      } else if (e.key === '0') {
        canvasHandleRef.current?.resetZoom();
      } else if (e.key === 'Escape') {
        setOpenShell(null);
        setOpenDrawerCat(null);
        setBrushStudioOpen(false);
        setHudCustomizeOpen(false);
        if (activeTool !== 'DRAW') setActiveTool('DRAW');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doc, toggleEraser, activeTool]);

  const zoomReadout = useMemo(
    () => formatZoomReadout(cameraRef.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [camTick, doc],
  );

  const activeModeLabel = useMemo(() => {
    if (activeTool === 'SELECT') return `Select · ${selectionCount} chosen`;
    if (activeTool === 'SHAPE') return `Shape · ${shapeKind}`;
    if (activeTool === 'EYEDROPPER') return 'Eyedropper · Sample';
    if (activeTool === 'PAN') return 'Pan Camera';
    const parts = [activePreset.name];
    if (predictiveLevel > 0) parts.push(`P${predictiveLevel}`);
    if (guideRef.current.mode !== GuideMode.NONE) parts.push(GUIDE_MODE_LABELS[guideRef.current.mode]);
    if (symmetryMode !== SymmetryMode.OFF) parts.push(SYMMETRY_MODE_LABELS[symmetryMode]);
    return parts.join(' · ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTool, selectionCount, shapeKind, activePreset.name, predictiveLevel, guideTick, symmetryMode]);

  const handlePuckCenterTap = () => {
    if (hudPrefs.puckCenterAction === 'undo') {
      doc.undo();
    } else if (hudPrefs.puckCenterAction === 'fit_view') {
      canvasHandleRef.current?.fitToScreen();
    } else {
      toggleEraser();
    }
  };

  return (
    <div
      data-testid="studio-workspace"
      data-zoom-level={cameraRef.current.level.depth}
      data-stroke-count={doc.totalStrokeCount()}
      className="relative w-full h-full overflow-hidden bg-[#0D0C0B] select-none"
    >
      {/* Hidden File Input for Image Import */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handleImportImage}
        className="hidden"
      />

      {/* Full-Bleed Infinite-Zoom Canvas */}
      <ZoomableCanvas
        ref={canvasHandleRef}
        doc={doc}
        camera={cameraRef.current}
        brushSpec={activeSpec}
        activeTool={activeTool}
        shapeKind={shapeKind}
        shapeFilled={shapeFilled}
        paperTheme={settings.canvasTheme}
        showGrid={settings.showSubtleGrid}
        guide={guideRef.current}
        symmetryMode={symmetryMode}
        radialAxes={radialAxes}
        predictiveLevel={predictiveLevel}
        puckPreview={puckPreview}
        revision={revision}
        cameraTick={camTick}
        onCameraChange={() => setCamTick((t) => t + 1)}
        onColorPicked={(hex) => {
          setActiveSpec((s) => ({ ...s, color: hex }));
          setActiveTool('DRAW');
          flashNotice(`Sampled ${hex}`);
        }}
        onSelectionChange={(cnt) => setSelectionCount(cnt)}
        onRecognizedShape={(shape: RecognizedShape) =>
          flashNotice(`Predictive Stroke snapped: ${shape}`)
        }
      />

      {/* ==================== OVERLAY LAYER (Strict Gesture Isolation) ==================== */}
      <div className="pointer-events-none fixed inset-0 z-20">
        {/* TOP FLOATING PILL TOOLBAR (matches ref_canvas_hud.JPG) */}
        {!uiHidden && (
          <header className="pointer-events-none fixed top-2.5 inset-x-2 flex justify-center z-30">
            <div
              data-testid="top-toolbar"
              className="pointer-events-auto atelier-enamel rounded-2xl px-1.5 py-1 sm:px-2 sm:py-1.5 flex items-center gap-0.5 sm:gap-1 max-w-full"
            >
              {/* Hide Tools Sculpted Capsule */}
              <button
                type="button"
                aria-label="Hide tools"
                onClick={() => {
                  setOpenShell(null);
                  setOpenDrawerCat(null);
                  setUiHidden(true);
                }}
                className="atelier-sculpted-pill rounded-xl px-2 sm:px-3 min-h-[42px] sm:min-h-[44px] text-[11px] sm:text-[12px] font-medium text-[#F3E7D2] hover:brightness-110 transition whitespace-nowrap shrink-0"
              >
                <span className="sm:hidden">Hide</span>
                <span className="hidden sm:inline">Hide tools</span>
              </button>

              {/* Quick Tools (Burnished Copper Active) */}
              <TopPillButton
                label="Quick Tools"
                shortLabel="Tools"
                active={openShell === 'quickTools'}
                onClick={() => setOpenShell((s) => (s === 'quickTools' ? null : 'quickTools'))}
                icon={<IconPencil size={18} color={openShell === 'quickTools' ? '#FCE4A6' : '#4EDCE6'} />}
              />

              {/* Undo / Redo */}
              {hudPrefs.visibleTopTools.undo && (
                <TopPillButton
                  label="Undo"
                  disabled={!doc.canUndo}
                  onClick={() => doc.undo()}
                  icon={<IconUndo size={18} color="#4EDCE6" />}
                />
              )}
              {hudPrefs.visibleTopTools.redo && (
                <TopPillButton
                  label="Redo"
                  disabled={!doc.canRedo}
                  onClick={() => doc.redo()}
                  icon={<IconRedo size={18} color="#4EDCE6" />}
                />
              )}

              {/* Select + Contextual Delete */}
              {hudPrefs.visibleTopTools.select && (
                <TopPillButton
                  label="Select"
                  active={activeTool === 'SELECT'}
                  onClick={() => {
                    if (activeTool === 'SELECT') {
                      canvasHandleRef.current?.clearSelection();
                      setActiveTool('DRAW');
                    } else {
                      setActiveTool('SELECT');
                    }
                  }}
                  icon={<IconSelect size={18} color={activeTool === 'SELECT' ? '#FCE4A6' : '#4EDCE6'} />}
                />
              )}
              {activeTool === 'SELECT' && selectionCount > 0 && (
                <TopPillButton
                  label="Delete"
                  active
                  onClick={() => canvasHandleRef.current?.deleteSelection()}
                  icon={<IconDelete size={18} color="#FCE4A6" />}
                />
              )}

              {/* Layers */}
              {hudPrefs.visibleTopTools.layers && (
                <TopPillButton
                  label="Layers"
                  active={openShell === 'layers'}
                  onClick={() => setOpenShell((s) => (s === 'layers' ? null : 'layers'))}
                  icon={<IconLayers size={18} color={openShell === 'layers' ? '#FCE4A6' : '#4EDCE6'} />}
                />
              )}

              {/* Image Import (desktop pill; also available in More on compact phones) */}
              {hudPrefs.visibleTopTools.image && (
                <TopPillButton
                  label="Image"
                  className="hidden sm:flex"
                  onClick={() => imageInputRef.current?.click()}
                  icon={<IconImage size={18} color="#4EDCE6" />}
                />
              )}

              {/* Export PNG (desktop pill; also available in More on compact phones) */}
              {hudPrefs.visibleTopTools.exportPng && (
                <TopPillButton
                  label="Export"
                  className="hidden sm:flex"
                  onClick={handleExportPng}
                  icon={<IconExport size={18} color="#4EDCE6" />}
                />
              )}

              {/* More Overflow */}
              <TopPillButton
                label="More"
                active={openShell === 'more'}
                onClick={() => setOpenShell((s) => (s === 'more' ? null : 'more'))}
                icon={<IconMore size={18} color={openShell === 'more' ? '#FCE4A6' : '#4EDCE6'} />}
              />
            </div>
          </header>
        )}

        {/* LEFT FLOATING BRUSH PALETTE + DRAWER */}
        {!uiHidden && hudPrefs.showLeftPalette && (
          <div className="pointer-events-none fixed left-2.5 top-[72px] z-20">
            <LeftBrushPalette
              activePreset={activePreset}
              customPresets={customPresets}
              activeColor={activeSpec.color}
              openDrawerCategory={openDrawerCat}
              onToggleDrawer={(cat) => {
                setOpenDrawerCat(cat);
                if (cat) setOpenShell(null);
              }}
              onSelectPreset={(preset) => {
                selectPreset(preset);
                setOpenDrawerCat(null);
              }}
              onOpenBrushStudio={() => {
                setOpenDrawerCat(null);
                setBrushStudioOpen(true);
              }}
              onOpenColorPicker={() => {
                setOpenDrawerCat(null);
                setOpenShell((s) => (s === 'colorPicker' ? null : 'colorPicker'));
              }}
              onToggleEraser={toggleEraser}
            />
          </div>
        )}

        {/* TOP-RIGHT FLOATING BRUSH PUCK MEDALLION */}
        {!uiHidden && hudPrefs.showBrushPuck && (
          <div className="pointer-events-none fixed right-3 top-[74px] z-20">
            <BrushPuck
              brushSize={activeSpec.baseWidthWorld}
              opacity={activeSpec.opacity}
              color={activeSpec.color}
              isEraser={activeSpec.erase}
              onChangeSize={(size) => setActiveSpec((s) => ({ ...s, baseWidthWorld: size }))}
              onChangeOpacity={(op) => setActiveSpec((s) => ({ ...s, opacity: op }))}
              onChangeColor={(hex) => setActiveSpec((s) => ({ ...s, color: hex }))}
              onCenterTap={handlePuckCenterTap}
              onOpenColorPicker={() =>
                setOpenShell((s) => (s === 'colorPicker' ? null : 'colorPicker'))
              }
              onPreviewChange={setPuckPreview}
            />
          </div>
        )}

        {/* FLOATING ANCHORED SHELLS (Layers, Quick Tools, Color Picker, Guides, Pins, Shapes, More) */}
        {!uiHidden && openShell === 'layers' && (
          <div className="pointer-events-none fixed right-3 top-[214px] sm:top-[76px] z-30">
            <LayersPanel
              doc={doc}
              camera={cameraRef.current}
              viewport={canvasHandleRef.current?.getViewportSize() ?? { width: 1000, height: 700 }}
              revision={revision}
              onClose={() => setOpenShell(null)}
            />
          </div>
        )}

        {!uiHidden && openShell === 'quickTools' && (
          <div className="pointer-events-none fixed top-[68px] left-1/2 -translate-x-1/2 z-30">
            <QuickToolsPopover
              quickTools={quickTools}
              customPresets={customPresets}
              activePresetId={activePreset.id}
              predictiveLevel={predictiveLevel}
              guideMode={guideRef.current.mode}
              symmetryMode={symmetryMode}
              onSelectPreset={selectPreset}
              onSetPredictiveLevel={setPredictiveLevel}
              onOpenGuidesPanel={() => setOpenShell('guides')}
              onOpenShapesPanel={() => {
                setActiveTool('SHAPE');
                setOpenShell('shapes');
              }}
              onOpenPinsPanel={() => setOpenShell('pins')}
              onOpenBrushStudio={() => setBrushStudioOpen(true)}
              onOpenHudCustomize={() => setHudCustomizeOpen(true)}
              onClose={() => setOpenShell(null)}
            />
          </div>
        )}

        {!uiHidden && openShell === 'colorPicker' && (
          <div className="pointer-events-none fixed left-[78px] top-[180px] z-30">
            <ColorPickerPopover
              color={activeSpec.color}
              onChangeColor={(hex) => setActiveSpec((s) => ({ ...s, color: hex }))}
              onActivateEyedropper={() => {
                setActiveTool('EYEDROPPER');
                flashNotice('Click anywhere on the canvas to sample color');
              }}
              onClose={() => setOpenShell(null)}
            />
          </div>
        )}

        {!uiHidden && openShell === 'guides' && (
          <div className="pointer-events-none fixed right-3 top-[214px] sm:top-[76px] z-30">
            <GuidesAndSymmetryPanel
              guide={guideRef.current}
              symmetryMode={symmetryMode}
              radialAxes={radialAxes}
              onGuideMutated={() => setGuideTick((t) => t + 1)}
              onSetSymmetryMode={setSymmetryMode}
              onSetRadialAxes={setRadialAxes}
              onClose={() => setOpenShell(null)}
            />
          </div>
        )}

        {!uiHidden && openShell === 'pins' && (
          <div className="pointer-events-none fixed right-3 bottom-[84px] z-30">
            <PinsPanel
              bookmarks={doc.bookmarks}
              onAddPin={(lbl) => {
                const vp = canvasHandleRef.current?.getViewportSize() ?? { width: 1000, height: 700 };
                doc.addBookmark(lbl, cameraRef.current, vp.width, vp.height);
                flashNotice('Pinned current zoom location');
              }}
              onFlyToPin={(bm: Bookmark) => {
                canvasHandleRef.current?.flyToBookmark(bm);
              }}
              onRemovePin={(id) => doc.removeBookmark(id)}
              onClose={() => setOpenShell(null)}
            />
          </div>
        )}

        {!uiHidden && openShell === 'shapes' && (
          <div className="pointer-events-none fixed top-[68px] left-1/2 -translate-x-1/2 z-30">
            <ShapesPanel
              shapeKind={shapeKind}
              shapeFilled={shapeFilled}
              onSetShapeKind={setShapeKind}
              onSetShapeFilled={setShapeFilled}
              onDone={() => {
                setOpenShell(null);
                setActiveTool('DRAW');
              }}
            />
          </div>
        )}

        {!uiHidden && openShell === 'more' && (
          <div
            role="menu"
            aria-label="More Studio Actions"
            className="pointer-events-auto fixed top-[68px] right-3 sm:right-auto sm:left-1/2 sm:translate-x-[100px] z-30 atelier-enamel rounded-2xl w-56 p-1.5 flex flex-col gap-0.5"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenShell(null);
                handleSaveToStudio();
              }}
              className="px-3 py-2 rounded-lg text-left text-xs text-[#F3E7D2] hover:bg-[#C8652B]/70 flex items-center gap-2"
            >
              <IconSave size={15} color="#4EDCE6" />
              <span>Save to Your studio</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenShell(null);
                imageInputRef.current?.click();
              }}
              className="px-3 py-2 rounded-lg text-left text-xs text-[#F3E7D2] hover:bg-[#C8652B]/70 flex items-center gap-2 sm:hidden"
            >
              <IconImage size={15} color="#4EDCE6" />
              <span>Import Image</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenShell(null);
                handleExportPng();
              }}
              className="px-3 py-2 rounded-lg text-left text-xs text-[#F3E7D2] hover:bg-[#C8652B]/70 flex items-center gap-2 sm:hidden"
            >
              <IconExport size={15} color="#4EDCE6" />
              <span>Export PNG</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenShell('pins');
              }}
              className="px-3 py-2 rounded-lg text-left text-xs text-[#F3E7D2] hover:bg-[#C8652B]/70"
            >
              Zoom Bookmarks (Pins)
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenShell('guides');
              }}
              className="px-3 py-2 rounded-lg text-left text-xs text-[#F3E7D2] hover:bg-[#C8652B]/70"
            >
              Drawing Guides & Symmetry
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenShell(null);
                setBrushStudioOpen(true);
              }}
              className="px-3 py-2 rounded-lg text-left text-xs text-[#F3E7D2] hover:bg-[#C8652B]/70"
            >
              Custom Brush Studio
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenShell(null);
                setHudCustomizeOpen(true);
              }}
              className="px-3 py-2 rounded-lg text-left text-xs text-[#F3E7D2] hover:bg-[#C8652B]/70"
            >
              Customize HUD
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenShell(null);
                handleLagoonAction('load_demo');
              }}
              className="px-3 py-2 rounded-lg text-left text-xs text-[#F3CF7A] hover:bg-[#C8652B]/70"
            >
              Load Orbital Cosmos Demo
            </button>
            <div className="h-px bg-[#D9A441]/25 my-1" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                saveSessionDocument(doc);
                onOpenLibrary();
              }}
              className="px-3 py-2 rounded-lg text-left text-xs text-[#F3E7D2] hover:bg-[#C8652B]/70"
            >
              Your studio (Library)
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                saveSessionDocument(doc);
                onOpenSettings();
              }}
              className="px-3 py-2 rounded-lg text-left text-xs text-[#F3E7D2] hover:bg-[#C8652B]/70"
            >
              Studio Settings
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                saveSessionDocument(doc);
                onOpenHome();
              }}
              className="px-3 py-2 rounded-lg text-left text-xs text-[#C7BBA6] hover:bg-[#16424A] flex items-center gap-2"
            >
              <IconHome size={14} color="#4EDCE6" />
              <span>Back to Title Screen</span>
            </button>
          </div>
        )}

        {/* CORNER LAGOON MARKING MENU (Always accessible even when UI is hidden) */}
        {hudPrefs.showLagoon && (
          <LagoonMenu
            mirrored={settings.lagoonMirrored}
            uiHidden={uiHidden}
            onToggleUiHidden={() => setUiHidden((h) => !h)}
            onAction={handleLagoonAction}
          />
        )}

        {/* BOTTOM-RIGHT ACTIVE MODE BADGE & SCULPTED ZOOM/LEVEL CAPSULE */}
        <div
          className={`pointer-events-none fixed bottom-3 z-20 flex flex-col gap-1.5 ${
            settings.lagoonMirrored ? 'left-3 items-start' : 'right-3 items-end'
          }`}
        >
          {/* Transient feedback notice */}
          {notice && (
            <div
              role="status"
              className="pointer-events-none px-3 py-1 rounded-full bg-[#0A2126]/92 border border-[#4EDCE6]/60 text-[11px] font-medium text-[#F3E7D2] shadow-lg"
            >
              {notice}
            </div>
          )}

          {/* Persistent Active Mode Pill */}
          <div
            data-testid="active-mode-badge"
            className="pointer-events-auto atelier-sculpted-pill rounded-full px-3 py-1 text-[11px] font-medium text-[#F3E7D2] flex items-center gap-1.5"
          >
            <span
              className="w-2 h-2 rounded-full border border-[#FCE4A6]"
              style={{ backgroundColor: activeSpec.erase ? '#F09446' : activeSpec.color }}
            />
            <span>{activeModeLabel}</span>
          </div>

          {/* Diamond-Capped Zoom & Nested Level Readout Capsule */}
          <div className="pointer-events-auto atelier-sculpted-pill rounded-full px-1.5 py-1 flex items-center gap-1">
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out"
              onClick={() => canvasHandleRef.current?.zoomBy(0.5)}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[#16424A] transition"
            >
              <IconZoomOut size={15} color="#4EDCE6" />
            </button>
            <button
              type="button"
              data-testid="zoom-readout"
              aria-label={`Current zoom ${zoomReadout}. Click to open Zoom Pins`}
              onClick={() => setOpenShell((s) => (s === 'pins' ? null : 'pins'))}
              className="px-2 py-0.5 text-[12px] font-semibold tracking-wide text-[#F3CF7A] hover:text-[#FCE4A6] font-mono"
            >
              {zoomReadout}
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in"
              onClick={() => canvasHandleRef.current?.zoomBy(2)}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[#16424A] transition"
            >
              <IconZoomIn size={15} color="#4EDCE6" />
            </button>
          </div>
        </div>
      </div>

      {/* CUSTOM BRUSH STUDIO MODAL */}
      {brushStudioOpen && (
        <BrushStudioModal
          preset={activePreset}
          spec={activeSpec}
          onUpdateSpec={setActiveSpec}
          onSaveCustomPreset={(custom) => {
            const next = [custom, ...customPresets.filter((p) => p.id !== custom.id)];
            setCustomPresets(next);
            saveCustomBrushes(next);
            selectPreset(custom);
          }}
          onClose={() => setBrushStudioOpen(false)}
        />
      )}

      {/* HUD CUSTOMIZATION MODAL */}
      {hudCustomizeOpen && (
        <HudCustomizeModal
          prefs={hudPrefs}
          onChange={(next) => {
            setHudPrefs(next);
            saveHudPrefs(next);
          }}
          onClose={() => setHudCustomizeOpen(false)}
        />
      )}
    </div>
  );
};

interface TopPillButtonProps {
  label: string;
  shortLabel?: string;
  icon: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  className?: string;
  onClick: () => void;
}

const TopPillButton: React.FC<TopPillButtonProps> = ({
  label,
  shortLabel,
  icon,
  active,
  disabled,
  className = '',
  onClick,
}) => (
  <button
    type="button"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className={`min-w-[42px] sm:min-w-[50px] min-h-[42px] sm:min-h-[44px] px-1 sm:px-2 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition active:scale-95 shrink-0 disabled:opacity-35 disabled:cursor-not-allowed ${
      active
        ? 'atelier-active-copper text-[#FCE4A6]'
        : 'text-[#F3E7D2] hover:bg-[#16424A]/80'
    } ${className}`}
  >
    {icon}
    <span className="text-[9.5px] sm:text-[10px] font-medium leading-none whitespace-nowrap">
      {shortLabel ? (
        <>
          <span className="sm:hidden">{shortLabel}</span>
          <span className="hidden sm:inline">{label}</span>
        </>
      ) : (
        label
      )}
    </span>
  </button>
);
