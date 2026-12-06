/**
 * The Events console: the shared staff console frame with the Events header. Wraps every /staff/events/*
 * route; each section adds its own key, and the shell needs staff rank (staff.root).
 */
import { ConsoleIndexRedirect, StaffConsoleFrame } from '@/components/staff/console/StaffConsole';
import { EventsConsoleHeader } from './EventsConsoleHeader';
import { useEventsConsoleData } from './eventsConsoleData';

export function EventsConsoleLayout() {
  const value = useEventsConsoleData();
  return (
    <StaffConsoleFrame
      sectionKey="events-team"
      label="Events sections"
      header={<EventsConsoleHeader value={value} />}
    />
  );
}

/** `/staff/events` opens the first Events section this viewer can open. */
export function EventsIndexRedirect() {
  return <ConsoleIndexRedirect sectionKey="events-team" />;
}
