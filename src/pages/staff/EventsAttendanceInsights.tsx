/**
 * Attendance insights panel (trend chart, player and host leaderboards) shown on the Events team
 * landing in `StaffTeamLandingPage` to users who can view attendance. The day dialog and pure
 * helpers live in `./attendance/`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { Loader2 } from 'lucide-react';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { useAuth } from '@/contexts/AuthContext';
import { API_URLS } from '@/lib/api-config';
import { jsonAuthHeaders } from '@/lib/apiClient';
import { isDateInRange, toGroupKey } from '@/lib/attendanceUtils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { AttendanceRecord, EventGroup } from './attendance/attendanceTypes';
import { InsightsDayDialog } from './attendance/InsightsDayDialog';
import {
  formatDayLabel,
  resolveGroupHost,
  type DailyTrendPoint,
} from './attendance/insightsHelpers';

type InsightsTab = 'trend' | 'attendance-leaderboard' | 'host-leaderboard';

/**
 * Events overview insights — attendance trend + leaderboards for the floor landing.
 */
export function EventsAttendanceInsights() {
  const { isAdmin, hasPermission } = useAuth();
  const canView =
    isAdmin ||
    hasPermission('view_cruddy') ||
    hasPermission('edit_cruddy') ||
    hasPermission('is_events_team_member');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [tab, setTab] = useState<InsightsTab>('trend');
  /** Days back from today the trend covers; null is the whole history. */
  const [trendWindowDays, setTrendWindowDays] = useState<number | null>(90);
  const [playerStart, setPlayerStart] = useState('');
  const [playerEnd, setPlayerEnd] = useState('');
  const [hostStart, setHostStart] = useState('');
  const [hostEnd, setHostEnd] = useState('');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [expandedParticipantKeys, setExpandedParticipantKeys] = useState<Set<string>>(
    () => new Set(),
  );

  const chartCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const attendanceRequest = useCallback(
    async (endpoint: string): Promise<Record<string, unknown>> => {
      const stagingToken = localStorage.getItem('staging_auth_token');
      const headers = jsonAuthHeaders();

      let response = await fetch(`${API_URLS.ATTENDANCE}${endpoint}`, {
        credentials: 'include',
        headers,
      });
      if (response.status === 401 && stagingToken) {
        response = await fetch(`${API_URLS.ATTENDANCE}${endpoint}`, {
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(String(payload?.error || `Attendance API failed (${response.status})`));
      }
      return payload as Record<string, unknown>;
    },
    [],
  );

  useEffect(() => {
    if (!canView) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const recordsPayload = await attendanceRequest('/attendance/records?page=1&limit=10000');
        if (cancelled) return;
        setRecords((recordsPayload.results as AttendanceRecord[]) || []);
      } catch (requestError) {
        if (cancelled) return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Failed to load attendance insights.',
        );
        setRecords([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [attendanceRequest, canView]);

  const groupedEvents = useMemo<EventGroup[]>(() => {
    const groups = new Map<string, EventGroup>();
    for (const record of records) {
      const eventName = record.event || 'Unassigned Event';
      const key = toGroupKey(eventName, record.date);
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          event: eventName,
          date: record.date,
          host: '',
          attendees: [],
        });
      }
      const group = groups.get(key);
      if (!group) continue;
      group.attendees.push(record);
    }
    for (const group of groups.values()) {
      group.host = resolveGroupHost(group.attendees);
    }
    return Array.from(groups.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [records]);

  const stats = useMemo(() => {
    const players = new Set<string>();
    for (const record of records) {
      const name = String(record.name || '')
        .trim()
        .toLowerCase();
      if (name) players.add(name);
    }
    return {
      total_records: records.length,
      unique_players: players.size,
      unique_events: groupedEvents.length,
    };
  }, [groupedEvents.length, records]);

  /** Trend windows, measured back from today. null means the whole history. */
  const TREND_WINDOWS: { label: string; days: number | null }[] = [
    { label: '30 days', days: 30 },
    { label: '90 days', days: 90 },
    { label: '1 year', days: 365 },
    { label: 'All time', days: null },
  ];

  const allTrendPoints = useMemo<DailyTrendPoint[]>(() => {
    const byDate = new Map<string, DailyTrendPoint>();
    for (const group of groupedEvents) {
      const existing = byDate.get(group.date) || {
        date: group.date,
        eventsHosted: 0,
        recordsPerDay: 0,
        events: [],
      };
      existing.eventsHosted += 1;
      existing.recordsPerDay += group.attendees.length;
      existing.events.push(group);
      byDate.set(group.date, existing);
    }
    for (const point of byDate.values()) {
      point.events.sort((a, b) => a.event.localeCompare(b.event));
    }
    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [groupedEvents]);

  // Cut relative to today, not to the newest record: a quiet fortnight should
  // read as a quiet fortnight, not silently shift the window back to whenever
  // the last event happened.
  const dailyTrendPoints = useMemo<DailyTrendPoint[]>(() => {
    if (trendWindowDays === null) return allTrendPoints;
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - trendWindowDays);
    const cutoffKey = cutoff.toISOString().slice(0, 10);
    return allTrendPoints.filter((point) => point.date >= cutoffKey);
  }, [allTrendPoints, trendWindowDays]);

  const selectedDay = useMemo(
    () => dailyTrendPoints.find((point) => point.date === selectedDate) || null,
    [dailyTrendPoints, selectedDate],
  );

  useEffect(() => {
    setExpandedParticipantKeys(new Set());
  }, [selectedDate]);

  // A day picked in one window may not exist in a narrower one.
  useEffect(() => {
    if (selectedDate && !dailyTrendPoints.some((point) => point.date === selectedDate)) {
      setSelectedDate(null);
    }
  }, [dailyTrendPoints, selectedDate]);

  const toggleParticipants = useCallback((eventKey: string) => {
    setExpandedParticipantKeys((prev) => {
      const next = new Set(prev);
      if (next.has(eventKey)) next.delete(eventKey);
      else next.add(eventKey);
      return next;
    });
  }, []);

  /**
   * Players ranked by unique events attended (event+date), not raw row count.
   * Names are merged case-insensitively so "Bob" / "bob" don't double-count.
   */
  const playerLeaderboard = useMemo(() => {
    const byPlayer = new Map<string, { display: string; eventKeys: Set<string> }>();
    for (const record of records) {
      if (!isDateInRange(record.date, playerStart, playerEnd)) continue;
      const display = String(record.name || '').trim();
      if (!display) continue;
      const key = display.toLowerCase();
      const eventKey = toGroupKey(record.event || 'Unassigned Event', record.date);
      const entry = byPlayer.get(key);
      if (entry) {
        entry.eventKeys.add(eventKey);
        if (display.length > entry.display.length) entry.display = display;
      } else {
        byPlayer.set(key, { display, eventKeys: new Set([eventKey]) });
      }
    }
    return Array.from(byPlayer.values())
      .map((entry) => ({ name: entry.display, count: entry.eventKeys.size }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 10);
  }, [playerEnd, playerStart, records]);

  /**
   * Hosts ranked by unique event groups hosted (event+date), using the group's
   * majority host — not inflated by per-attendee host repeats.
   */
  const hostLeaderboard = useMemo(() => {
    const byHost = new Map<string, { display: string; count: number }>();
    for (const group of groupedEvents) {
      if (!isDateInRange(group.date, hostStart, hostEnd)) continue;
      const display = String(group.host || '').trim();
      if (!display) continue;
      const key = display.toLowerCase();
      const entry = byHost.get(key);
      if (entry) {
        entry.count += 1;
        if (display.length > entry.display.length) entry.display = display;
      } else {
        byHost.set(key, { display, count: 1 });
      }
    }
    return Array.from(byHost.values())
      .map((entry) => ({ host: entry.display, count: entry.count }))
      .sort((a, b) => b.count - a.count || a.host.localeCompare(b.host))
      .slice(0, 10);
  }, [groupedEvents, hostEnd, hostStart]);

  useEffect(() => {
    let frameId = 0;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }
    if (tab !== 'trend' || dailyTrendPoints.length === 0) return;

    frameId = window.requestAnimationFrame(() => {
      const canvas = chartCanvasRef.current;
      if (!canvas) return;

      const labels = dailyTrendPoints.map((point) => formatDayLabel(point.date));
      const eventsHosted = dailyTrendPoints.map((point) => point.eventsHosted);
      const recordsPerDay = dailyTrendPoints.map((point) => point.recordsPerDay);

      chartRef.current = new Chart(canvas, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'Events',
              data: eventsHosted,
              yAxisID: 'yEvents',
              borderColor: '#e8a060',
              backgroundColor: (context) => {
                const { chart } = context;
                const { ctx, chartArea } = chart;
                if (!chartArea) return 'rgba(232, 160, 96, 0.12)';
                const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
                gradient.addColorStop(0, 'rgba(232, 160, 96, 0.35)');
                gradient.addColorStop(1, 'rgba(232, 160, 96, 0.02)');
                return gradient;
              },
              fill: true,
              tension: 0.35,
              borderWidth: 2.5,
              pointRadius: 0,
              pointHoverRadius: 0,
              pointHitRadius: 18,
            },
            {
              label: 'Attendance',
              data: recordsPerDay,
              yAxisID: 'yRecords',
              borderColor: '#e24f12',
              backgroundColor: (context) => {
                const { chart } = context;
                const { ctx, chartArea } = chart;
                if (!chartArea) return 'rgba(226, 79, 18, 0.1)';
                const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
                gradient.addColorStop(0, 'rgba(226, 79, 18, 0.28)');
                gradient.addColorStop(1, 'rgba(226, 79, 18, 0.02)');
                return gradient;
              },
              fill: true,
              tension: 0.35,
              borderWidth: 2.5,
              pointRadius: 0,
              pointHoverRadius: 0,
              pointHitRadius: 18,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: {
            mode: 'index',
            intersect: false,
          },
          onHover: (event, elements) => {
            const target = event.native?.target;
            if (!(target instanceof HTMLElement)) return;
            target.style.cursor = elements.length ? 'pointer' : 'default';
          },
          onClick: (_event, elements) => {
            if (!elements.length) return;
            const index = elements[0]?.index;
            if (index === undefined || index < 0) return;
            const point = dailyTrendPoints[index];
            if (point) setSelectedDate(point.date);
          },
          plugins: {
            legend: {
              labels: {
                color: '#b9a89a',
                boxWidth: 12,
                boxHeight: 12,
                usePointStyle: true,
                pointStyle: 'rect',
                font: {
                  family: "'JetBrains Mono', ui-monospace, monospace",
                  size: 11,
                  weight: 700,
                },
              },
            },
            tooltip: {
              backgroundColor: '#12100e',
              titleColor: '#f3e8df',
              bodyColor: '#b9a89a',
              borderColor: '#5c4037',
              borderWidth: 1,
              padding: 10,
              titleFont: {
                family: "'JetBrains Mono', ui-monospace, monospace",
                size: 11,
                weight: 700,
              },
              bodyFont: {
                family: "'IBM Plex Sans', sans-serif",
                size: 12,
              },
            },
          },
          scales: {
            x: {
              ticks: {
                color: '#7d6c60',
                maxTicksLimit: 8,
                font: {
                  family: "'JetBrains Mono', ui-monospace, monospace",
                  size: 10,
                },
              },
              grid: {
                color: 'rgba(92, 64, 55, 0.28)',
              },
              border: {
                color: '#5c4037',
              },
            },
            yEvents: {
              beginAtZero: true,
              position: 'left',
              ticks: {
                color: '#e8a060',
                precision: 0,
                font: {
                  family: "'JetBrains Mono', ui-monospace, monospace",
                  size: 10,
                },
              },
              grid: {
                color: 'rgba(92, 64, 55, 0.22)',
              },
              border: {
                color: '#5c4037',
              },
              title: {
                display: true,
                text: 'EVENTS',
                color: '#e8a060',
                font: {
                  family: "'JetBrains Mono', ui-monospace, monospace",
                  size: 10,
                  weight: 700,
                },
              },
            },
            yRecords: {
              beginAtZero: true,
              position: 'right',
              ticks: {
                color: '#e24f12',
                precision: 0,
                font: {
                  family: "'JetBrains Mono', ui-monospace, monospace",
                  size: 10,
                },
              },
              grid: {
                drawOnChartArea: false,
              },
              border: {
                color: '#5c4037',
              },
              title: {
                display: true,
                text: 'ATTENDANCE',
                color: '#e24f12',
                font: {
                  family: "'JetBrains Mono', ui-monospace, monospace",
                  size: 10,
                  weight: 700,
                },
              },
            },
          },
        },
      });
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [dailyTrendPoints, tab]);

  if (!canView) return null;

  return (
    <>
      <StaffSheet
        code="insights"
        title="Attendance insights"
        description="Floor-wide trend and leaderboards — click a day on the trend to inspect events, hosts, and participants."
      >
        {loading ? (
          <div className={`flex items-center gap-2 py-8 ${staffSurface.prose}`}>
            <Loader2 className="h-4 w-4 animate-spin text-[#e8a060]" />
            Loading insights…
          </div>
        ) : error ? (
          <div className="border border-[#f07178] bg-[#f07178]/10 px-3 py-2.5 text-sm text-[#f07178]">
            {error}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { label: 'Total records', value: stats.total_records },
                { label: 'Unique players', value: stats.unique_players },
                { label: 'Event nights', value: stats.unique_events },
              ].map((stat) => (
                <div key={stat.label} className="border border-[#5c4037] bg-[#0e0c0a] px-4 py-3">
                  <p className="staff-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#7d6c60]">
                    {stat.label}
                  </p>
                  <p className={`${staffSurface.title} mt-1 text-2xl`}>{stat.value}</p>
                </div>
              ))}
            </div>

            <Tabs
              value={tab}
              onValueChange={(value) => setTab(value as InsightsTab)}
              className="w-full"
            >
              <TabsList className="mb-3 flex h-auto w-full flex-col gap-1 rounded-none border border-[#5c4037] bg-[#0e0c0a] p-1 sm:w-auto sm:flex-row">
                <TabsTrigger
                  value="trend"
                  className="w-full justify-start rounded-none data-[state=active]:bg-[#e24f12]/25 data-[state=active]:text-[#fff4e6] sm:w-auto"
                >
                  Trend
                </TabsTrigger>
                <TabsTrigger
                  value="attendance-leaderboard"
                  className="w-full justify-start rounded-none data-[state=active]:bg-[#e24f12]/25 data-[state=active]:text-[#fff4e6] sm:w-auto"
                >
                  Players
                </TabsTrigger>
                <TabsTrigger
                  value="host-leaderboard"
                  className="w-full justify-start rounded-none data-[state=active]:bg-[#e24f12]/25 data-[state=active]:text-[#fff4e6] sm:w-auto"
                >
                  Hosts
                </TabsTrigger>
              </TabsList>

              <TabsContent value="trend">
                <div className="if-trendwindow" role="group" aria-label="Trend period">
                  {TREND_WINDOWS.map((window) => (
                    <button
                      key={window.label}
                      type="button"
                      className="if-btn if-trendwindow__btn"
                      aria-pressed={trendWindowDays === window.days}
                      onClick={() => setTrendWindowDays(window.days)}
                    >
                      {window.label}
                    </button>
                  ))}
                </div>

                {dailyTrendPoints.length === 0 ? (
                  <p
                    className={`border border-[#5c4037] bg-[#0e0c0a] px-3 py-8 text-center ${staffSurface.prose}`}
                  >
                    No trend data yet.
                  </p>
                ) : (
                  <div className="staff-trend-chart border border-[#5c4037] bg-[#0e0c0a] p-4">
                    <p className="if-small" style={{ marginBottom: 8 }}>
                      {trendWindowDays === null
                        ? 'All recorded events. Click a day to inspect it.'
                        : `The last ${trendWindowDays} days. Click a day to inspect it.`}
                    </p>
                    <div className="h-72 w-full sm:h-80">
                      <canvas ref={chartCanvasRef} />
                    </div>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="attendance-leaderboard">
                <div className="mb-3 grid gap-2 sm:grid-cols-2">
                  <input
                    type="date"
                    value={playerStart}
                    onChange={(event) => setPlayerStart(event.target.value)}
                    className={staffSurface.input}
                    aria-label="Player leaderboard from date"
                  />
                  <input
                    type="date"
                    value={playerEnd}
                    onChange={(event) => setPlayerEnd(event.target.value)}
                    className={staffSurface.input}
                    aria-label="Player leaderboard to date"
                  />
                </div>
                <p className="staff-mono mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#7d6c60]">
                  Ranked by unique event nights attended
                </p>
                <div className="overflow-x-auto border border-[#5c4037]">
                  <table className="staff-table">
                    <thead>
                      <tr>
                        <th>Player</th>
                        <th className="text-right">Events</th>
                      </tr>
                    </thead>
                    <tbody>
                      {playerLeaderboard.map((entry) => (
                        <tr key={entry.name.toLowerCase()}>
                          <td>{entry.name}</td>
                          <td className="text-right">{entry.count}</td>
                        </tr>
                      ))}
                      {playerLeaderboard.length === 0 ? (
                        <tr>
                          <td colSpan={2} className="px-3 py-6 text-center text-[#7d6c60]">
                            No player data for this range.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </TabsContent>

              <TabsContent value="host-leaderboard">
                <div className="mb-3 grid gap-2 sm:grid-cols-2">
                  <input
                    type="date"
                    value={hostStart}
                    onChange={(event) => setHostStart(event.target.value)}
                    className={staffSurface.input}
                    aria-label="Host leaderboard from date"
                  />
                  <input
                    type="date"
                    value={hostEnd}
                    onChange={(event) => setHostEnd(event.target.value)}
                    className={staffSurface.input}
                    aria-label="Host leaderboard to date"
                  />
                </div>
                <p className="staff-mono mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#7d6c60]">
                  Ranked by unique event nights hosted
                </p>
                <div className="overflow-x-auto border border-[#5c4037]">
                  <table className="staff-table">
                    <thead>
                      <tr>
                        <th>Host</th>
                        <th className="text-right">Events</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hostLeaderboard.map((entry) => (
                        <tr key={entry.host.toLowerCase()}>
                          <td>{entry.host}</td>
                          <td className="text-right">{entry.count}</td>
                        </tr>
                      ))}
                      {hostLeaderboard.length === 0 ? (
                        <tr>
                          <td colSpan={2} className="px-3 py-6 text-center text-[#7d6c60]">
                            No host data for this range.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </StaffSheet>

      {selectedDay ? (
        <InsightsDayDialog
          selectedDay={selectedDay}
          setSelectedDate={setSelectedDate}
          expandedParticipantKeys={expandedParticipantKeys}
          toggleParticipants={toggleParticipants}
        />
      ) : null}
    </>
  );
}
