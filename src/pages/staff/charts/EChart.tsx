/** Thin React wrapper over one ECharts instance: init, option, resize, group link, click, dispose. */
import { useEffect, useRef } from 'react';
import type { ECElementEvent, EChartsCoreOption, EChartsType } from 'echarts/core';
import { echarts } from './echarts';

export function EChart({
  option,
  height,
  label,
  group,
  onClick,
}: {
  option: EChartsCoreOption;
  height: number;
  label: string;
  group?: string;
  onClick?: (p: ECElementEvent) => void;
}) {
  const el = useRef<HTMLDivElement | null>(null);
  const chart = useRef<EChartsType | null>(null);

  useEffect(() => {
    const node = el.current;
    if (!node) return undefined;
    const c = echarts.init(node, 'ironforged-staff');
    chart.current = c;
    const ro = new ResizeObserver(() => c.resize());
    ro.observe(node);
    return () => {
      ro.disconnect();
      c.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    chart.current?.setOption(option, { notMerge: true });
  }, [option]);

  useEffect(() => {
    const c = chart.current;
    if (!c || !group) return;
    c.group = group;
    echarts.connect(group);
  }, [group]);

  useEffect(() => {
    const c = chart.current;
    if (!c || !onClick) return undefined;
    c.on('click', onClick);
    return () => {
      c.off('click', onClick);
    };
  }, [onClick]);

  return <div ref={el} role="img" aria-label={label} style={{ width: '100%', height }} />;
}
