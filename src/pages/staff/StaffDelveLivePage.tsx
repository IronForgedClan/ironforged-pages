/**
 * /staff/seasonal/delve/live: Delve Bingo per-team progress with an expandable full board (task titles
 * on hover), ranked by points. Admiral+ or the seasonal team (staff.seasonal.config).
 */
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { type DelveLiveTeam, delvePoints, fetchDelveLive } from '@/lib/delve';
import { DelveTile } from '@/pages/seasonal/DelveTile';

export default function StaffDelveLivePage() {
  const [teams, setTeams] = useState<DelveLiveTeam[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setTeams(await fetchDelveLive());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed');
    }
  }, []);
  useEffect(() => void load(), [load]);

  const points = new Map((teams ?? []).map((t) => [t.slot, delvePoints(t.tiles)]));
  const ranked = [...(teams ?? [])].sort(
    (a, b) => (points.get(b.slot) ?? 0) - (points.get(a.slot) ?? 0) || a.slot - b.slot,
  );

  return (
    <div className="space-y-6">
      {/* Title and summary come from the seasonal console; only the action stays here. */}
      <div className="flex justify-end">
        <StaffButton onClick={() => void load()}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </StaffButton>
      </div>
      {error ? (
        <p role="alert" className="border border-[#f07178] px-3 py-2 text-sm text-[#f07178]">
          {error}
        </p>
      ) : null}
      <StaffSheet flush>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-[#f3e8df]">
            {/* No staff-section-code on the row: its display:inline-flex pulls the header out of the columns. */}
            <thead>
              <tr className={`${staffSurface.mono} font-bold lowercase tracking-[0.08em]`}>
                <th className="p-3">Team</th>
                <th className="p-3">Points</th>
                <th className="p-3">Completed</th>
                <th className="p-3">Deepest row</th>
                <th className="p-3">Pending</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {ranked.map((t) => (
                <tr key={t.slot} className="border-t border-[#5c4037]">
                  <td className="p-3">{t.name || `Team ${t.slot}`}</td>
                  <td className="p-3 font-bold">{points.get(t.slot)}</td>
                  <td className="p-3">{t.completed_count}</td>
                  <td className="p-3">{t.deepest_row}</td>
                  <td className="p-3">{t.pending_count}</td>
                  <td className="p-3 text-right">
                    <StaffButton size="sm" onClick={() => setOpen(open === t.slot ? null : t.slot)}>
                      {open === t.slot ? 'Hide board' : 'Show board'}
                    </StaffButton>
                  </td>
                </tr>
              ))}
              {teams?.length === 0 ? (
                <tr>
                  <td className="p-3 text-[#7d6c60]" colSpan={6}>
                    No teams yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </StaffSheet>
      {teams
        ?.filter((t) => t.slot === open)
        .map((t) => (
          <StaffSheet key={t.slot} title={`${t.name || `Team ${t.slot}`} board`}>
            <div className="max-w-full overflow-x-auto">
              <div className="flex w-max flex-col gap-1">
                {Array.from(
                  { length: Math.max(0, ...t.tiles.map((x) => x.row)) },
                  (_, i) => i + 1,
                ).map((row) => (
                  <div key={row} className="flex gap-1">
                    {t.tiles
                      .filter((x) => x.row === row)
                      .sort((a, b) => a.col - b.col)
                      .map((x) => (
                        <DelveTile key={x.col} tile={x} />
                      ))}
                  </div>
                ))}
              </div>
            </div>
          </StaffSheet>
        ))}
    </div>
  );
}
