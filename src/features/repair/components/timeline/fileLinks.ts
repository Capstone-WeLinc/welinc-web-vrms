import { getAttachments, type Attachment } from '../../../../lib/api/attachmentsApi';

// Spec 0036, AC-3: an expanded file entry takes its thumbnail and open link from the ticket's
// signed links. One request per ticket, reused for 8 minutes (links last 10 to 20, spec 0017 AC-26).

const FRESH_MS = 8 * 60 * 1000;
const cache = new Map<string, { at: number; links: Promise<Map<string, Attachment>> }>();

export function loadFileLinks(ticketId: string): Promise<Map<string, Attachment>> {
  const hit = cache.get(ticketId);
  if (hit && Date.now() - hit.at < FRESH_MS) return hit.links;
  const links = getAttachments(ticketId).then((list) => new Map(list.items.map((a) => [a.id, a])));
  // A failure is not kept, so the next expand asks again
  links.catch(() => cache.delete(ticketId));
  cache.set(ticketId, { at: Date.now(), links });
  return links;
}
