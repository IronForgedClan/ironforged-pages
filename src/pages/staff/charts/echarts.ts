/** Tree-shaken ECharts for the staff Metrics and Health pages, plus the `ironforged-staff` theme. */
import * as echarts from 'echarts/core';
import { BarChart, HeatmapChart, LineChart, SankeyChart } from 'echarts/charts';
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { SERVICE_COLORS } from '../metrics/metricsData';

echarts.use([
  LineChart,
  BarChart,
  HeatmapChart,
  SankeyChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  MarkLineComponent,
  VisualMapComponent,
  CanvasRenderer,
]);

const MONO = "'JetBrains Mono', ui-monospace, monospace";
const axis = {
  axisLine: { lineStyle: { color: '#5c4037' } },
  axisTick: { lineStyle: { color: '#5c4037' } },
  axisLabel: { color: '#7d6c60', fontFamily: MONO, fontSize: 10 },
  splitLine: { lineStyle: { color: 'rgba(92, 64, 55, 0.28)' } },
};

echarts.registerTheme('ironforged-staff', {
  color: Object.values(SERVICE_COLORS),
  backgroundColor: 'transparent',
  // Staff dashboards redraw on every filter change; skip the tween so charts snap and stay readable.
  animation: false,
  textStyle: { fontFamily: MONO },
  categoryAxis: axis,
  valueAxis: axis,
  timeAxis: axis,
  legend: {
    textStyle: { color: '#b9a89a', fontFamily: MONO, fontSize: 11, fontWeight: 700 },
    itemWidth: 10,
    itemHeight: 10,
  },
  tooltip: {
    backgroundColor: '#12100e',
    borderColor: '#5c4037',
    borderWidth: 1,
    padding: 10,
    textStyle: { color: '#b9a89a', fontFamily: "'IBM Plex Sans', sans-serif", fontSize: 12 },
  },
});

export { echarts };
