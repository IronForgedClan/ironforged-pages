/**
 * Infographic maker Inspect overlay: the layer list (select, hide, delete, reorder) and the
 * selected layer's properties. Rendered by InfographicMakerPage while the panel is not minimized.
 */
import type { Dispatch, SetStateAction } from 'react';
import {
  FONTS,
  getLayerIcon,
  type CircleLayer,
  type Layer,
  type RectLayer,
  type TextLayer,
} from './layers';

type InspectPanelProps = {
  layers: Layer[];
  selectedIdx: number;
  overlayPanel: 'inspect' | null;
  setLayers: Dispatch<SetStateAction<Layer[]>>;
  setSelectedIdx: (idx: number) => void;
  setOverlayPanel: (panel: 'inspect' | null) => void;
  setRightMinimized: (minimized: boolean) => void;
  deleteLayer: (idx: number) => void;
  moveLayer: (dir: 'up' | 'down') => void;
  updateLayerProp: (prop: string, value: unknown) => void;
};

export function InspectPanel({
  layers,
  selectedIdx,
  overlayPanel,
  setLayers,
  setSelectedIdx,
  setOverlayPanel,
  setRightMinimized,
  deleteLayer,
  moveLayer,
  updateLayerProp,
}: InspectPanelProps) {
  const selectedLayer = selectedIdx >= 0 ? layers[selectedIdx] : null;

  return (
    <aside
      className={`ig-overlay ig-overlay--right ${overlayPanel === 'inspect' ? 'is-open' : ''}`}
      aria-label="Layers and properties"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="!mb-0">Inspect</h3>
        <button
          type="button"
          className="ig-ghost-btn text-[10px]"
          onClick={() => setRightMinimized(true)}
          title="Minimize panel"
        >
          ▂
        </button>
      </div>
      <div className="glass-card">
        <h3>Layers</h3>
        <div className="space-y-1">
          {[...layers].reverse().map((layer, revIdx) => {
            const idx = layers.length - 1 - revIdx;
            return (
              <div
                key={layer.id}
                onClick={() => {
                  setSelectedIdx(idx);
                  setOverlayPanel('inspect');
                  setRightMinimized(false);
                }}
                className={`flex cursor-pointer items-center gap-1.5 p-1.5 text-[11px] ${
                  idx === selectedIdx
                    ? 'border border-[#e8a060]/50 bg-[#e8a060]/10 text-[#f3e8df]'
                    : 'bg-secondary/30 hover:bg-secondary/50'
                } ${layer.locked ? 'opacity-60' : ''}`}
              >
                <span>{getLayerIcon(layer.type)}</span>
                <span className="min-w-0 flex-1 truncate">{layer.name}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLayers((prev) => {
                      const next = [...prev];
                      next[idx] = { ...next[idx], visible: !next[idx].visible };
                      return next;
                    });
                  }}
                  className="opacity-60 hover:opacity-100"
                >
                  {layer.visible ? '👁' : '👁‍🗨'}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteLayer(idx);
                  }}
                  className="text-red-400 opacity-60 hover:opacity-100"
                >
                  🗑
                </button>
              </div>
            );
          })}
          {layers.length === 0 && (
            <p className="py-3 text-center text-[11px] text-muted-foreground">No layers yet</p>
          )}
        </div>
        <div className="mt-2 flex gap-1.5">
          <button
            type="button"
            onClick={() => moveLayer('up')}
            className="flex-1 bg-secondary/50 p-1.5 text-[10px] hover:bg-secondary"
          >
            ↑ Up
          </button>
          <button
            type="button"
            onClick={() => moveLayer('down')}
            className="flex-1 bg-secondary/50 p-1.5 text-[10px] hover:bg-secondary"
          >
            ↓ Down
          </button>
        </div>
      </div>

      <div className="glass-card">
        <h3>Properties</h3>
        {selectedLayer ? (
          <div className="space-y-2 text-[11px]">
            <div>
              <label className="text-muted-foreground">Name</label>
              <input
                type="text"
                value={selectedLayer.name}
                onChange={(e) => updateLayerProp('name', e.target.value)}
                className="mt-1 w-full border border-border bg-secondary/50 px-2 py-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="text-muted-foreground">X</label>
                <input
                  type="number"
                  value={Math.round(selectedLayer.x)}
                  onChange={(e) => updateLayerProp('x', +e.target.value)}
                  className="mt-1 w-full border border-border bg-secondary/50 px-2 py-1"
                />
              </div>
              <div>
                <label className="text-muted-foreground">Y</label>
                <input
                  type="number"
                  value={Math.round(selectedLayer.y)}
                  onChange={(e) => updateLayerProp('y', +e.target.value)}
                  className="mt-1 w-full border border-border bg-secondary/50 px-2 py-1"
                />
              </div>
            </div>
            {selectedLayer.type !== 'line' && (
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="text-muted-foreground">W</label>
                  <input
                    type="number"
                    value={Math.round(selectedLayer.width)}
                    onChange={(e) => updateLayerProp('width', +e.target.value)}
                    className="mt-1 w-full border border-border bg-secondary/50 px-2 py-1"
                  />
                </div>
                <div>
                  <label className="text-muted-foreground">H</label>
                  <input
                    type="number"
                    value={Math.round(selectedLayer.height)}
                    onChange={(e) => updateLayerProp('height', +e.target.value)}
                    className="mt-1 w-full border border-border bg-secondary/50 px-2 py-1"
                  />
                </div>
              </div>
            )}
            <div>
              <label className="text-muted-foreground">Opacity</label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={selectedLayer.opacity}
                onChange={(e) => updateLayerProp('opacity', +e.target.value)}
                className="mt-1 w-full"
              />
            </div>
            <div>
              <label className="text-muted-foreground">Rotation</label>
              <input
                type="range"
                min="-180"
                max="180"
                value={selectedLayer.rotation}
                onChange={(e) => updateLayerProp('rotation', +e.target.value)}
                className="mt-1 w-full"
              />
            </div>

            {selectedLayer.type === 'text' && (
              <>
                <div>
                  <label className="text-muted-foreground">Text</label>
                  <textarea
                    value={(selectedLayer as TextLayer).text}
                    onChange={(e) => updateLayerProp('text', e.target.value)}
                    className="mt-1 min-h-[52px] w-full border border-border bg-secondary/50 px-2 py-1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-muted-foreground">Font</label>
                    <select
                      value={(selectedLayer as TextLayer).fontFamily}
                      onChange={(e) => updateLayerProp('fontFamily', e.target.value)}
                      className="mt-1 w-full border border-border bg-secondary/50 px-1 py-1"
                    >
                      {FONTS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-muted-foreground">Size</label>
                    <input
                      type="number"
                      value={(selectedLayer as TextLayer).fontSize}
                      onChange={(e) => updateLayerProp('fontSize', +e.target.value)}
                      className="mt-1 w-full border border-border bg-secondary/50 px-2 py-1"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-muted-foreground">Color</label>
                    <input
                      type="color"
                      value={(selectedLayer as TextLayer).fill}
                      onChange={(e) => updateLayerProp('fill', e.target.value)}
                      className="mt-1 h-7 w-full cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-muted-foreground">Align</label>
                    <select
                      value={(selectedLayer as TextLayer).align}
                      onChange={(e) => updateLayerProp('align', e.target.value)}
                      className="mt-1 w-full border border-border bg-secondary/50 px-1 py-1"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={(selectedLayer as TextLayer).shadowEnabled}
                    onChange={(e) => updateLayerProp('shadowEnabled', e.target.checked)}
                  />
                  Shadow
                </label>
              </>
            )}

            {selectedLayer.type === 'rect' && (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-muted-foreground">Fill</label>
                    <input
                      type="color"
                      value={(selectedLayer as RectLayer).fill || '#000000'}
                      onChange={(e) => updateLayerProp('fill', e.target.value)}
                      className="mt-1 h-7 w-full cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-muted-foreground">Stroke</label>
                    <input
                      type="color"
                      value={(selectedLayer as RectLayer).stroke || '#000000'}
                      onChange={(e) => updateLayerProp('stroke', e.target.value)}
                      className="mt-1 h-7 w-full cursor-pointer"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-muted-foreground">Stroke W</label>
                    <input
                      type="number"
                      value={(selectedLayer as RectLayer).strokeWidth}
                      onChange={(e) => updateLayerProp('strokeWidth', +e.target.value)}
                      className="mt-1 w-full border border-border bg-secondary/50 px-2 py-1"
                    />
                  </div>
                  <div>
                    <label className="text-muted-foreground">Radius</label>
                    <input
                      type="number"
                      value={(selectedLayer as RectLayer).borderRadius}
                      onChange={(e) => updateLayerProp('borderRadius', +e.target.value)}
                      className="mt-1 w-full border border-border bg-secondary/50 px-2 py-1"
                    />
                  </div>
                </div>
              </>
            )}

            {selectedLayer.type === 'circle' && (
              <>
                <div>
                  <label className="text-muted-foreground">Radius</label>
                  <input
                    type="number"
                    value={(selectedLayer as CircleLayer).radius}
                    onChange={(e) => updateLayerProp('radius', +e.target.value)}
                    className="mt-1 w-full border border-border bg-secondary/50 px-2 py-1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-muted-foreground">Fill</label>
                    <input
                      type="color"
                      value={(selectedLayer as CircleLayer).fill || '#000000'}
                      onChange={(e) => updateLayerProp('fill', e.target.value)}
                      className="mt-1 h-7 w-full cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-muted-foreground">Stroke</label>
                    <input
                      type="color"
                      value={(selectedLayer as CircleLayer).stroke || '#000000'}
                      onChange={(e) => updateLayerProp('stroke', e.target.value)}
                      className="mt-1 h-7 w-full cursor-pointer"
                    />
                  </div>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => deleteLayer(selectedIdx)}
              className="mt-1 w-full bg-red-500/20 py-1.5 text-red-400 hover:bg-red-500/30"
            >
              Delete Layer
            </button>
          </div>
        ) : (
          <p className="py-4 text-center text-[11px] text-muted-foreground">
            Select a layer to edit
          </p>
        )}
      </div>
    </aside>
  );
}
