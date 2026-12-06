/**
 * Infographic maker canvas tool: layers, drawing, zoom/pan, presets and PNG export.
 * Route /staff/events/infographic-maker (via StaffInfographicMakerPage), staff with the
 * staff.events.infographic-maker permission, while INFOGRAPHIC_MAKER_ENABLED is on.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { OsrsAssetBrowserModal } from '@/components/staff/OsrsAssetBrowserModal';
import { auditBeacon } from '@/lib/auditBeacon';
import { osrsAssetUrl, type OsrsAsset } from '@/lib/osrsAssetCatalog';
import {
  applyResizeDrag,
  drawLayer,
  drawSelectionHandles,
  hitTestLayer,
  resizeHandleAt,
  type ResizeOrigin,
} from './infographic/canvas';
import { InfographicFileBar } from './infographic/InfographicFileBar';
import { InfographicHelpModal } from './infographic/InfographicHelpModal';
import { InfographicToolbar } from './infographic/InfographicToolbar';
import { InspectPanel } from './infographic/InspectPanel';
import {
  LAYER_TYPES,
  RUNESCAPE_FONT_FACES,
  applyMeasuredTextSize,
  createLayer,
  getLayerBounds,
  loadImage,
  type CircleLayer,
  type Layer,
  type LineLayer,
  type TextLayer,
} from './infographic/layers';

export function InfographicMakerPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [layers, setLayers] = useState<Layer[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(-1);
  const [currentTool, setCurrentTool] = useState<string>('select');
  const [canvasSize, setCanvasSize] = useState({ width: 1280, height: 720 });
  const [zoom, setZoom] = useState(100);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [bgTransparent, setBgTransparent] = useState(false);
  const [showAssetBrowser, setShowAssetBrowser] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [overlayPanel, setOverlayPanel] = useState<'inspect' | null>('inspect');
  const [rightMinimized, setRightMinimized] = useState(false);

  // Undo/Redo
  const [undoStack, setUndoStack] = useState<Layer[][]>([]);
  const [redoStack, setRedoStack] = useState<Layer[][]>([]);

  // Pan state for dragging the canvas view
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0 });

  // Drag state for layers (refs so click→drag works before selectedIdx re-renders)
  const isDragging = useRef(false);
  const dragLayerIdx = useRef(-1);
  const dragStart = useRef({ x: 0, y: 0 });
  const dragOffset = useRef({ x: 0, y: 0 });
  const resizeHandle = useRef<string | null>(null);
  const startLayer = useRef<Layer | null>(null);
  const resizeOrigin = useRef<ResizeOrigin | null>(null);
  const currentToolRef = useRef(currentTool);
  currentToolRef.current = currentTool;

  const saveState = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-49), layers.map((l) => ({ ...l }))]);
    setRedoStack([]);
  }, [layers]);

  const undo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, layers.map((l) => ({ ...l }))]);
    setUndoStack((u) => u.slice(0, -1));
    setLayers(prev);
    setSelectedIdx(-1);
  }, [undoStack, layers]);

  const redo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, layers.map((l) => ({ ...l }))]);
    setRedoStack((r) => r.slice(0, -1));
    setLayers(next);
    setSelectedIdx(-1);
  }, [redoStack, layers]);

  /**
   * Draws the document at 1:1 into the canvas buffer.
   * Zoom/pan are CSS transforms on the frame so export stays clean and zoom is always visible.
   */
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!bgTransparent) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    layers.forEach((layer) => drawLayer(ctx, layer));

    if (selectedIdx >= 0 && selectedIdx < layers.length) {
      drawSelectionHandles(ctx, layers[selectedIdx], canvas);
    }
  }, [layers, selectedIdx, bgColor, bgTransparent, canvasSize]);

  // Auto-render (includes canvasSize — buffer resize clears pixels until redrawn)
  useEffect(() => {
    render();
  }, [render]);

  // Fit canvas with ResizeObserver - fixed size, no zoom scaling on CSS
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;

    const updateSize = () => {
      const rect = wrap.getBoundingClientRect();
      const padding = 32;
      const availW = Math.max(rect.width - padding, 100);
      const availH = Math.max(rect.height - padding, 100);

      const scaleToFit = Math.min(availW / canvasSize.width, availH / canvasSize.height, 1);

      canvas.style.width = Math.round(canvasSize.width * scaleToFit) + 'px';
      canvas.style.height = Math.round(canvasSize.height * scaleToFit) + 'px';
      render();
    };

    updateSize();

    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(wrap);

    return () => resizeObserver.disconnect();
  }, [canvasSize, render]);

  /**
   * Maps client pointer position to document pixels.
   * `getBoundingClientRect` already includes the CSS zoom/pan transform.
   */
  const getCanvasCoordsFromClient = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) * canvas.width) / rect.width,
      y: ((clientY - rect.top) * canvas.height) / rect.height,
    };
  }, []);

  /**
   * Maps a mouse event to document pixels.
   */
  const getCanvasCoords = useCallback(
    (e: { clientX: number; clientY: number }) => getCanvasCoordsFromClient(e.clientX, e.clientY),
    [getCanvasCoordsFromClient],
  );

  const resetView = useCallback(() => {
    setZoom(100);
    setPanOffset({ x: 0, y: 0 });
  }, []);

  // Pointer handlers (mouse + touch)
  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      // Middle/right mouse used for pan elsewhere; ignore non-primary for edit.
      if (e.button !== 0) return;

      e.currentTarget.setPointerCapture(e.pointerId);
      // Stop the canvas well from scrolling while we drag/resize on touch.
      if (e.pointerType === 'touch') e.preventDefault();

      const { x, y } = getCanvasCoords(e);

      if (currentTool === 'select') {
        // Check resize handle
        if (selectedIdx >= 0 && !layers[selectedIdx].locked) {
          const handle = resizeHandleAt(canvasRef.current, x, y, layers[selectedIdx]);
          if (handle) {
            saveState();
            resizeHandle.current = handle;
            dragLayerIdx.current = selectedIdx;
            isDragging.current = true;
            dragStart.current = { x, y };
            const ctx = canvasRef.current?.getContext('2d') ?? null;
            const bounds = getLayerBounds(layers[selectedIdx], ctx);
            resizeOrigin.current = {
              handle,
              fontSize:
                layers[selectedIdx].type === 'text'
                  ? (layers[selectedIdx] as TextLayer).fontSize
                  : 0,
              bounds,
            };
            return;
          }
        }

        // Find clicked layer
        let found = -1;
        for (let i = layers.length - 1; i >= 0; i--) {
          if (hitTestLayer(canvasRef.current, layers[i], x, y)) {
            found = i;
            if (!layers[i].locked) {
              saveState();
              dragLayerIdx.current = i;
              isDragging.current = true;
              dragStart.current = { x, y };
              dragOffset.current = { x: x - layers[i].x, y: y - layers[i].y };
            }
            break;
          }
        }
        setSelectedIdx(found);
      } else if (currentTool === 'rect') {
        saveState();
        const layer = createLayer(LAYER_TYPES.RECT, { x, y, width: 0, height: 0 });
        setLayers((prev) => [...prev, layer]);
        setSelectedIdx(layers.length);
        dragLayerIdx.current = layers.length;
        startLayer.current = layer;
        isDragging.current = true;
        dragStart.current = { x, y };
      } else if (currentTool === 'text') {
        saveState();
        const layer = createLayer(LAYER_TYPES.TEXT, { x, y }) as TextLayer;
        const ctx = canvasRef.current?.getContext('2d');
        const sized = ctx ? applyMeasuredTextSize(ctx, layer) : layer;
        setLayers((prev) => [...prev, sized]);
        setSelectedIdx(layers.length);
      } else if (currentTool === 'circle') {
        saveState();
        const layer = createLayer(LAYER_TYPES.CIRCLE, { x, y, radius: 0 });
        setLayers((prev) => [...prev, layer]);
        setSelectedIdx(layers.length);
        dragLayerIdx.current = layers.length;
        startLayer.current = layer;
        isDragging.current = true;
        dragStart.current = { x, y };
      } else if (currentTool === 'line') {
        saveState();
        const layer = createLayer(LAYER_TYPES.LINE, { x, y, x2: x, y2: y });
        setLayers((prev) => [...prev, layer]);
        setSelectedIdx(layers.length);
        dragLayerIdx.current = layers.length;
        startLayer.current = layer;
        isDragging.current = true;
        dragStart.current = { x, y };
      }
    },
    [currentTool, layers, selectedIdx, getCanvasCoords, saveState],
  );

  const handlePointerMove = useCallback(
    (e: { clientX: number; clientY: number }) => {
      if (!isDragging.current) return;
      const { x, y } = getCanvasCoords(e);
      const tool = currentToolRef.current;
      const idx = dragLayerIdx.current;

      if (tool === 'select' && idx >= 0) {
        setLayers((prev) => {
          if (idx < 0 || idx >= prev.length) return prev;
          const updated = [...prev];
          const layer = { ...updated[idx] };

          if (resizeHandle.current) {
            applyResizeDrag(
              layer as Layer,
              resizeHandle.current,
              resizeOrigin.current,
              dragStart.current,
              x,
              y,
              canvasRef.current,
            );
          } else {
            layer.x = x - dragOffset.current.x;
            layer.y = y - dragOffset.current.y;
          }

          updated[idx] = layer as Layer;
          return updated;
        });
      } else if (tool === 'rect' && startLayer.current) {
        setLayers((prev) => {
          const updated = [...prev];
          const layer = { ...updated[updated.length - 1] };
          layer.width = x - dragStart.current.x;
          layer.height = y - dragStart.current.y;
          updated[updated.length - 1] = layer;
          return updated;
        });
      } else if (tool === 'circle' && startLayer.current) {
        setLayers((prev) => {
          const updated = [...prev];
          const layer = { ...updated[updated.length - 1] } as CircleLayer;
          const dx = x - dragStart.current.x;
          const dy = y - dragStart.current.y;
          layer.radius = Math.sqrt(dx * dx + dy * dy);
          updated[updated.length - 1] = layer;
          return updated;
        });
      } else if (tool === 'line' && startLayer.current) {
        setLayers((prev) => {
          const updated = [...prev];
          const layer = { ...updated[updated.length - 1] } as LineLayer;
          layer.x2 = x;
          layer.y2 = y;
          updated[updated.length - 1] = layer;
          return updated;
        });
      }
    },
    [getCanvasCoords],
  );

  const handlePointerUp = useCallback(() => {
    isDragging.current = false;
    dragLayerIdx.current = -1;
    startLayer.current = null;
    resizeHandle.current = null;
    resizeOrigin.current = null;
  }, []);

  // Keep drags alive if pointer capture is lost (scroll well / browser quirks).
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (!isDragging.current) return;
      handlePointerMove(event);
    };
    const onUp = () => {
      if (!isDragging.current) return;
      handlePointerUp();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [handlePointerMove, handlePointerUp]);

  // Handle file upload
  const handleFiles = useCallback(
    async (files: FileList) => {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const reader = new FileReader();
        reader.onload = async (e) => {
          try {
            const img = await loadImage(e.target?.result as string);
            saveState();
            const layer = createLayer(LAYER_TYPES.IMAGE, {
              name: file.name,
              image: img,
              src: e.target?.result as string,
              width: Math.min(img.width, canvasSize.width / 2),
              height:
                Math.min(img.height, canvasSize.height / 2) *
                (Math.min(img.width, canvasSize.width / 2) / img.width),
            });
            setLayers((prev) => [...prev, layer]);
            setSelectedIdx(layers.length);
          } catch {
            // Image decode failed — skip adding the layer.
          }
        };
        reader.readAsDataURL(file);
      }
    },
    [canvasSize, layers.length, saveState],
  );

  // Add icon from modal
  const addOsrsAsset = useCallback(
    async (asset: OsrsAsset) => {
      const url = osrsAssetUrl(asset.file);
      try {
        const img = await loadImage(url);
        saveState();
        // Upscale tiny wiki sprites so they are usable on HD canvases.
        const scale = Math.max(1, Math.min(4, Math.round(48 / Math.max(img.width, 1))));
        const layer = createLayer(LAYER_TYPES.IMAGE, {
          name: asset.name,
          image: img,
          src: url,
          width: img.width * scale,
          height: img.height * scale,
        });
        setLayers((prev) => [...prev, layer]);
        setSelectedIdx(layers.length);
        setShowAssetBrowser(false);
        setOverlayPanel('inspect');
        setRightMinimized(false);
      } catch {
        // Local asset failed to decode — leave browser open.
      }
    },
    [layers.length, saveState],
  );

  // Add preset
  const addPreset = useCallback(
    async (preset: string) => {
      saveState();
      let layer: Layer | null = null;

      switch (preset) {
        case 'osrs-panel':
          layer = createLayer(LAYER_TYPES.RECT, {
            name: 'OSRS Panel',
            width: 400,
            height: 200,
            fill: 'rgba(30, 30, 30, 0.9)',
            stroke: '#3d3428',
            strokeWidth: 3,
          });
          break;
        case 'osrs-inventory':
          try {
            const pollBgUrl = '/osrs-assets/presets/poll_backdrop.png';
            const img = await loadImage(pollBgUrl);
            layer = createLayer(LAYER_TYPES.IMAGE, {
              name: 'Poll Backdrop',
              image: img,
              src: pollBgUrl,
              width: img.width,
              height: img.height,
            });
          } catch {
            /* fallback */
          }
          break;
        case 'osrs-title':
          layer = createLayer(LAYER_TYPES.TEXT, {
            name: 'Title',
            text: 'Title Here',
            fontSize: 36,
            fill: '#ff981f',
            shadowEnabled: true,
            shadowColor: '#000000',
            shadowBlur: 0,
            shadowOffsetX: 2,
            shadowOffsetY: 2,
          });
          break;
        case 'osrs-bullet':
          layer = createLayer(LAYER_TYPES.TEXT, {
            name: 'Bullet List',
            text: '■ Item one\n■ Item two\n■ Item three',
            fontSize: 20,
            fill: '#00ffff',
            width: 350,
            height: 100,
          });
          break;
        case 'osrs-border-cyan':
          layer = createLayer(LAYER_TYPES.RECT, {
            name: 'Cyan Border',
            width: 100,
            height: 100,
            fill: 'transparent',
            stroke: '#00ffff',
            strokeWidth: 3,
          });
          break;
        case 'osrs-border-pink':
          layer = createLayer(LAYER_TYPES.RECT, {
            name: 'Pink Border',
            width: 100,
            height: 100,
            fill: 'transparent',
            stroke: '#ff00ff',
            strokeWidth: 3,
          });
          break;
      }

      if (layer) {
        setLayers((prev) => [...prev, layer!]);
        setSelectedIdx(layers.length);
      }
    },
    [layers.length, saveState],
  );

  // Export
  const handleExport = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Temporarily deselect
    const prevSelected = selectedIdx;
    setSelectedIdx(-1);

    setTimeout(() => {
      const link = document.createElement('a');
      link.download = 'infographic.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      auditBeacon('infographic_maker_export', {
        width: canvas.width,
        height: canvas.height,
      });
      setSelectedIdx(prevSelected);
    }, 50);
  }, [selectedIdx]);

  // Update layer property
  const updateLayerProp = useCallback(
    (prop: string, value: unknown) => {
      if (selectedIdx < 0) return;
      setLayers((prev) => {
        const updated = [...prev];
        const current = { ...updated[selectedIdx] } as Layer;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (current as any)[prop] = value;
        if (current.type === 'text') {
          const textProps = new Set([
            'text',
            'fontSize',
            'fontFamily',
            'strokeEnabled',
            'strokeWidth',
            'shadowEnabled',
            'shadowBlur',
            'shadowOffsetX',
            'shadowOffsetY',
          ]);
          if (textProps.has(prop)) {
            const ctx = canvasRef.current?.getContext('2d');
            if (ctx) {
              updated[selectedIdx] = applyMeasuredTextSize(ctx, current as TextLayer);
              return updated;
            }
          }
        }
        updated[selectedIdx] = current;
        return updated;
      });
    },
    [selectedIdx],
  );

  // Remeasure text bounds once RuneScape fonts finish loading.
  useEffect(() => {
    let cancelled = false;
    const sync = () => {
      if (cancelled) return;
      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx) return;
      setLayers((prev) => {
        let changed = false;
        const next = prev.map((layer) => {
          if (layer.type !== 'text') return layer;
          const synced = applyMeasuredTextSize(ctx, layer as TextLayer);
          if (synced.width !== layer.width || synced.height !== layer.height) changed = true;
          return synced;
        });
        return changed ? next : prev;
      });
    };
    sync();
    void document.fonts.ready.then(sync);
    return () => {
      cancelled = true;
    };
  }, []);

  // Delete layer
  const deleteLayer = useCallback(
    (idx: number) => {
      saveState();
      setLayers((prev) => prev.filter((_, i) => i !== idx));
      setSelectedIdx(-1);
    },
    [saveState],
  );

  // Move layer
  const moveLayer = useCallback(
    (dir: 'up' | 'down') => {
      if (selectedIdx < 0) return;
      const newIdx = dir === 'up' ? selectedIdx + 1 : selectedIdx - 1;
      if (newIdx < 0 || newIdx >= layers.length) return;
      saveState();
      setLayers((prev) => {
        const updated = [...prev];
        [updated[selectedIdx], updated[newIdx]] = [updated[newIdx], updated[selectedIdx]];
        return updated;
      });
      setSelectedIdx(newIdx);
    },
    [selectedIdx, layers.length, saveState],
  );

  // Handle paste from clipboard
  const handlePaste = useCallback(
    async (e: ClipboardEvent) => {
      // Don't intercept paste when typing in inputs
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          const file = item.getAsFile();
          if (!file) continue;

          const reader = new FileReader();
          reader.onload = async (ev) => {
            try {
              const img = await loadImage(ev.target?.result as string);
              saveState();
              const layer = createLayer(LAYER_TYPES.IMAGE, {
                name: 'Pasted Image',
                image: img,
                src: ev.target?.result as string,
                x: 50 + Math.random() * 100, // Slight offset so multiple pastes don't stack exactly
                y: 50 + Math.random() * 100,
                width: Math.min(img.width, canvasSize.width / 2),
                height:
                  Math.min(img.height, canvasSize.height / 2) *
                  (Math.min(img.width, canvasSize.width / 2) / img.width),
              });
              setLayers((prev) => [...prev, layer]);
              setSelectedIdx(layers.length);
            } catch {
              // Clipboard image decode failed — ignore paste.
            }
          };
          reader.readAsDataURL(file);
          break; // Only handle one image per paste
        }
      }
    },
    [canvasSize, layers.length, saveState],
  );

  // Keyboard shortcuts and paste handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIdx >= 0) {
        if (
          document.activeElement?.tagName !== 'INPUT' &&
          document.activeElement?.tagName !== 'TEXTAREA'
        ) {
          deleteLayer(selectedIdx);
        }
      } else if (e.key === 'Escape') {
        setSelectedIdx(-1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('paste', handlePaste);
    };
  }, [undo, redo, selectedIdx, deleteLayer, handlePaste]);

  // Pan handlers - middle mouse button or right-click drag
  const handleCanvasPanStart = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      // Middle mouse button (1) or right mouse button (2)
      if (e.button === 1 || e.button === 2) {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setIsPanning(true);
        panStart.current = { x: e.clientX - panOffset.x, y: e.clientY - panOffset.y };
      }
    },
    [panOffset],
  );

  const handleCanvasPanMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (isPanning) {
        setPanOffset({
          x: e.clientX - panStart.current.x,
          y: e.clientY - panStart.current.y,
        });
      }
    },
    [isPanning],
  );

  const handleCanvasPanEnd = useCallback(() => {
    setIsPanning(false);
  }, []);

  // Wheel zoom — native non-passive listener so preventDefault actually sticks.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaY > 0 ? -10 : 10;
      setZoom((prev) => Math.max(25, Math.min(300, prev + delta)));
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

  // Mobile: start with inspect collapsed so the canvas isn't covered.
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 899px)');
    const apply = () => {
      if (mq.matches) {
        setRightMinimized(true);
        setOverlayPanel(null);
      }
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  const clearLayers = () => {
    saveState();
    setLayers([]);
    setSelectedIdx(-1);
  };

  const toggleInspect = () => {
    if (!rightMinimized && overlayPanel === 'inspect') {
      setRightMinimized(true);
      setOverlayPanel(null);
    } else {
      setRightMinimized(false);
      setOverlayPanel('inspect');
    }
  };

  return (
    <div className="staff-infographic h-full min-h-0">
      {/* Inject fonts CSS — canvas text only; chrome uses staff theme type */}
      <style>{RUNESCAPE_FONT_FACES}</style>

      <InfographicFileBar
        canvasSize={canvasSize}
        setCanvasSize={setCanvasSize}
        zoom={zoom}
        setZoom={setZoom}
        resetView={resetView}
        bgColor={bgColor}
        setBgColor={setBgColor}
        bgTransparent={bgTransparent}
        setBgTransparent={setBgTransparent}
        undo={undo}
        redo={redo}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onClear={clearLayers}
        inspectOpen={overlayPanel === 'inspect' && !rightMinimized}
        onToggleInspect={toggleInspect}
        onHelp={() => setShowHelpModal(true)}
        onExport={handleExport}
      />

      <InfographicToolbar
        currentTool={currentTool}
        setCurrentTool={setCurrentTool}
        onPickImage={() => fileInputRef.current?.click()}
        onBrowseAssets={() => setShowAssetBrowser(true)}
        addPreset={addPreset}
      />

      <div className="ig-stage">
        <div
          ref={canvasWrapRef}
          className="ig-canvas-well flex items-center justify-center p-4 sm:p-6"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFiles(e.dataTransfer.files);
          }}
        >
          <div
            className="ig-canvas-frame mx-auto shrink-0"
            style={{
              transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom / 100})`,
              transformOrigin: 'center center',
            }}
          >
            <canvas
              ref={canvasRef}
              width={canvasSize.width}
              height={canvasSize.height}
              onPointerDown={(e) => {
                handleCanvasPanStart(e);
                handlePointerDown(e);
              }}
              onPointerMove={(e) => {
                handleCanvasPanMove(e);
                if (!isPanning) handlePointerMove(e);
              }}
              onPointerUp={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                handleCanvasPanEnd();
                handlePointerUp();
              }}
              onPointerCancel={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                handleCanvasPanEnd();
                handlePointerUp();
              }}
              onContextMenu={(e) => e.preventDefault()}
              className={`ig-canvas mx-auto block ${isPanning ? 'cursor-grabbing' : 'cursor-crosshair'}`}
            />
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
          className="hidden"
        />

        {/* Layers + properties overlay */}
        {!rightMinimized && (
          <InspectPanel
            layers={layers}
            selectedIdx={selectedIdx}
            overlayPanel={overlayPanel}
            setLayers={setLayers}
            setSelectedIdx={setSelectedIdx}
            setOverlayPanel={setOverlayPanel}
            setRightMinimized={setRightMinimized}
            deleteLayer={deleteLayer}
            moveLayer={moveLayer}
            updateLayerProp={updateLayerProp}
          />
        )}

        {rightMinimized && (
          <button
            type="button"
            className="ig-overlay-tab ig-overlay-tab--right"
            onClick={() => {
              setRightMinimized(false);
              setOverlayPanel('inspect');
            }}
            title="Show layers"
          >
            Layers
          </button>
        )}
      </div>

      <OsrsAssetBrowserModal
        open={showAssetBrowser}
        onClose={() => setShowAssetBrowser(false)}
        onPick={(asset) => void addOsrsAsset(asset)}
      />

      {showHelpModal && <InfographicHelpModal onClose={() => setShowHelpModal(false)} />}
    </div>
  );
}
