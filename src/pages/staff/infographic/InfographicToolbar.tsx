/**
 * Infographic maker tools strip: draw tools, the asset browser and the OSRS presets.
 * Rendered by InfographicMakerPage under the file bar.
 */

const TOOLS = [
  { id: 'select', icon: '⬚', label: 'Select' },
  { id: 'text', icon: 'T', label: 'Text' },
  { id: 'rect', icon: '▢', label: 'Rect' },
  { id: 'image', icon: '🖼', label: 'Image' },
  { id: 'line', icon: '╱', label: 'Line' },
  { id: 'circle', icon: '○', label: 'Circle' },
];

type InfographicToolbarProps = {
  currentTool: string;
  setCurrentTool: (tool: string) => void;
  onPickImage: () => void;
  onBrowseAssets: () => void;
  addPreset: (preset: string) => void;
};

export function InfographicToolbar({
  currentTool,
  setCurrentTool,
  onPickImage,
  onBrowseAssets,
  addPreset,
}: InfographicToolbarProps) {
  return (
    <div className="ig-toolbar">
      <div className="ig-toolbar__group" role="toolbar" aria-label="Draw tools">
        {TOOLS.map((tool) => (
          <button
            key={tool.id}
            type="button"
            title={tool.label}
            onClick={() => (tool.id === 'image' ? onPickImage() : setCurrentTool(tool.id))}
            className={`ig-toolbar__tool ${currentTool === tool.id ? 'is-active' : ''}`}
          >
            <span aria-hidden>{tool.icon}</span>
            <span className="ig-toolbar__tool-label">{tool.label}</span>
          </button>
        ))}
      </div>

      <div className="ig-toolbar__sep" aria-hidden />

      <div className="ig-toolbar__group">
        <button type="button" onClick={onBrowseAssets} className="ig-toolbar__action">
          Browse assets
        </button>
        <button type="button" onClick={() => addPreset('osrs-panel')} className="ig-toolbar__chip">
          Dark Panel
        </button>
        <button type="button" onClick={() => addPreset('osrs-title')} className="ig-toolbar__chip">
          Title
        </button>
        <button type="button" onClick={() => addPreset('osrs-bullet')} className="ig-toolbar__chip">
          Bullets
        </button>
        <button
          type="button"
          onClick={() => addPreset('osrs-border-cyan')}
          className="ig-toolbar__chip"
        >
          Cyan Border
        </button>
        <button
          type="button"
          onClick={() => addPreset('osrs-inventory')}
          className="ig-toolbar__chip ig-toolbar__chip--accent"
        >
          Poll BG
        </button>
      </div>
    </div>
  );
}
