import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import type { Attachment } from '../../../../lib/api/attachmentsApi';
import type { TimelineFile } from '../../../../lib/api/timelineApi';
import { loadFileLinks } from './fileLinks';
import { isPhotoKind } from './timeline';

/**
 * Spec 0036, AC-3: the file an expanded attachment entry names: a thumbnail for a photo, the name
 * for a document, both opening the file. Until the links arrive, or if they don't, the name shows.
 */
export function TimelineFileView({ ticketId, file }: { ticketId: string; file: TimelineFile }) {
  const [link, setLink] = useState<{ id: string; attachment: Attachment | null } | null>(null);

  useEffect(() => {
    if (file.removed) return;
    let cancelled = false;
    loadFileLinks(ticketId)
      .then((links) => {
        if (!cancelled) setLink({ id: file.id, attachment: links.get(file.id) ?? null });
      })
      .catch(() => {
        if (!cancelled) setLink({ id: file.id, attachment: null });
      });
    return () => {
      cancelled = true;
    };
  }, [ticketId, file.id, file.removed]);

  if (file.removed) return <p className="text-body text-muted-foreground italic">This file was removed</p>;

  const attachment = link?.id === file.id ? link.attachment : null;
  if (!attachment)
    return (
      <p className="inline-flex items-center gap-1.5 text-body break-all text-muted-foreground">
        <FileText aria-hidden="true" className="size-4 shrink-0" />
        {file.fileName}
      </p>
    );

  if (isPhotoKind(file.kind))
    return (
      <a
        href={attachment.url}
        target="_blank"
        rel="noreferrer"
        className="self-start rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <img
          src={attachment.thumbnailUrl ?? attachment.url}
          alt={file.fileName}
          loading="lazy"
          className="size-20 rounded-md border border-border object-cover"
        />
      </a>
    );

  return (
    <a
      href={attachment.url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1.5 self-start rounded-md text-body break-all text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      <FileText aria-hidden="true" className="size-4 shrink-0" />
      {file.fileName}
    </a>
  );
}
