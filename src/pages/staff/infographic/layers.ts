/**
 * Infographic maker document model: layer types, defaults, text measuring and the picker lists.
 * Used by InfographicMakerPage and the infographic/ panels.
 */

// The RuneScape fonts the canvas text uses, served from public/fonts/runescape.
const FONT_BASE = '/fonts/runescape';

// Layer types
export const LAYER_TYPES = {
  RECT: 'rect',
  TEXT: 'text',
  IMAGE: 'image',
  LINE: 'line',
  CIRCLE: 'circle',
} as const;

export type LayerType = (typeof LAYER_TYPES)[keyof typeof LAYER_TYPES];

// OSRS Colors
const OSRS_COLORS = {
  orange: '#ff981f',
  yellow: '#ffff00',
  cyan: '#00ffff',
  green: '#00ff00',
  pink: '#ff00ff',
  white: '#ffffff',
  dark: '#3d3428',
  panel: 'rgba(30, 30, 30, 0.9)',
};

interface BaseLayer {
  id: number;
  type: LayerType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  blur: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  name: string;
}

export interface RectLayer extends BaseLayer {
  type: 'rect';
  fill: string;
  stroke: string;
  strokeWidth: number;
  borderRadius: number;
}

export interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: string;
  fill: string;
  align: 'left' | 'center' | 'right';
  shadowEnabled: boolean;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  strokeEnabled: boolean;
  strokeColor: string;
  strokeWidth: number;
}

export interface ImageLayer extends BaseLayer {
  type: 'image';
  src: string;
  image: HTMLImageElement | null;
}

export interface LineLayer extends BaseLayer {
  type: 'line';
  x2: number;
  y2: number;
  stroke: string;
  strokeWidth: number;
}

export interface CircleLayer extends BaseLayer {
  type: 'circle';
  radius: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
}

export type Layer = RectLayer | TextLayer | ImageLayer | LineLayer | CircleLayer;

export const FONTS = [
  { label: 'RuneScape UF', value: 'RuneScape UF' },
  { label: 'RuneScape Plain 11', value: 'RuneScape Plain 11' },
  { label: 'RuneScape Plain 12', value: 'RuneScape Plain 12' },
  { label: 'RuneScape Bold 12', value: 'RuneScape Bold 12' },
  { label: 'RuneScape Quill', value: 'RuneScape Quill' },
  { label: 'RuneScape Quill 8', value: 'RuneScape Quill 8' },
  { label: 'RuneScape Quill Caps', value: 'RuneScape Quill Caps' },
  { label: 'RuneScape Fairy', value: 'RuneScape Fairy' },
  { label: 'RuneScape Fairy Large', value: 'RuneScape Fairy Large' },
  { label: 'RuneScape Surok', value: 'RuneScape Surok' },
  { label: 'RuneScape Barbarian', value: 'RuneScape Barbarian' },
  { label: 'Outfit', value: 'Outfit' },
  { label: 'Arial', value: 'Arial' },
  { label: 'Impact', value: 'Impact' },
];

export const CANVAS_SIZES = [
  { label: '1280 × 720 (HD)', value: '1280x720' },
  { label: '1920 × 1080 (Full HD)', value: '1920x1080' },
  { label: '800 × 600', value: '800x600' },
  { label: '800 × 320 (Discord Banner)', value: '800x320' },
  { label: '600 × 400 (Discord Embed)', value: '600x400' },
  { label: 'Custom...', value: 'custom' },
];

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function createLayer(type: LayerType, props: Partial<Layer> = {}): Layer {
  const base = {
    id: Date.now() + Math.random(),
    type,
    x: props.x ?? 100,
    y: props.y ?? 100,
    width: props.width ?? 200,
    height: props.height ?? 100,
    rotation: props.rotation ?? 0,
    blur: props.blur ?? 0,
    opacity: props.opacity ?? 1,
    visible: true,
    locked: false,
    name: props.name || `${type} layer`,
  };

  switch (type) {
    case LAYER_TYPES.RECT:
      return {
        ...base,
        type: 'rect',
        fill: (props as Partial<RectLayer>).fill ?? OSRS_COLORS.panel,
        stroke: (props as Partial<RectLayer>).stroke ?? OSRS_COLORS.dark,
        strokeWidth: (props as Partial<RectLayer>).strokeWidth ?? 3,
        borderRadius: (props as Partial<RectLayer>).borderRadius ?? 0,
      } as RectLayer;
    case LAYER_TYPES.TEXT:
      return {
        ...base,
        type: 'text',
        text: (props as Partial<TextLayer>).text ?? 'Text',
        fontSize: (props as Partial<TextLayer>).fontSize ?? 24,
        fontFamily: (props as Partial<TextLayer>).fontFamily ?? 'RuneScape UF',
        fill: (props as Partial<TextLayer>).fill ?? OSRS_COLORS.orange,
        align: (props as Partial<TextLayer>).align ?? 'left',
        width: props.width ?? 300,
        height: props.height ?? 40,
        shadowEnabled: (props as Partial<TextLayer>).shadowEnabled ?? false,
        shadowColor: (props as Partial<TextLayer>).shadowColor ?? '#000000',
        shadowBlur: (props as Partial<TextLayer>).shadowBlur ?? 4,
        shadowOffsetX: (props as Partial<TextLayer>).shadowOffsetX ?? 2,
        shadowOffsetY: (props as Partial<TextLayer>).shadowOffsetY ?? 2,
        strokeEnabled: (props as Partial<TextLayer>).strokeEnabled ?? false,
        strokeColor: (props as Partial<TextLayer>).strokeColor ?? '#000000',
        strokeWidth: (props as Partial<TextLayer>).strokeWidth ?? 2,
      } as TextLayer;
    case LAYER_TYPES.IMAGE:
      return {
        ...base,
        type: 'image',
        src: (props as Partial<ImageLayer>).src ?? '',
        image: (props as Partial<ImageLayer>).image ?? null,
        width: props.width ?? 200,
        height: props.height ?? 200,
      } as ImageLayer;
    case LAYER_TYPES.LINE:
      return {
        ...base,
        type: 'line',
        x2: (props as Partial<LineLayer>).x2 ?? base.x + 100,
        y2: (props as Partial<LineLayer>).y2 ?? base.y,
        stroke: (props as Partial<LineLayer>).stroke ?? OSRS_COLORS.cyan,
        strokeWidth: (props as Partial<LineLayer>).strokeWidth ?? 2,
      } as LineLayer;
    case LAYER_TYPES.CIRCLE:
      return {
        ...base,
        type: 'circle',
        radius: (props as Partial<CircleLayer>).radius ?? 50,
        fill: (props as Partial<CircleLayer>).fill ?? 'transparent',
        stroke: (props as Partial<CircleLayer>).stroke ?? OSRS_COLORS.cyan,
        strokeWidth: (props as Partial<CircleLayer>).strokeWidth ?? 3,
      } as CircleLayer;
    default:
      return base as Layer;
  }
}

export function getLayerBounds(layer: Layer, ctx?: CanvasRenderingContext2D | null) {
  if (layer.type === LAYER_TYPES.LINE) {
    const l = layer as LineLayer;
    const minX = Math.min(l.x, l.x2);
    const maxX = Math.max(l.x, l.x2);
    const minY = Math.min(l.y, l.y2);
    const maxY = Math.max(l.y, l.y2);
    return { x: minX, y: minY, width: maxX - minX || 10, height: maxY - minY || 10 };
  }
  if (layer.type === LAYER_TYPES.CIRCLE) {
    const c = layer as CircleLayer;
    return { x: c.x, y: c.y, width: c.radius * 2, height: c.radius * 2 };
  }
  if (layer.type === LAYER_TYPES.TEXT && ctx) {
    const size = measureTextLayer(ctx, layer as TextLayer);
    return { x: layer.x, y: layer.y, width: size.width, height: size.height };
  }
  return { x: layer.x, y: layer.y, width: layer.width, height: layer.height };
}

/**
 * Measures rendered text size so the selection box hugs content.
 */
export function measureTextLayer(
  ctx: CanvasRenderingContext2D,
  t: TextLayer,
): { width: number; height: number } {
  ctx.save();
  ctx.font = `${t.fontSize}px "${t.fontFamily}"`;
  const lines = String(t.text ?? '').split('\n');
  const lineHeight = t.fontSize * 1.2;
  let maxW = 0;
  for (const line of lines) {
    const w = ctx.measureText(line || ' ').width;
    maxW = Math.max(maxW, w);
  }
  if (t.strokeEnabled) {
    maxW += (t.strokeWidth || 0) * 2;
  }
  let height = Math.max(lineHeight, lines.length * lineHeight);
  if (t.shadowEnabled) {
    maxW += Math.abs(t.shadowOffsetX) + t.shadowBlur;
    height += Math.abs(t.shadowOffsetY) + t.shadowBlur;
  }
  ctx.restore();
  return {
    width: Math.max(10, Math.ceil(maxW)),
    height: Math.max(10, Math.ceil(height)),
  };
}

/**
 * Writes measured text size onto the layer so properties/export stay in sync.
 */
export function applyMeasuredTextSize(ctx: CanvasRenderingContext2D, layer: TextLayer): TextLayer {
  const size = measureTextLayer(ctx, layer);
  return { ...layer, width: size.width, height: size.height };
}

export function getLayerIcon(type: LayerType) {
  switch (type) {
    case LAYER_TYPES.RECT:
      return '▢';
    case LAYER_TYPES.TEXT:
      return 'T';
    case LAYER_TYPES.IMAGE:
      return '🖼';
    case LAYER_TYPES.LINE:
      return '╱';
    case LAYER_TYPES.CIRCLE:
      return '○';
    default:
      return '?';
  }
}

// Canvas text needs the RuneScape faces; the page injects these rules in a <style> tag.
export const RUNESCAPE_FONT_FACES = `
        @font-face { font-family: 'RuneScape UF'; src: url('${FONT_BASE}/RuneScape-UF.woff2') format('woff2'); }
        @font-face { font-family: 'RuneScape Plain 11'; src: url('${FONT_BASE}/RuneScape-Plain-11.woff') format('woff'); }
        @font-face { font-family: 'RuneScape Plain 12'; src: url('${FONT_BASE}/RuneScape-Plain-12.woff') format('woff'); }
        @font-face { font-family: 'RuneScape Bold 12'; src: url('${FONT_BASE}/RuneScape-Bold-12.woff') format('woff'); }
        @font-face { font-family: 'RuneScape Quill'; src: url('${FONT_BASE}/RuneScape-Quill.woff') format('woff'); }
        @font-face { font-family: 'RuneScape Quill 8'; src: url('${FONT_BASE}/RuneScape-Quill-8.woff') format('woff'); }
        @font-face { font-family: 'RuneScape Quill Caps'; src: url('${FONT_BASE}/RuneScape-Quill-Caps.woff') format('woff'); }
        @font-face { font-family: 'RuneScape Fairy'; src: url('${FONT_BASE}/RuneScape-Fairy.woff') format('woff'); }
        @font-face { font-family: 'RuneScape Fairy Large'; src: url('${FONT_BASE}/RuneScape-Fairy-Large.woff') format('woff'); }
        @font-face { font-family: 'RuneScape Surok'; src: url('${FONT_BASE}/RuneScape-Surok.woff') format('woff'); }
        @font-face { font-family: 'RuneScape Barbarian'; src: url('${FONT_BASE}/RuneScape-Barbarian-Assault.woff') format('woff'); }
      `;
