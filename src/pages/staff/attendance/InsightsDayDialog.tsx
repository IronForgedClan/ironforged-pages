/**
 * Day-detail dialog of the attendance insights panel: the events held on the clicked trend day,
 * each with its host and an expandable participant list.
 */
import { ChevronDown, ChevronRight, X } from 'lucide-react';
import { StaffButton } from '@/components/staff/StaffButton';
import { staffSurface } from '@/components/staff/staffTheme';
import { formatDayLabel, uniqueParticipantNames, type DailyTrendPoint } from './insightsHelpers';

interface InsightsDayDialogProps {
  selectedDay: DailyTrendPoint;
  setSelectedDate: (date: string | null) => void;
  expandedParticipantKeys: Set<string>;
  toggleParticipants: (eventKey: string) => void;
}

/** Modal over the insights panel; clicking the backdrop or the X closes it. */
export function InsightsDayDialog({
  selectedDay,
  setSelectedDate,
  expandedParticipantKeys,
  toggleParticipants,
}: InsightsDayDialogProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/70 p-4 sm:items-center"
      role="presentation"
      onClick={() => setSelectedDate(null)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="insights-day-title"
        className="staff-sheet ui-modal-panel relative max-w-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#5c4037] p-4">
          <div className="min-w-0">
            <p className="staff-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#e8a060]">
              Day detail
            </p>
            <h3 id="insights-day-title" className={`${staffSurface.title} mt-1 text-lg`}>
              {formatDayLabel(selectedDay.date)}
              <span className="ml-2 text-sm font-normal text-[#7d6c60]">{selectedDay.date}</span>
            </h3>
            <p className={`mt-1 text-sm ${staffSurface.prose}`}>
              {selectedDay.eventsHosted} event
              {selectedDay.eventsHosted === 1 ? '' : 's'} · {selectedDay.recordsPerDay} attendance
              row
              {selectedDay.recordsPerDay === 1 ? '' : 's'}
            </p>
          </div>
          <StaffButton
            size="sm"
            variant="ghost"
            onClick={() => setSelectedDate(null)}
            aria-label="Close day details"
          >
            <X className="h-4 w-4" />
          </StaffButton>
        </div>

        <div className="ui-modal-body space-y-3 p-4">
          {selectedDay.events.map((event) => {
            const participants = uniqueParticipantNames(event.attendees);
            const participantsOpen = expandedParticipantKeys.has(event.key);
            return (
              <article key={event.key} className="border border-[#5c4037] bg-[#0e0c0a] p-3 sm:p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#3a2a22] pb-2">
                  <h4 className={`${staffSurface.title} text-base`}>{event.event}</h4>
                  <p className="staff-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#7d6c60]">
                    {participants.length} participant
                    {participants.length === 1 ? '' : 's'}
                  </p>
                </div>
                <dl className="mt-3 space-y-3">
                  <div>
                    <dt className="staff-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#7d6c60]">
                      Host
                    </dt>
                    <dd className={`mt-1 text-sm ${staffSurface.prose}`}>
                      {event.host || <span className="text-[#7d6c60]">No host recorded</span>}
                    </dd>
                  </div>
                  <div>
                    <dt className="sr-only">Participants</dt>
                    <dd>
                      {participants.length === 0 ? (
                        <span className={`text-sm ${staffSurface.prose}`}>No participants</span>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="staff-mono flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#e8a060] hover:text-[#fff4e6]"
                            aria-expanded={participantsOpen}
                            onClick={() => toggleParticipants(event.key)}
                          >
                            {participantsOpen ? (
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                            )}
                            {participantsOpen ? 'Hide' : 'Show'} participants
                          </button>
                          {participantsOpen ? (
                            <ul className="mt-1.5 flex flex-wrap gap-1.5">
                              {participants.map((name) => (
                                <li
                                  key={name.toLowerCase()}
                                  className="border border-[#3a2a22] bg-[#12100e] px-2 py-0.5 text-sm text-[#f3e8df]"
                                >
                                  {name}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </>
                      )}
                    </dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
