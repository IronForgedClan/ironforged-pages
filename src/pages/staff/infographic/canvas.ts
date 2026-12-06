/**
 * Infographic maker canvas drawing and pointer geometry, in document pixels.
 * Used by InfographicMakerPage for render, hit testing and resize drags.
 */
import {
  LAYER_TYPES,
  getLayerBounds,
  measureTextLayer,
  type CircleLayer,
  type ImageLayer,
  type Layer,
  type LineLayer,
  type RectLayer,
  type TextLayer,
} from './layers';

export function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer) {
  if (!layer.visible) return;
  ctx.save();
  ctx.globalAlpha = layer.opacity;
  ctx.filter = layer.blur > 0 ? `blur(${layer.blur}px)` : 'none';

  if (layer.rotation !== 0) {
    const bounds = getLayerBounds(layer, ctx);
    const cx = bounds.x + bounds.width / 2;
    const cy = bounds.y + bounds.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  switch (layer.type) {
    case LAYER_TYPES.RECT: {
      const r = layer as RectLayer;
      ctx.fillStyle = r.fill;
      ctx.strokeStyle = r.stroke;
      ctx.lineWidth = r.strokeWidth;
      if (r.borderRadius > 0) {
        ctx.beginPath();
        ctx.roundRect(r.x, r.y, r.width, r.height, r.borderRadius);
        if (r.fill && r.fill !== 'transparent') ctx.fill();
        if (r.strokeWidth > 0) ctx.stroke();
      } else {
        if (r.fill && r.fill !== 'transparent') ctx.fillRect(r.x, r.y, r.width, r.height);
        if (r.strokeWidth > 0) ctx.strokeRect(r.x, r.y, r.width, r.height);
      }
      break;
    }
    case LAYER_TYPES.TEXT: {
      const t = layer as TextLayer;
      ctx.font = `${t.fontSize}px "${t.fontFamily}"`;
      ctx.fillStyle = t.fill;
      ctx.textAlign = t.align;
      ctx.textBaseline = 'top';
      const lines = t.text.split('\n');
      const lineHeight = t.fontSize * 1.2;
      let textX = t.x;
      if (t.align === 'center') textX = t.x + t.width / 2;
      else if (t.align === 'right') textX = t.x + t.width;

      if (t.shadowEnabled) {
        ctx.shadowColor = t.shadowColor;
        ctx.shadowBlur = t.shadowBlur;
        ctx.shadowOffsetX = t.shadowOffsetX;
        ctx.shadowOffsetY = t.shadowOffsetY;
      }

      lines.forEach((line, i) => {
        const yPos = t.y + i * lineHeight;
        if (t.strokeEnabled) {
          ctx.strokeStyle = t.strokeColor;
          ctx.lineWidth = t.strokeWidth || 2;
          ctx.lineJoin = 'round';
          ctx.strokeText(line, textX, yPos);
        }
        ctx.fillText(line, textX, yPos);
      });
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      break;
    }
    case LAYER_TYPES.IMAGE: {
      const img = layer as ImageLayer;
      if (img.image) {
        ctx.drawImage(img.image, img.x, img.y, img.width, img.height);
      }
      break;
    }
    case LAYER_TYPES.LINE: {
      const l = layer as LineLayer;
      ctx.strokeStyle = l.stroke;
      ctx.lineWidth = l.strokeWidth;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
      break;
    }
    case LAYER_TYPES.CIRCLE: {
      const c = layer as CircleLayer;
      ctx.fillStyle = c.fill;
      ctx.strokeStyle = c.stroke;
      ctx.lineWidth = c.strokeWidth;
      ctx.beginPath();
      ctx.arc(c.x + c.radius, c.y + c.radius, c.radius, 0, Math.PI * 2);
      if (c.fill && c.fill !== 'transparent') ctx.fill();
      if (c.strokeWidth > 0) ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

// Handle size is ~constant on screen even when zoomed/scaled.
export function drawSelectionHandles(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  canvas: HTMLCanvasElement | null,
) {
  const displayScale =
    canvas && canvas.width > 0 ? canvas.getBoundingClientRect().width / canvas.width : 1;
  const coarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  const handleSize = Math.max(coarse ? 16 : 10, (coarse ? 18 : 12) / Math.max(displayScale, 0.05));

  ctx.save();
  // Forge ember, matching the staff theme.
  ctx.strokeStyle = '#e8a060';
  ctx.lineWidth = Math.max(1, 2 / Math.max(displayScale, 0.05));
  ctx.setLineDash([5 / Math.max(displayScale, 0.05), 5 / Math.max(displayScale, 0.05)]);
  const bounds = getLayerBounds(layer, ctx);
  ctx.strokeRect(bounds.x - 2, bounds.y - 2, bounds.width + 4, bounds.height + 4);

  ctx.setLineDash([]);
  ctx.fillStyle = '#e8a060';
  ctx.strokeStyle = '#1a1512';
  ctx.lineWidth = Math.max(1, 1 / Math.max(displayScale, 0.05));
  const handles = [
    { x: bounds.x - handleSize / 2, y: bounds.y - handleSize / 2 },
    { x: bounds.x + bounds.width / 2 - handleSize / 2, y: bounds.y - handleSize / 2 },
    { x: bounds.x + bounds.width - handleSize / 2, y: bounds.y - handleSize / 2 },
    {
      x: bounds.x + bounds.width - handleSize / 2,
      y: bounds.y + bounds.height / 2 - handleSize / 2,
    },
    { x: bounds.x + bounds.width - handleSize / 2, y: bounds.y + bounds.height - handleSize / 2 },
    {
      x: bounds.x + bounds.width / 2 - handleSize / 2,
      y: bounds.y + bounds.height - handleSize / 2,
    },
    { x: bounds.x - handleSize / 2, y: bounds.y + bounds.height - handleSize / 2 },
    { x: bounds.x - handleSize / 2, y: bounds.y + bounds.height / 2 - handleSize / 2 },
  ];
  handles.forEach((h) => {
    ctx.fillRect(h.x, h.y, handleSize, handleSize);
    ctx.strokeRect(h.x, h.y, handleSize, handleSize);
  });
  ctx.restore();
}

export function hitTestLayer(canvas: HTMLCanvasElement | null, layer: Layer, x: number, y: number) {
  const ctx = canvas?.getContext('2d') ?? null;
  const bounds = getLayerBounds(layer, ctx);
  return (
    x >= bounds.x && x <= bounds.x + bounds.width && y >= bounds.y && y <= bounds.y + bounds.height
  );
}

// Hit target stays readable on screen after CSS zoom/fit (larger on touch).
export function resizeHandleAt(
  canvas: HTMLCanvasElement | null,
  x: number,
  y: number,
  layer: Layer,
) {
  const ctx = canvas?.getContext('2d') ?? null;
  const bounds = getLayerBounds(layer, ctx);
  const displayScale =
    canvas && canvas.width > 0 ? canvas.getBoundingClientRect().width / canvas.width : 1;
  const coarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  const minPx = coarse ? 28 : 18;
  const targetPx = coarse ? 34 : 20;
  const hitSize = Math.max(minPx, targetPx / Math.max(displayScale, 0.05));
  const handles = [
    { name: 'nw', x: bounds.x, y: bounds.y },
    { name: 'ne', x: bounds.x + bounds.width, y: bounds.y },
    { name: 'sw', x: bounds.x, y: bounds.y + bounds.height },
    { name: 'se', x: bounds.x + bounds.width, y: bounds.y + bounds.height },
    { name: 'n', x: bounds.x + bounds.width / 2, y: bounds.y },
    { name: 's', x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height },
    { name: 'w', x: bounds.x, y: bounds.y + bounds.height / 2 },
    { name: 'e', x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2 },
  ];
  // Corners first so they win over edges when the cursor is near both.
  const ordered = [
    ...handles.filter((h) => h.name.length === 2),
    ...handles.filter((h) => h.name.length === 1),
  ];
  for (const h of ordered) {
    if (Math.abs(x - h.x) <= hitSize && Math.abs(y - h.y) <= hitSize) {
      return h.name;
    }
  }
  return null;
}

export type ResizeOrigin = {
  handle: string;
  fontSize: number;
  bounds: { x: number; y: number; width: number; height: number };
};

// Applies one resize-drag step to a copy of the layer (text scales its font size instead).
export function applyResizeDrag(
  layer: Layer,
  handle: string,
  origin: ResizeOrigin | null,
  dragStart: { x: number; y: number },
  x: number,
  y: number,
  canvas: HTMLCanvasElement | null,
) {
  const ctx = canvas?.getContext('2d') ?? null;
  const bounds = origin?.bounds ?? getLayerBounds(layer, ctx);
  const dx = x - dragStart.x;
  const dy = y - dragStart.y;

  if (layer.type === 'text') {
    const t = layer as TextLayer;
    let nextW = bounds.width;
    let nextH = bounds.height;
    if (handle.includes('e')) nextW = Math.max(10, bounds.width + dx);
    if (handle.includes('w')) nextW = Math.max(10, bounds.width - dx);
    if (handle.includes('s')) nextH = Math.max(10, bounds.height + dy);
    if (handle.includes('n')) nextH = Math.max(10, bounds.height - dy);

    const scale =
      handle.length === 2
        ? Math.max(nextW / Math.max(bounds.width, 1), nextH / Math.max(bounds.height, 1))
        : handle === 'n' || handle === 's'
          ? nextH / Math.max(bounds.height, 1)
          : nextW / Math.max(bounds.width, 1);
    const baseFont = origin?.fontSize || t.fontSize;
    t.fontSize = Math.max(8, Math.round(baseFont * scale));
    if (ctx) {
      const measured = measureTextLayer(ctx, t);
      t.width = measured.width;
      t.height = measured.height;
    } else {
      t.width = nextW;
      t.height = nextH;
    }
    if (handle.includes('w')) t.x = bounds.x + bounds.width - t.width;
    else t.x = bounds.x;
    if (handle.includes('n')) t.y = bounds.y + bounds.height - t.height;
    else t.y = bounds.y;
  } else if (layer.type !== 'line' && layer.type !== 'circle') {
    let nextW = bounds.width;
    let nextH = bounds.height;
    if (handle.includes('e')) nextW = Math.max(10, bounds.width + dx);
    if (handle.includes('w')) nextW = Math.max(10, bounds.width - dx);
    if (handle.includes('s')) nextH = Math.max(10, bounds.height + dy);
    if (handle.includes('n')) nextH = Math.max(10, bounds.height - dy);
    if (handle.includes('w')) layer.x = bounds.x + bounds.width - nextW;
    if (handle.includes('n')) layer.y = bounds.y + bounds.height - nextH;
    layer.width = nextW;
    layer.height = nextH;
  } else if (layer.type === 'circle') {
    (layer as CircleLayer).radius = Math.max(5, Math.sqrt((x - layer.x) ** 2 + (y - layer.y) ** 2));
  }
}
