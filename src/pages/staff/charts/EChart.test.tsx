/** EChart wrapper: lifecycle against a mocked echarts module. */
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const chart = {
  setOption: vi.fn(),
  resize: vi.fn(),
  on: vi.fn(),
  off: vi.fn(),
  dispose: vi.fn(),
  group: '',
};
const init = vi.fn(() => chart);
const connect = vi.fn();
vi.mock('./echarts', () => ({
  echarts: { init: (...a: unknown[]) => init(...(a as [])), connect: (g: string) => connect(g) },
}));

import { EChart } from './EChart';

beforeEach(() => {
  vi.clearAllMocks();
  chart.group = '';
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver;
});

describe('EChart', () => {
  it('inits with the theme and sets the option replacing the old one', () => {
    const option = { series: [] };
    const { getByRole } = render(<EChart option={option} height={200} label="Requests" />);
    expect(init).toHaveBeenCalledWith(expect.any(HTMLElement), 'ironforged-staff');
    expect(chart.setOption).toHaveBeenCalledWith(option, { notMerge: true });
    expect(getByRole('img').getAttribute('aria-label')).toBe('Requests');
  });

  it('re-applies a changed option', () => {
    const { rerender } = render(<EChart option={{ a: 1 }} height={200} label="x" />);
    rerender(<EChart option={{ a: 2 }} height={200} label="x" />);
    expect(chart.setOption).toHaveBeenLastCalledWith({ a: 2 }, { notMerge: true });
    expect(chart.setOption).toHaveBeenCalledTimes(2);
  });

  it('joins a group', () => {
    render(<EChart option={{}} height={200} label="x" group="metrics" />);
    expect(chart.group).toBe('metrics');
    expect(connect).toHaveBeenCalledWith('metrics');
  });

  it('registers onClick and disposes on unmount', () => {
    const onClick = vi.fn();
    const { unmount } = render(<EChart option={{}} height={200} label="x" onClick={onClick} />);
    expect(chart.on).toHaveBeenCalledWith('click', onClick);
    unmount();
    expect(chart.dispose).toHaveBeenCalled();
  });
});
