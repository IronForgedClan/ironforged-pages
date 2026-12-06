/** Chart.js canvas for the Web Admin metrics page (StaffMetricsPage). */
import { useEffect, useRef } from 'react';
import Chart, { type ChartConfiguration } from 'chart.js/auto';

const MONO = "'JetBrains Mono', ui-monospace, monospace";

/** Shared console styling, matching the attendance insights chart. */
function themed(config: ChartConfiguration): ChartConfiguration {
  const scales = (config.options?.scales ?? {}) as Record<string, Record<string, unknown>>;
  const styledScales: Record<string, unknown> = {};
  const merged: Record<string, Record<string, unknown>> = { x: {}, y: {}, ...scales };
  for (const [id, scale] of Object.entries(merged)) {
    styledScales[id] = {
      ...scale,
      ticks: {
        color: '#7d6c60',
        maxTicksLimit: id === 'x' ? 8 : 5,
        font: { family: MONO, size: 10 },
        ...(scale.ticks as object),
      },
      grid: { color: 'rgba(92, 64, 55, 0.28)', ...(scale.grid as object) },
      border: { color: '#5c4037' },
    };
  }
  return {
    ...config,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      ...config.options,
      plugins: {
        legend: {
          labels: {
            color: '#b9a89a',
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            pointStyle: 'rect',
            font: { family: MONO, size: 11, weight: 700 },
          },
        },
        tooltip: {
          backgroundColor: '#12100e',
          titleColor: '#f3e8df',
          bodyColor: '#b9a89a',
          borderColor: '#5c4037',
          borderWidth: 1,
          padding: 10,
          titleFont: { family: MONO, size: 11, weight: 700 },
          bodyFont: { family: "'IBM Plex Sans', sans-serif", size: 12 },
        },
        ...config.options?.plugins,
      },
      scales: styledScales,
    },
  } as ChartConfiguration;
}

/**
 * A chart.js canvas rebuilt whenever `config` changes (memoise it upstream).
 */
export function MetricChart({
  config,
  height = 220,
  label,
}: {
  config: ChartConfiguration;
  height?: number;
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const chart = new Chart(canvas, themed(config));
    return () => chart.destroy();
  }, [config]);

  return (
    <div style={{ height }} className="relative w-full min-w-0">
      <canvas ref={canvasRef} role="img" aria-label={label} />
    </div>
  );
}
