/**
 * /classic: the classic homepage layout (landing, gallery and community links). Public (site.home).
 */

import { Link } from 'react-router-dom';
import { ProfileLink } from '@/components/ProfileLink';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
} from 'react';
import { flushSync } from 'react-dom';
import { useAuth } from '@/contexts/AuthContext';
import { fetchClanActivityFeed, type RuneProfileActivity } from '@/lib/runeprofile';
import { ClanActivityRow } from '@/components/ClanActivityFeedShared';
import { Trophy, LogIn, ChevronRight, ExternalLink, Loader2 } from 'lucide-react';
import { displayText } from '@/lib/displayText';

/** Clan photo slideshow images (in /public). */
const GALLERY_IMAGES = [
  '/clan-slideshow/3year_annivsary.webp',
  '/clan-slideshow/Bearrrrr.webp',
  '/clan-slideshow/boxers.webp',
  '/clan-slideshow/brimmmmm_rope.webp',
  '/clan-slideshow/cow_boss.webp',
  '/clan-slideshow/guardians.webp',
  '/clan-slideshow/hueyyy.webp',
  '/clan-slideshow/karbambam.webp',
  '/clan-slideshow/mixers.webp',
  '/clan-slideshow/nexims.webp',
  '/clan-slideshow/olm burn.webp',
  '/clan-slideshow/partay.webp',
  '/clan-slideshow/scurrius_waiting.webp',
  '/clan-slideshow/Toa_thursdays.webp',
];

/** Activity types shown in the homepage feed. */
const HOME_ACTIVITY_TYPES = ['level_up', 'new_item_obtained', 'valuable_drop'] as const;

/** White Discord glyph served from the Simple Icons CDN. */
const DISCORD_ICON_URL = 'https://cdn.simpleicons.org/discord/ffffff';

/** How long each photo rests before ignition. */
const CLAN_MOMENTS_HOLD_MS = 5_000;
/** Ember land fade before the burn/wave starts. */
const CLAN_MOMENTS_IGNITE_MS = 1800;

type MomentsPhase = 'idle' | 'igniting' | 'burning';

/**
 * Featured clan photo that burns away via an expanding fire-front mask.
 * Ignition point changes every cycle.
 *
 * @returns Clan moments column.
 */
function ClanMoments() {
  const [curSrc, setCurSrc] = useState(GALLERY_IMAGES[0]);
  const [nextSrc, setNextSrc] = useState(GALLERY_IMAGES[1] || GALLERY_IMAGES[0]);
  const [phase, setPhase] = useState<MomentsPhase>('idle');
  const [burnOrigin, setBurnOrigin] = useState({ bx: '50%', by: '50%' });
  const indexRef = useRef(0);
  const busyRef = useRef(false);
  const holdTimerRef = useRef(0);
  const igniteTimerRef = useRef(0);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const noiseRef = useRef<SVGFETurbulenceElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const visibleRef = useRef(true);
  const reduceMotionRef = useRef(false);
  const startBurnRef = useRef<() => void>(() => {});

  const at = useCallback((n: number) => {
    const len = GALLERY_IMAGES.length;
    return GALLERY_IMAGES[((n % len) + len) % len];
  }, []);

  const schedule = useCallback(() => {
    window.clearTimeout(holdTimerRef.current);
    if (!visibleRef.current || document.hidden) return;
    holdTimerRef.current = window.setTimeout(() => startBurnRef.current(), CLAN_MOMENTS_HOLD_MS);
  }, []);

  const beginBurnGrow = useCallback(() => {
    const frame = frameRef.current;
    setPhase('burning');
    if (frame) {
      frame.classList.remove('is-igniting', 'is-burning');
      void frame.offsetWidth;
      frame.classList.add('is-burning');
    }
  }, []);

  const startBurn = useCallback(() => {
    if (busyRef.current) return;
    busyRef.current = true;

    const nextIndex = indexRef.current + 1;
    indexRef.current = nextIndex;

    if (reduceMotionRef.current) {
      setCurSrc(at(nextIndex));
      setNextSrc(at(nextIndex + 1));
      busyRef.current = false;
      schedule();
      return;
    }

    setBurnOrigin({
      bx: `${(8 + Math.random() * 84).toFixed(1)}%`,
      by: `${(8 + Math.random() * 84).toFixed(1)}%`,
    });

    // Fresh noise field each cycle — only used on the ember ring, not the photos.
    const noise = noiseRef.current;
    if (noise) {
      noise.setAttribute('seed', String(Math.floor(Math.random() * 9999)));
      noise.setAttribute('baseFrequency', (0.022 + Math.random() * 0.016).toFixed(3));
    }

    // Incoming photo under the hole; outgoing stays on the burn frame until animation ends.
    setNextSrc(at(nextIndex));

    const frame = frameRef.current;
    if (frame) {
      frame.classList.remove('is-burning', 'is-igniting');
      void frame.offsetWidth;
      frame.classList.add('is-igniting');
    }
    setPhase('igniting');

    window.clearTimeout(igniteTimerRef.current);
    igniteTimerRef.current = window.setTimeout(beginBurnGrow, CLAN_MOMENTS_IGNITE_MS);
  }, [at, schedule, beginBurnGrow]);

  startBurnRef.current = startBurn;

  const onBurnEnd = useCallback(
    (event: AnimationEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return;
      if (event.animationName !== 'clanBurnGrow' && event.animationName !== 'clanBurnFade') {
        return;
      }

      const frame = frameRef.current;
      const settledSrc = at(indexRef.current);

      // Hide the burn frame first so removing the mask can't flash the old photo.
      // The under-layer already shows `settledSrc`.
      if (frame) frame.style.visibility = 'hidden';

      flushSync(() => {
        setCurSrc(settledSrc);
        setPhase('idle');
      });

      frame?.classList.remove('is-burning', 'is-igniting');
      setNextSrc(at(indexRef.current + 1));

      // Reveal after the new top image has painted.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (frame) frame.style.visibility = '';
          busyRef.current = false;
          schedule();
        });
      });
    },
    [at, schedule],
  );

  useEffect(() => {
    reduceMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    schedule();

    const stage = stageRef.current;
    const io =
      stage &&
      new IntersectionObserver(
        ([entry]) => {
          visibleRef.current = Boolean(entry?.isIntersecting);
          if (visibleRef.current) schedule();
          else {
            window.clearTimeout(holdTimerRef.current);
            window.clearTimeout(igniteTimerRef.current);
          }
        },
        { threshold: 0.2 },
      );
    if (stage && io) io.observe(stage);

    const onVisibility = () => {
      if (document.hidden) {
        window.clearTimeout(holdTimerRef.current);
        window.clearTimeout(igniteTimerRef.current);
      } else schedule();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const warm = new Image();
    warm.src = at(2);

    return () => {
      window.clearTimeout(holdTimerRef.current);
      window.clearTimeout(igniteTimerRef.current);
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [schedule, at]);

  const frameStyle = {
    '--bx': burnOrigin.bx,
    '--by': burnOrigin.by,
  } as CSSProperties;

  const frameClass =
    phase === 'igniting'
      ? 'clan-moments-frame is-igniting'
      : phase === 'burning'
        ? 'clan-moments-frame is-burning'
        : 'clan-moments-frame';

  return (
    <div className="clan-moments text-left">
      <p className="clan-moments-label mb-2 text-xs font-medium uppercase tracking-[0.18em] text-[#ad897e]">
        Clan moments
      </p>

      <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
        <filter id="clanBurnRough" x="-12%" y="-12%" width="124%" height="124%">
          <feTurbulence
            ref={noiseRef}
            type="fractalNoise"
            baseFrequency="0.028"
            numOctaves="4"
            seed="7"
            result="n"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="n"
            scale="26"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>

      <div ref={stageRef} className="clan-moments-stage" aria-live="polite">
        <div className="clan-moments-layer">
          <img src={nextSrc} alt="" decoding="async" />
        </div>

        <div ref={frameRef} className={frameClass} style={frameStyle} onAnimationEnd={onBurnEnd}>
          <div className="clan-moments-layer clan-moments-cur">
            <img src={curSrc} alt="Iron Forged clan moment" decoding="async" />
          </div>
          <div className="clan-moments-layer clan-moments-ember" aria-hidden />
          <div className="clan-moments-layer clan-moments-spark" aria-hidden />
        </div>
      </div>
    </div>
  );
}

/**
 * Right-column RuneProfile clan activity (level ups, new items, valuable drops).
 *
 * @returns Activity feed column.
 */
function ClanActivityFeed() {
  const [activities, setActivities] = useState<RuneProfileActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const feed = await fetchClanActivityFeed({
          limit: 7,
          activityTypes: [...HOME_ACTIVITY_TYPES],
        });
        if (!alive) return;
        setActivities(Array.isArray(feed.activities) ? feed.activities.slice(0, 7) : []);
        setError(null);
      } catch (err) {
        if (!alive) return;
        setError(err instanceof Error ? err.message : 'Failed to load clan activity.');
      } finally {
        if (alive) setLoading(false);
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, []);

  const rows = useMemo(() => activities.slice(0, 7), [activities]);

  return (
    <div className="clan-activity text-left">
      <div className="clan-activity-head mb-2 flex items-baseline justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#ad897e]">
          Clan activity
        </p>
        <div className="flex items-center gap-3">
          <Link to="/news" className="text-[11px] text-[#cfa194] hover:text-[#ffe2d8]">
            View all
          </Link>
          <a
            href="https://www.runeprofile.com/clan/Iron%20Forged"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-[#cfa194] hover:text-[#ffe2d8]"
          >
            RuneProfile
            <ExternalLink className="h-3 w-3 opacity-70" />
          </a>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-[#d8b6ab]">
          <Loader2 className="h-4 w-4 animate-spin text-[#f9bd22]" />
          Loading recent activity…
        </div>
      ) : error ? (
        <p className="py-6 text-sm text-[#cfa194]">
          {displayText(error, 'Failed to load clan activity.')}
        </p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-sm text-[#cfa194]">No recent level ups, items, or drops yet.</p>
      ) : (
        <ul className="clan-activity-list">
          {rows.map((activity) => (
            <ClanActivityRow key={activity.id} activity={activity} />
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Public landing page: hero with clan intro, CTAs, photo spotlight + activity feed.
 *
 * @returns The homepage element.
 */
export function HomePage() {
  const { user, login } = useAuth();

  return (
    <div className="home-page bg-transparent flex h-full min-h-0 flex-col overflow-x-hidden overflow-y-auto">
      <section className="relative flex min-h-0 flex-1 flex-col justify-center overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/45 to-black/70" />

        <div className="home-page-inner relative z-10 mx-auto flex w-full max-w-6xl min-h-0 flex-col px-4 sm:px-6">
          <div className="home-page-hero text-center max-w-3xl mx-auto shrink-0">
            <div className="home-page-logo">
              <img
                src="/brand/mark.webp"
                alt="Iron Forged"
                className="mx-auto object-contain drop-shadow-2xl"
              />
            </div>

            <h1 className="home-page-title font-bold text-white tracking-tight leading-tight">
              Iron Forged
            </h1>

            <p className="home-page-tagline text-amber-400 font-medium">
              Old School RuneScape Clan
            </p>

            <p className="home-page-blurb text-stone-300 leading-relaxed max-w-2xl mx-auto break-words">
              Welcome to Iron Forged. We are an established ironman only clan looking for players
              who want to hang out and have a fun time. Whether you&apos;re a skiller or a PvMer, or
              just looking to socialize with some cool people, you&apos;ll find a place for yourself
              within our ranks.
            </p>

            <div className="home-page-ctas mx-auto flex w-full max-w-3xl flex-col sm:flex-row sm:flex-wrap sm:justify-center">
              {user ? (
                <ProfileLink className="home-page-cta inline-flex w-full max-w-full min-w-0 sm:w-auto items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold leading-tight whitespace-normal text-center transition-colors">
                  <Trophy className="w-5 h-5" />
                  View My Profile
                  <ChevronRight className="w-4 h-4" />
                </ProfileLink>
              ) : (
                <button
                  onClick={login}
                  className="home-page-cta inline-flex w-full max-w-full min-w-0 sm:w-auto items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold leading-tight whitespace-normal text-center transition-colors"
                >
                  <LogIn className="w-5 h-5" />
                  Sign in with Discord
                </button>
              )}

              <a
                href="https://discord.gg/ironforged"
                target="_blank"
                rel="noopener noreferrer"
                className="home-page-cta inline-flex w-full max-w-full min-w-0 sm:w-auto items-center justify-center gap-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white font-bold leading-tight whitespace-normal text-center transition-colors border border-stone-700"
              >
                <img src={DISCORD_ICON_URL} alt="" className="h-5 w-5" />
                Join Discord
                <ExternalLink className="w-3.5 h-3.5 ml-0.5 opacity-60" />
              </a>
              <a
                href="https://wiseoldman.net/groups/4446"
                target="_blank"
                rel="noopener noreferrer"
                className="home-page-cta inline-flex w-full max-w-full min-w-0 sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#2a2a2a] hover:bg-[#393939] text-[#ffdbd0] font-bold leading-tight whitespace-normal text-center transition-colors border border-[#5c4037]"
              >
                <Trophy className="w-5 h-5 text-[#f9bd22]" />
                View WOM
                <ExternalLink className="w-3.5 h-3.5 ml-0.5 opacity-60" />
              </a>
            </div>
          </div>

          <div className="home-page-columns grid min-h-0 grid-cols-1 lg:grid-cols-2 border-t border-[#5c4037]/60">
            <ClanMoments />
            <ClanActivityFeed />
          </div>
        </div>
      </section>
    </div>
  );
}
