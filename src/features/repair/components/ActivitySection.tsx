import { TicketTimeline } from './timeline/TicketTimeline';

/**
 * The ticket page's Activity card: the ticket timeline (spec 0036) in the folded card of spec 0024,
 * AC-15. Open to everyone who can open the ticket; the server hides what they may not see.
 */
export function ActivitySection({ ticketId }: { ticketId: string }) {
  return <TicketTimeline ticketId={ticketId} variant="card" />;
}
