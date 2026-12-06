/**
 * Infographic maker file bar: canvas size, zoom, background, undo/redo, panel toggles and export.
 * Rendered by InfographicMakerPage above the tools strip.
 */
import { useState } from 'react';
import { CANVAS_SIZES } from './layers';

type CanvasSize = { width: number; height: number };

type InfographicFileBarProps = {
  canvasSize: CanvasSize;
  setCanvasSize: (size: CanvasSize) => void;
  zoom: number;
  setZoom: (zoom: number) => void;
  resetView: () => void;
  bgColor: string;
  setBgColor: (color: string) => void;
  bgTransparent: boolean;
  setBgTransparent: (transparent: boolean) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onClear: () => void;
  inspectOpen: boolean;
  onToggleInspect: () => void;
  onHelp: () => void;
  onExport: () => void;
};

export function InfographicFileBar({
  canvasSize,
  setCanvasSize,
  zoom,
  setZoom,
  resetView,
  bgColor,
  setBgColor,
  bgTransparent,
  setBgTransparent,
  undo,
  redo,
  canUndo,
  canRedo,
  onClear,
  inspectOpen,
  onToggleInspect,
  onHelp,
  onExport,
}: InfographicFileBarProps) {
  const [showMobileOptions, setShowMobileOptions] = useState(false);
  const [customSize, setCustomSize] = useState({ width: 1280, height: 720 });
  const [showCustomSize, setShowCustomSize] = useState(false);
  return (
    <div className="ig-filebar">
      <div className="ig-filebar__row">
        <span className="ig-filebar__brand">Infographic</span>

        <div className="ig-filebar__group ig-filebar__size">
          <label className="ig-filebar__label">Size</label>
          <select
            value={showCustomSize ? 'custom' : `${canvasSize.width}x${canvasSize.height}`}
            onChange={(e) => {
              if (e.target.value === 'custom') {
                setShowCustomSize(true);
              } else {
                setShowCustomSize(false);
                const [w, h] = e.target.value.split('x').map(Number);
                setCanvasSize({ width: w, height: h });
              }
            }}
            className="bg-secondary/50 border border-border px-2 py-1 text-xs"
          >
            {CANVAS_SIZES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          {showCustomSize && (
            <>
              <input
                type="number"
                value={customSize.width}
                onChange={(e) => setCustomSize((p) => ({ ...p, width: +e.target.value }))}
                className="w-14 bg-secondary/50 border border-border px-1.5 py-1 text-xs"
              />
              <span className="text-xs text-muted-foreground">×</span>
              <input
                type="number"
                value={customSize.height}
                onChange={(e) => setCustomSize((p) => ({ ...p, height: +e.target.value }))}
                className="w-14 bg-secondary/50 border border-border px-1.5 py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => setCanvasSize(customSize)}
                className="px-2 py-1 bg-primary text-primary-foreground text-xs"
              >
                Apply
              </button>
            </>
          )}
        </div>
      </div>

      <div className={`ig-filebar__secondary ${showMobileOptions ? 'is-open' : ''}`}>
        <div className="ig-filebar__group">
          <label className="ig-filebar__label">Zoom</label>
          <input
            type="range"
            min="25"
            max="300"
            value={zoom}
            onChange={(e) => setZoom(+e.target.value)}
            className="w-16 sm:w-20"
          />
          <span className="w-9 text-xs tabular-nums">{zoom}%</span>
          <button
            type="button"
            onClick={resetView}
            className="px-2 py-1 bg-secondary/50 text-xs hover:bg-secondary"
            title="Reset zoom and pan"
          >
            ⟲
          </button>
        </div>

        <div className="ig-filebar__group">
          <label className="ig-filebar__label">BG</label>
          <input
            type="color"
            value={bgColor}
            onChange={(e) => setBgColor(e.target.value)}
            className="h-6 w-7 cursor-pointer"
            disabled={bgTransparent}
          />
          <label className="flex items-center gap-1 text-xs">
            <input
              type="checkbox"
              checked={bgTransparent}
              onChange={(e) => setBgTransparent(e.target.checked)}
            />
            None
          </label>
        </div>

        <div className="ig-filebar__group">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            className="px-2 py-1 bg-secondary/50 text-xs disabled:opacity-40"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            className="px-2 py-1 bg-secondary/50 text-xs disabled:opacity-40"
          >
            Redo
          </button>
          <button
            type="button"
            onClick={onClear}
            className="ig-filebar__mobile-clear px-2 py-1 bg-secondary/50 text-xs hover:bg-secondary"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="ig-filebar__end">
        <button
          type="button"
          className={`ig-filebar__opt-toggle px-2 py-1 text-xs ${showMobileOptions ? 'bg-primary text-primary-foreground' : 'bg-secondary/50'}`}
          onClick={() => setShowMobileOptions((v) => !v)}
          aria-expanded={showMobileOptions}
          title="Zoom, background, undo"
        >
          Options
        </button>
        <button
          type="button"
          className={`ig-filebar__mobile-toggles px-2 py-1 text-xs ${inspectOpen ? 'bg-primary text-primary-foreground' : 'bg-secondary/50'}`}
          onClick={onToggleInspect}
        >
          Layers
        </button>
        <button
          type="button"
          onClick={onHelp}
          className="px-2.5 py-1 bg-secondary/50 text-xs hover:bg-secondary"
          title="How to use the infographic maker"
        >
          <span className="ig-filebar__help-full">Controls</span>
          <span className="ig-filebar__help-short" aria-hidden>
            ?
          </span>
        </button>
        <button
          type="button"
          onClick={onClear}
          className="ig-filebar__desktop-clear px-2.5 py-1 bg-secondary/50 text-xs hover:bg-secondary"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={onExport}
          className="px-2.5 py-1 bg-primary text-primary-foreground text-xs"
        >
          Export
        </button>
      </div>
    </div>
  );
}
