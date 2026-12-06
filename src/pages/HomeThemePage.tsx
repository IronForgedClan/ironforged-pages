/**
 * / (home): the Iron Forged homepage — hero slideshow, clan feed, competitions and side tabs.
 * Public (site.home).
 */
import { useEffect, useState } from 'react';

import { StonePanel } from '@/components/if/Stone';
import { HeroSlideshow } from '@/components/if/HeroSlideshow';
import { ClanFeed, CompetitionsPanel } from '@/components/if/Panels';
import { ForgeHeatWell } from '@/components/if/ForgeHeat';
import { SidePanelTabs } from '@/components/if/sideTabs';
import { MOCK_FEED, type Competition, type FeedItem, type Slide } from '@/data/homepage.mock';
import { fetchHomepageSlides, toSlides } from '@/lib/homepageSlides';
import { toFeedItem } from '@/lib/clanFeed';
import { fetchClanActivityFeed } from '@/lib/runeprofile';
import { API_URLS, IRONFORGED_WOM_GROUP_ID } from '@/lib/api-config';
import '@/styles/ironforged.css';

/**
 * WOM's own metric art. The vendored boss icons do not cover every metric the
 * competitions use, so the competition tile takes its icon from the source the
 * competition itself comes from.
 */
const WOM_METRIC_ICON_BASE =
  'https://raw.githubusercontent.com/wise-old-man/wise-old-man/master/app/public/img/metrics';

const womMetricIcon = (metric: string) => `${WOM_METRIC_ICON_BASE}/${metric}.png`;

type WomParticipation = {
  player?: { displayName?: string; username?: string };
  progress?: { gained?: number };
  score?: number;
};

/** One WOM competition. The endpoint returns an array per kind, not one object. */
type WomCompetition = {
  id: number;
  title: string;
  metric: string;
  endsAt: string;
  participations?: WomParticipation[];
};

function toCompetition(c: WomCompetition, kind: 'botw' | 'sotw'): Competition {
  const standings = (c.participations ?? [])
    .map((p) => ({
      rsn: p.player?.displayName || p.player?.username || 'Unknown player',
      value: p.progress?.gained ?? p.score ?? 0,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 3);

  return {
    id: `${kind}-${c.id}`,
    kind,
    target: c.title,
    iconUrl: womMetricIcon(c.metric),
    endsAt: c.endsAt,
    standings,
    // WOM owns the full leaderboard; our page only mirrors the top few.
    standingsUrl: `https://wiseoldman.net/competitions/${c.id}`,
  };
}

/**
 * How often the clan feed re-reads RuneProfile while the tab is open.
 *
 * The gateway holds its own copy for one to five minutes, so polling faster
 * than this would return the same answer; the client cache is bypassed on a
 * refresh, or it would just re-read localStorage and never change.
 */
const FEED_REFRESH_MS = 3 * 60_000;

/**
 * Homepage theme, first pass. Tokens and components from the handoff spec.
 * Live where ironforged-services already has it; mock where it does not.
 */
export default function HomeThemePage() {
  const [feed, setFeed] = useState<FeedItem[]>(MOCK_FEED);
  const [comps, setComps] = useState<Competition[]>([]);
  const [feedError, setFeedError] = useState(false);
  const [compError, setCompError] = useState(false);
  // Staff-managed photos; until they load (or if the API is down) the slider shows only the landing slide,
  // so a photo staff removed never comes back.
  const [slides, setSlides] = useState<Slide[]>([]);

  useEffect(() => {
    let alive = true;
    fetchHomepageSlides()
      .then((list) => alive && setSlides(toSlides(list)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Drops and achievements land continuously, so the feed refreshes behind
  // the page rather than only on load. Polling stops while the tab is hidden
  // and catches up the moment it comes back, so an idle tab costs nothing.
  useEffect(() => {
    let alive = true;

    const loadFeed = (forceRefresh = false) =>
      fetchClanActivityFeed({ limit: 100, forceRefresh })
        .then((body) => {
          const mapped = (body.activities ?? [])
            .map(toFeedItem)
            .filter((x): x is FeedItem => x !== null);
          if (alive && mapped.length) {
            setFeed(mapped.reverse());
            setFeedError(false);
          }
        })
        .catch(() => alive && setFeedError(true));

    // First paint may come from cache; every refresh after it goes upstream.
    loadFeed();

    const refresh = () => loadFeed(true);
    let timer = window.setInterval(refresh, FEED_REFRESH_MS);
    const onVisible = () => {
      window.clearInterval(timer);
      if (document.visibilityState !== 'visible') return;
      refresh();
      timer = window.setInterval(refresh, FEED_REFRESH_MS);
    };
    document.addEventListener('visibilitychange', onVisible);

    fetch(`${API_URLS.API}/osrs/wom/group/botw-sotw?id=${IRONFORGED_WOM_GROUP_ID}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { botw?: WomCompetition[]; sotw?: WomCompetition[] } | null) => {
        if (!alive || !body) return;
        // Every running competition, both kinds — the pager scales to the count.
        setComps([
          ...(body.botw ?? []).map((c) => toCompetition(c, 'botw')),
          ...(body.sotw ?? []).map((c) => toCompetition(c, 'sotw')),
        ]);
      })
      .catch(() => alive && setCompError(true));

    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return (
    <>
      <div className="if-page">
        <div className="if-body">
          <div className="if-main">
            <StonePanel variant="well" className="if-hero-well">
              <HeroSlideshow slides={slides} />
            </StonePanel>

            <div className="if-lower">
              <ClanFeed items={feed} error={feedError} />
              <CompetitionsPanel competitions={comps} error={compError} />
            </div>
          </div>

          <div className="if-side">
            <StonePanel className="if-heat">
              <ForgeHeatWell />
            </StonePanel>

            <StonePanel className="if-sidepanel">
              <SidePanelTabs feed={feed} feedError={feedError} />
            </StonePanel>
          </div>
        </div>
      </div>
    </>
  );
}
