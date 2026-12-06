/**
 * /staff/events/mention-maker: builds Discord region mentions with each region's local time.
 * Events team, staff rank and up (staff.events.mention-maker).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StaffButton } from '@/components/staff/StaffButton';
import { StaffSheet } from '@/components/staff/StaffSheet';
import { staffSurface } from '@/components/staff/staffTheme';
import { auditBeacon } from '@/lib/auditBeacon';
import { Check, Clock, Copy } from 'lucide-react';

/** A region row: its Discord mention plus the current local hour and active state. */
interface TimezoneInfo {
  name: string;
  flag: string;
  mention: string;
  timezone: string;
  hour: number;
  isActive: boolean;
}

/** Static region definitions; `hour`/`isActive` are computed live from the current time. */
const TIMEZONES: Omit<TimezoneInfo, 'hour' | 'isActive'>[] = [
  { name: 'US', flag: 'US', mention: '@US', timezone: 'America/New_York' },
  { name: 'EU', flag: 'EU', mention: '@EU', timezone: 'UTC' },
  { name: 'AU', flag: 'AU', mention: '@AU', timezone: 'Australia/Sydney' },
];

/**
 * Checks if region should receive mentions.
 *
 * @param hour - Local hour in 24-hour format.
 * @returns True when region is in the active daytime range.
 */
function isInActiveRange(hour: number): boolean {
  return hour >= 8 && hour <= 22;
}

/**
 * Reads hour for a timezone using browser Intl APIs.
 *
 * @param timezone - IANA timezone identifier.
 * @returns Hour in 24-hour format.
 */
function getHourInTimezone(timezone: string): number {
  const timeStr = new Date().toLocaleString('en-US', {
    timeZone: timezone,
    hour: 'numeric',
    hour12: false,
  });
  return Number(timeStr);
}

/**
 * Formats hour integer for compact preview.
 *
 * @param hour - 24-hour value.
 * @returns 12-hour display value.
 */
function formatHour(hour: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${hour12}${period}`;
}

/**
 * Staff-native mention maker page.
 *
 * @returns Mention builder with timezone-aware region toggles.
 */
export function StaffMentionMakerPage() {
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [timezones, setTimezones] = useState<TimezoneInfo[]>([]);

  const refreshTimezones = useCallback(() => {
    setTimezones(
      TIMEZONES.map((timezone) => {
        const hour = getHourInTimezone(timezone.timezone);
        return {
          ...timezone,
          hour,
          isActive: isInActiveRange(hour),
        };
      }),
    );
  }, []);

  useEffect(() => {
    refreshTimezones();
    const interval = setInterval(refreshTimezones, 60000);
    return () => clearInterval(interval);
  }, [refreshTimezones]);

  useEffect(() => {
    auditBeacon('mention_maker_open');
  }, []);

  const activeMentions = useMemo(() => {
    return timezones
      .filter((timezone) => timezone.isActive)
      .map((timezone) => timezone.mention)
      .join(' ');
  }, [timezones]);

  const finalMessage = useMemo(() => {
    if (!message.trim()) return '';
    return `${activeMentions}${activeMentions ? ' ' : ''}${message.trim()}`;
  }, [activeMentions, message]);

  /**
   * Copies final mention text to clipboard.
   */
  async function handleCopy(): Promise<void> {
    if (!finalMessage) return;
    await navigator.clipboard.writeText(finalMessage);
    setCopied(true);
    auditBeacon('mention_maker_copy', {
      regions: timezones.filter((tz) => tz.isActive).map((tz) => tz.name),
      length: finalMessage.length,
    });
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className={staffSurface.page}>
      <div className="grid gap-4 xl:grid-cols-3">
        <StaffSheet
          title="Active Regions"
          description="Regions are active between 8 AM and 10 PM local time."
        >
          <div className="space-y-2">
            {timezones.map((timezone) => (
              <div
                key={timezone.timezone}
                className={`border p-3 ${
                  timezone.isActive
                    ? 'border-[#e8a060]/40 bg-[#e8a060]/10'
                    : 'border-[#3a2a22] bg-[#0e0c0a] opacity-80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-[#f3e8df]">
                      {timezone.flag} {timezone.name}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-[#7d6c60]">
                      <Clock className="h-3 w-3" />
                      {formatHour(timezone.hour)} local
                    </p>
                  </div>
                  <span
                    className={`staff-stamp ${
                      timezone.isActive
                        ? 'border-[#e8a060] text-[#e8a060]'
                        : 'border-[#5c4037] text-[#7d6c60]'
                    }`}
                  >
                    {timezone.isActive ? timezone.mention : 'Offline'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </StaffSheet>

        <StaffSheet
          className="xl:col-span-2"
          title="Message Builder"
          description="Mentions are prefixed automatically based on active regions."
        >
          <div className="space-y-3">
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={4}
              className={`${staffSurface.input} min-h-[120px]`}
              placeholder="Type your message..."
            />
            <div className="border border-[#3a2a22] bg-[#0e0c0a] p-3">
              <p className="mb-1 staff-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#7d6c60]">
                Preview
              </p>
              <p className="text-sm text-[#f3e8df]">
                {finalMessage || (
                  <span className="text-[#7d6c60]">
                    {activeMentions ? `${activeMentions} ` : ''}Type your message above...
                  </span>
                )}
              </p>
            </div>
            <StaffButton
              variant="primary"
              onClick={() => void handleCopy()}
              disabled={!finalMessage}
              className="w-full"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied!' : 'Copy to Clipboard'}
            </StaffButton>
          </div>
        </StaffSheet>
      </div>
    </div>
  );
}
