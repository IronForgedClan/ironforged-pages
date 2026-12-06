/**
 * /debug/viewport, staging hosts only (public there): what the browser reports about the screen — sizes,
 * orientation and the foldable APIs (Device Posture, Viewport Segments), for measuring fold-aware layouts.
 * Reads only; sends nothing anywhere.
 */
import { useEffect, useState } from 'react';
import { StonePanel } from '@/components/if/Stone';
import { useFoldable } from '@/hooks/useFoldable';
import { FoldLayoutSwitch } from '@/components/if/FoldLayoutSwitch';
import {
  FOLDABLE_KEY,
  OVERRIDE_EVENT,
  readOverride,
  type FoldWindow,
} from '@/lib/foldable/watcher';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The slice of `window` the readout uses, so tests can hand in a fake. */
export interface ViewportWindow {
  innerWidth: number;
  innerHeight: number;
  devicePixelRatio: number;
  screen: { width: number; height: number; orientation?: { type: string } };
  visualViewport?: { width: number; height: number; scale: number } | null;
  navigator: { userAgent: string; devicePosture?: { type: string } };
  viewport?: { segments?: Rect[] | null };
  matchMedia: (query: string) => { matches: boolean };
}

/** Media queries worth seeing live; the fold ones only match in browsers with the APIs switched on. */
const QUERIES = [
  'horizontal-viewport-segments: 2',
  'vertical-viewport-segments: 2',
  'device-posture: folded',
  'device-posture: continuous',
  'orientation: portrait',
] as const;

export interface ViewportReading {
  window: string;
  visual: string;
  screen: string;
  orientation: string;
  posture: string;
  segments: string;
  media: Record<string, boolean>;
  userAgent: string;
}

/** @returns What the browser currently reports, as display strings. */
export function readViewport(w: ViewportWindow): ViewportReading {
  const segs = w.viewport?.segments;
  const vv = w.visualViewport;
  return {
    window: `${w.innerWidth} × ${w.innerHeight}`,
    visual: vv
      ? `${Math.round(vv.width)} × ${Math.round(vv.height)} (zoom ${vv.scale})`
      : 'not available',
    screen: `${w.screen.width} × ${w.screen.height} @${w.devicePixelRatio}x`,
    orientation: w.screen.orientation?.type ?? 'not available',
    posture: w.navigator.devicePosture?.type ?? 'not available',
    segments: segs
      ? `${segs.length}: ${segs.map((s) => `${s.width}×${s.height} at ${s.x},${s.y}`).join(' | ')}`
      : 'not available',
    media: Object.fromEntries(QUERIES.map((q) => [q, w.matchMedia(`(${q})`).matches])),
    userAgent: w.navigator.userAgent,
  };
}

const ROWS: Array<[keyof ViewportReading, string]> = [
  ['window', 'Page size (CSS px)'],
  ['visual', 'Visible area'],
  ['screen', 'Screen'],
  ['orientation', 'Orientation'],
  ['posture', 'Device posture'],
  ['segments', 'Viewport segments'],
];

/** @returns The live viewport readout page (registered on staging hosts only). */
export default function ViewportDebugPage() {
  const read = () => readViewport(window as unknown as ViewportWindow);
  const [now, setNow] = useState<ViewportReading>(read);
  const [log, setLog] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const fold = useFoldable();

  function forgetDevice(): void {
    try {
      localStorage.removeItem(FOLDABLE_KEY);
    } catch {
      /* nothing stored */
    }
    window.dispatchEvent(new Event(OVERRIDE_EVENT));
  }

  useEffect(() => {
    const update = (why: string) => () => {
      const r = read();
      setNow(r);
      const time = new Date().toLocaleTimeString();
      setLog((l) =>
        [`${time} ${why}: ${r.window}, posture ${r.posture}, segments ${r.segments}`, ...l].slice(
          0,
          12,
        ),
      );
    };
    const onResize = update('resize');
    const onOrient = update('orientation');
    const onPosture = update('posture');
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    screen.orientation?.addEventListener?.('change', onOrient);
    const posture = (navigator as Navigator & { devicePosture?: EventTarget }).devicePosture;
    posture?.addEventListener('change', onPosture);
    return () => {
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      screen.orientation?.removeEventListener?.('change', onOrient);
      posture?.removeEventListener('change', onPosture);
    };
  }, []);

  async function copy(): Promise<void> {
    try {
      const override = readOverride(window as unknown as FoldWindow);
      await navigator.clipboard.writeText(JSON.stringify({ ...now, fold, override, log }, null, 2));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="min-h-screen bg-transparent py-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4">
        <StonePanel className="flex flex-col gap-2 p-4">
          <h1 className="if-title text-2xl">Viewport readout</h1>
          <p className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
            Staging only. Fold, unfold and rotate the phone; the numbers update live and each change
            is logged below. Nothing is sent anywhere.
          </p>
          <button
            type="button"
            onClick={() => void copy()}
            className="min-h-[44px] self-start border-2 border-black bg-[var(--if-void)] px-4 text-[var(--if-osrs-yellow)] [font-family:var(--if-font-ui)]"
          >
            {copied ? 'Copied' : 'Copy readings'}
          </button>
        </StonePanel>

        <StonePanel className="flex flex-col gap-3 p-4">
          <h2 className="if-title text-lg">Fold detection</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
            {(
              [
                ['Display', fold?.display],
                ['Posture', fold?.posture],
                ['Evidence', fold?.confidence],
                ['Width class', fold?.widthClass],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex flex-col">
                <dt className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
                  {label}
                </dt>
                <dd className="m-0 text-lg text-[var(--if-osrs-yellow)] [font-family:var(--if-font-ui)]">
                  {value ?? '…'}
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap items-center gap-2">
            <FoldLayoutSwitch />
            <button
              type="button"
              onClick={forgetDevice}
              className="min-h-[44px] border-2 border-black bg-[var(--if-void)] px-3 text-[var(--if-text-muted)] [font-family:var(--if-font-ui)]"
            >
              Forget this device
            </button>
          </div>
          <p className="m-0 text-sm" style={{ color: 'var(--if-text-muted)' }}>
            Evidence goes override → api → observed (seen switching screens) → shape → none. Unfold
            once and it should switch to “observed” and stay that way on later visits.
          </p>
        </StonePanel>

        <StonePanel className="p-4">
          <dl className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-[12rem_minmax(0,1fr)]">
            {ROWS.map(([key, label]) => (
              <div key={key} className="contents">
                <dt className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
                  {label}
                </dt>
                <dd className="m-0 break-words [font-family:var(--if-font-ui)]">
                  {String(now[key])}
                </dd>
              </div>
            ))}
          </dl>
        </StonePanel>

        <StonePanel className="p-4">
          <h2 className="if-title mb-2 text-lg">Media queries</h2>
          <ul className="flex flex-col gap-1">
            {Object.entries(now.media).map(([q, on]) => (
              <li key={q} className="flex items-center justify-between gap-3 break-words">
                <code className="min-w-0">({q})</code>
                <span style={{ color: on ? 'var(--if-quest-done)' : 'var(--if-text-muted)' }}>
                  {on ? 'matches' : 'no'}
                </span>
              </li>
            ))}
          </ul>
        </StonePanel>

        <StonePanel className="p-4">
          <h2 className="if-title mb-2 text-lg">Changes</h2>
          {log.length ? (
            <ol className="flex flex-col gap-1 text-sm">
              {log.map((line, i) => (
                <li key={i} className="break-words">
                  {line}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm" style={{ color: 'var(--if-text-muted)' }}>
              Nothing yet. Fold or rotate the phone.
            </p>
          )}
        </StonePanel>

        <StonePanel className="p-4">
          <h2 className="if-title mb-2 text-lg">Browser</h2>
          <p className="m-0 break-words text-sm">{now.userAgent}</p>
        </StonePanel>
      </div>
    </div>
  );
}
