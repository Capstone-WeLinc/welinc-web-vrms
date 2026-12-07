import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { DocumentsCard } from './DocumentsCard';
import { DOCUMENT_KINDS } from '../lib/documentKinds';
import { TicketTimeline } from './timeline/TicketTimeline';
import { useTicketFiles } from '../hooks/ticketFiles';

/**
 * Boards R5 and R6: Activity and Documents are links in the title bar that open a drawer, not cards in the page.
 * Documents shows only to people who see costs (spec 0017, AC-27); the page decides. Inside the files provider.
 */
export function TicketLinks({ ticketId, repairNumber, showDocuments }: { ticketId: string; repairNumber: string; showDocuments: boolean }) {
  const [open, setOpen] = useState<'activity' | 'documents' | null>(null);
  const { attachments } = useTicketFiles();
  const documents = attachments.list?.items.filter((a) => DOCUMENT_KINDS.has(a.kind)).length ?? 0;
  return (
    <>
      <Button variant="link" className="h-auto px-0 font-semibold" onClick={() => setOpen('activity')}>
        Activity
      </Button>
      {showDocuments && (
        <Button variant="link" className="h-auto px-0 font-semibold" onClick={() => setOpen('documents')}>
          Documents{documents > 0 ? ` (${documents})` : ''}
        </Button>
      )}
      <Sheet open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto p-4 sm:max-w-xl md:p-6">
          <SheetHeader className="p-0">
            <SheetTitle>{open === 'documents' ? 'Documents' : 'Activity'}</SheetTitle>
            <SheetDescription>{repairNumber}</SheetDescription>
          </SheetHeader>
          {open === 'activity' && <TicketTimeline ticketId={ticketId} variant="panel" />}
          {open === 'documents' && showDocuments && <DocumentsCard />}
        </SheetContent>
      </Sheet>
    </>
  );
}
