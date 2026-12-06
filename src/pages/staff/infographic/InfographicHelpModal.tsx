/**
 * Infographic maker help dialog: every control, shortcut and tip.
 * Opened from the file bar's Controls button in InfographicMakerPage.
 */
export function InfographicHelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="ig-modal-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-6"
      onClick={() => onClose()}
    >
      <div
        className="glass-card flex max-h-[min(90dvh,720px)] w-full max-w-2xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#5c4037] px-4 py-3">
          <div>
            <h3 className="!mb-0">Controls & how-to</h3>
            <p className="mt-1 text-[11px] text-[#b9a89a]">
              Everything you can do in the infographic maker.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onClose()}
            className="ig-ghost-btn"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 text-sm text-[#f3e8df]">
          <section className="space-y-2">
            <h4 className="font-mono text-[11px] uppercase tracking-wider text-[#e8a060]">
              File bar
            </h4>
            <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-[#b9a89a]">
              <li>
                <span className="text-[#f3e8df]">Size</span> — canvas resolution (HD, Discord
                banner, custom, etc.).
              </li>
              <li>
                <span className="text-[#f3e8df]">Options</span> (mobile) — zoom, background,
                undo/redo, and clear.
              </li>
              <li>
                <span className="text-[#f3e8df]">Zoom / ⟲</span> — zoom the view; reset clears zoom
                and pan.
              </li>
              <li>
                <span className="text-[#f3e8df]">BG</span> — document background color, or None for
                transparent export.
              </li>
              <li>
                <span className="text-[#f3e8df]">Undo / Redo</span> — step through edits.
              </li>
              <li>
                <span className="text-[#f3e8df]">Clear</span> — remove every layer.{' '}
                <span className="text-[#f3e8df]">Export</span> — download the canvas as PNG.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h4 className="font-mono text-[11px] uppercase tracking-wider text-[#e8a060]">
              Tools strip
            </h4>
            <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-[#b9a89a]">
              <li>
                <span className="text-[#f3e8df]">Select</span> — tap/click layers to move; drag
                corner/edge handles to scale (text scales font size). Touch uses larger handles.
              </li>
              <li>
                <span className="text-[#f3e8df]">Text / Rect / Line / Circle</span> — click (and
                drag where needed) on the canvas to place.
              </li>
              <li>
                <span className="text-[#f3e8df]">Image</span> — opens a file picker for local
                images.
              </li>
              <li>
                <span className="text-[#f3e8df]">Browse assets</span> — searchable OSRS pack
                (skills, prayers, spells, PVM drops, minigame rewards…).
              </li>
              <li>
                <span className="text-[#f3e8df]">Presets</span> — Dark Panel, Title, Bullets, Cyan
                Border, Poll BG (OSRS panel art).
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h4 className="font-mono text-[11px] uppercase tracking-wider text-[#e8a060]">
              Canvas view
            </h4>
            <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-[#b9a89a]">
              <li>
                <span className="text-[#f3e8df]">Scroll wheel</span> on the canvas — zoom in/out.
              </li>
              <li>
                <span className="text-[#f3e8df]">Middle-click</span> or{' '}
                <span className="text-[#f3e8df]">right-click drag</span> — pan the view.
              </li>
              <li>Drag images onto the canvas well to import them.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h4 className="font-mono text-[11px] uppercase tracking-wider text-[#e8a060]">
              Inspect panel (layers)
            </h4>
            <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-[#b9a89a]">
              <li>Select a layer, toggle visibility, delete, or reorder with Up / Down.</li>
              <li>
                Properties: position, size, opacity, rotation, plus type-specific options (text,
                fill, stroke…).
              </li>
              <li>
                Use <span className="text-[#f3e8df]">▂</span> to minimize; the edge tab restores it.
                On mobile, use <span className="text-[#f3e8df]">Layers</span> in the file bar.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h4 className="font-mono text-[11px] uppercase tracking-wider text-[#e8a060]">
              Keyboard & clipboard
            </h4>
            <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-[#b9a89a]">
              <li>
                <span className="text-[#f3e8df]">Ctrl/Cmd + Z</span> — undo ·{' '}
                <span className="text-[#f3e8df]">Ctrl/Cmd + Y</span> or{' '}
                <span className="text-[#f3e8df]">Ctrl/Cmd + Shift + Z</span> — redo.
              </li>
              <li>
                <span className="text-[#f3e8df]">Delete / Backspace</span> — delete selected layer
                (when not typing in a field).
              </li>
              <li>
                <span className="text-[#f3e8df]">Esc</span> — clear selection.
              </li>
              <li>
                <span className="text-[#f3e8df]">Ctrl/Cmd + V</span> — paste an image from the
                clipboard onto the canvas.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h4 className="font-mono text-[11px] uppercase tracking-wider text-[#e8a060]">Tips</h4>
            <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-[#b9a89a]">
              <li>
                Export uses the true canvas size (not the zoomed view). Turn BG to None for a
                transparent PNG.
              </li>
              <li>
                Asset search filters by name/category — try “PVM Drops” or “Prayers” in the browser.
              </li>
              <li>Only the canvas well scrolls for large/zoomed art; the desk stays fixed.</li>
            </ul>
          </section>
        </div>

        <div className="shrink-0 border-t border-[#5c4037] px-4 py-3">
          <button
            type="button"
            onClick={() => onClose()}
            className="w-full bg-primary px-3 py-2 text-xs text-primary-foreground"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
