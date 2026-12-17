import { lazy, Suspense, useId, useRef, useState, type ReactNode } from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { BadgePill } from '../../../../components/shared/BadgePill';
import type { Attachment } from '../../../../lib/api/attachmentsApi';
import type { ReferralFinding, ReferralInspectionData, ReferralPhoto } from '../../../../lib/api/referralsApi';
import { findingPhotos, fuelLines, inspectionFacts, isShown, partsLine, photoLines, readingChip, viewerPhoto } from '../../lib/inspection';

const PhotoViewer = lazy(() => import('../PhotoViewer').then((m) => ({ default: m.PhotoViewer })));

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-label text-muted-strong">{label}</dt>
      <dd className="text-body break-words text-foreground">{children}</dd>
    </div>
  );
}

/**
 * Spec 0052, AC-15 and AC-16: what a VMMS inspection says: its facts, each finding with its reading,
 * notes and photos, and the remarks. The same on the referral and on its ticket (AC-26). Only what
 * came is shown, so a referral with nothing new looks as it did before.
 */
export function ReferralInspection({
  referral,
  onRetryPhotos,
  onLinkError,
}: {
  referral: ReferralInspectionData;
  /** AC-12: left out where the caller can't answer referrals. */
  onRetryPhotos?: () => Promise<void>;
  /** A photo link ran out: fetch fresh ones. */
  onLinkError: () => Promise<unknown>;
}) {
  const id = useId();
  const [openPhoto, setOpenPhoto] = useState<string | null>(null);
  const facts = inspectionFacts(referral.details);
  const fuel = fuelLines(referral.details);
  const remarks = referral.details?.mechanicRemarks;
  // The viewer walks every photo, in the order the findings show them
  const shown = referral.findings.flatMap((_, index) => findingPhotos(referral, index)).filter(isShown);

  return (
    <div className="flex flex-col gap-5">
      {facts.length > 0 && (
        <dl aria-label="Inspection" className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-divider pt-4">
          {facts.map((fact) => (
            <Fact key={fact.label} label={fact.label}>
              <span className="tabular-nums">{fact.value}</span>
            </Fact>
          ))}
        </dl>
      )}

      {fuel.length > 0 && (
        <section aria-labelledby={`${id}-fuel`} className="flex flex-col gap-1">
          <h3 id={`${id}-fuel`} className="text-group text-foreground">
            Fuel
          </h3>
          {fuel.map((line) => (
            <p key={line} className="text-body text-foreground tabular-nums">
              {line}
            </p>
          ))}
        </section>
      )}

      <section aria-labelledby={`${id}-findings`} className="flex flex-col gap-2">
        <h3 id={`${id}-findings`} className="text-group text-foreground">
          Findings <span className="tabular-nums text-muted-foreground">{referral.findings.length}</span>
        </h3>
        <PhotoLines referral={referral} onRetry={onRetryPhotos} />
        <ul className="flex flex-col divide-y divide-divider">
          {referral.findings.map((finding, index) => (
            <li key={`${finding.checklistItemId}-${index}`} className="flex flex-col gap-1 py-2.5 first:pt-0">
              <Finding finding={finding} />
              <FindingPhotos photos={findingPhotos(referral, index)} label={finding.label} onOpen={setOpenPhoto} onLinkError={onLinkError} />
            </li>
          ))}
        </ul>
      </section>

      {referral.chiefMechanicRemarks && (
        <Remarks id={`${id}-chief`} title="Chief Mechanic’s remarks">
          {referral.chiefMechanicRemarks}
        </Remarks>
      )}
      {remarks && (
        <Remarks id={`${id}-mechanic`} title="Mechanic’s remarks">
          {remarks}
        </Remarks>
      )}

      {openPhoto && (
        <ViewerOverDialog
          photos={shown.map((photo) => viewerPhoto(referral, photo))}
          start={shown.findIndex((photo) => photo.id === openPhoto)}
          onLinkError={onLinkError}
          onClosed={() => setOpenPhoto(null)}
        />
      )}
    </div>
  );
}

function Remarks({ id, title, children }: { id: string; title: string; children: string }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <h3 id={id} className="text-group text-foreground">
        {title}
      </h3>
      <p className="text-body whitespace-pre-line text-foreground">{children}</p>
    </section>
  );
}

function Finding({ finding }: { finding: ReferralFinding }) {
  const { measurement } = finding;
  const parts = partsLine(finding);
  return (
    <>
      <span className="text-body font-medium text-foreground">{finding.label}</span>
      {measurement && (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-muted-foreground">
          {measurement.label}
          <BadgePill className={cn('tabular-nums', measurement.outOfRange ? 'bg-error-bg text-error' : 'bg-pill-neutral-bg text-muted-strong')}>
            {readingChip(measurement)}
          </BadgePill>
        </span>
      )}
      {finding.expectedResult && <Line label="Expected">{finding.expectedResult}</Line>}
      {finding.note && <span className="text-small text-muted-foreground">{finding.note}</span>}
      {finding.mechanicNote && <Line label="Mechanic’s note">{finding.mechanicNote}</Line>}
      {parts && <Line label="Parts used">{parts}</Line>}
    </>
  );
}

function Line({ label, children }: { label: string; children: string }) {
  return (
    <span className="text-small whitespace-pre-line text-muted-foreground">
      <span className="font-medium text-muted-strong">{label}:</span> {children}
    </span>
  );
}

/** AC-16: copies still running, copies that failed (with Retry), and photos over the limit. */
function PhotoLines({ referral, onRetry }: { referral: ReferralInspectionData; onRetry?: () => Promise<void> }) {
  const [retrying, setRetrying] = useState(false);
  const lines = photoLines(referral);
  if (!lines.copying && !lines.missing && !lines.cut) return null;
  const retry = async () => {
    setRetrying(true);
    await onRetry?.().finally(() => setRetrying(false));
  };
  return (
    <div className="flex flex-col gap-1 text-small text-muted-foreground tabular-nums">
      <p role="status">{lines.copying}</p>
      {lines.missing && (
        <p className="flex flex-wrap items-center gap-x-2">
          {lines.missing}
          {onRetry && (
            <Button type="button" variant="ghost" size="sm" className="max-md:h-11" loading={retrying} onClick={() => void retry()}>
              <RotateCw aria-hidden="true" />
              Retry
            </Button>
          )}
        </p>
      )}
      {lines.cut && <p>{lines.cut}</p>}
    </div>
  );
}

function FindingPhotos({
  photos,
  label,
  onOpen,
  onLinkError,
}: {
  photos: ReferralPhoto[];
  label: string;
  onOpen: (id: string) => void;
  onLinkError: () => Promise<unknown>;
}) {
  // Fresh links are asked for once, so a photo that stays broken doesn't refetch forever
  const asked = useRef(false);
  if (photos.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2 pt-1">
      {photos.map((photo, index) => (
        <li key={photo.id} className="size-18 shrink-0">
          {isShown(photo) ? (
            <button
              type="button"
              aria-label={`Open photo ${index + 1} of ${photos.length}, ${label}`}
              onClick={() => onOpen(photo.id)}
              className="block size-full overflow-hidden rounded-lg border border-border bg-muted outline-none transition-colors duration-150 hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <img
                key={photo.thumbnailUrl ?? photo.url}
                src={photo.thumbnailUrl ?? photo.url}
                alt=""
                onError={() => {
                  if (asked.current) return;
                  asked.current = true;
                  void onLinkError().catch(() => undefined);
                }}
                className="size-full object-cover"
              />
            </button>
          ) : (
            <span className="flex size-full items-center justify-center rounded-lg border border-border bg-muted p-1 text-center text-caption leading-tight text-muted-foreground">
              Removed on the ticket
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * The photo viewer over an open dialog. The dialog keeps focus inside itself and blocks clicks
 * outside it, so the viewer sits in a full screen dialog of its own, which takes both over.
 */
function ViewerOverDialog({
  photos,
  start,
  onLinkError,
  onClosed,
}: {
  photos: Attachment[];
  start: number;
  onLinkError: () => Promise<unknown>;
  onClosed: () => void;
}) {
  const [index, setIndex] = useState(start);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [opener] = useState(() => document.activeElement);
  return (
    // Escape lands here, not in the viewer. Closing the viewer by its index never reports back, which
    // would leave this empty layer over the page, so the whole layer closes at once
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClosed()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          ref={setRoot}
          aria-describedby={undefined}
          className="fixed inset-0 z-70 outline-none"
          onCloseAutoFocus={(event) => {
            // No trigger to go back to by itself: back to the photo that opened it
            event.preventDefault();
            if (opener instanceof HTMLElement) opener.focus();
          }}
        >
          <DialogPrimitive.Title className="sr-only">Inspection photos</DialogPrimitive.Title>
          {root && (
            <Suspense fallback={null}>
              <PhotoViewer
                photos={photos}
                index={index}
                issueNames={new Map()}
                onIndexChange={setIndex}
                onLinkError={() => onLinkError().catch(() => undefined)}
                onClosed={onClosed}
                portalRoot={root}
              />
            </Suspense>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
