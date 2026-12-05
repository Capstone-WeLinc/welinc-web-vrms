import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import type { KnowledgeEntrySummary } from '../../../lib/api/knowledgeApi';
import { formatHours } from '../../../lib/utils/format';
import { firstSentence } from '../lib/libraryFilters';

const HOVER_OPEN_MS = 300;
const HOVER_CLOSE_MS = 150;
const LONG_PRESS_MS = 500;

interface EntryRowProps {
  entry: KnowledgeEntrySummary;
  isEditor: boolean;
  /** Where the guide's back link returns: this library view. */
  from: string;
}

/**
 * One guide in the list, with its quick look (spec 0044, AC-7 and AC-7a): a popover from 1024px
 * (hover, the info button, or Space on the row), a bottom sheet from a long press below that.
 */
export function EntryRow({ entry, isEditor, from }: EntryRowProps) {
  const wide = useMediaQuery('(min-width: 1024px)');
  const [open, setOpen] = useState(false);
  // A hover opens it without stealing focus.
  const [byHover, setByHover] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const longPressed = useRef(false);
  const link = useRef<HTMLAnchorElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const later = (ms: number, run: () => void) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(run, ms);
  };
  const show = (hover: boolean) => {
    window.clearTimeout(timer.current);
    setByHover(hover);
    setOpen(true);
  };

  const hover = {
    onPointerEnter: (e: PointerEvent) => {
      if (!wide || e.pointerType !== 'mouse') return;
      if (open) window.clearTimeout(timer.current);
      else later(HOVER_OPEN_MS, () => show(true));
    },
    onPointerLeave: (e: PointerEvent) => {
      if (!wide || e.pointerType !== 'mouse') return;
      if (byHover) later(HOVER_CLOSE_MS, () => setOpen(false));
      else window.clearTimeout(timer.current);
    },
  };

  const press = {
    onPointerDown: (e: PointerEvent) => {
      longPressed.current = false;
      if (!wide && e.pointerType !== 'mouse') {
        later(LONG_PRESS_MS, () => {
          longPressed.current = true;
          show(false);
        });
      }
    },
    onPointerUp: () => {
      if (!wide) window.clearTimeout(timer.current);
    },
    onPointerCancel: () => window.clearTimeout(timer.current),
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== ' ') return;
    e.preventDefault();
    show(false);
  };

  const look = <QuickLook entry={entry} from={from} />;

  return (
    <Popover open={wide && open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <li className="flex items-center gap-1 border-b border-divider pr-2 hover:bg-accent" {...hover}>
          <Link
            ref={link}
            to={`/knowledge-base/${entry.id}`}
            state={{ from }}
            className="flex min-h-14 min-w-0 flex-1 flex-col justify-center gap-0.5 px-4 py-2.5 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            onKeyDown={onKeyDown}
            onClick={(e) => {
              if (longPressed.current) e.preventDefault();
              window.clearTimeout(timer.current);
            }}
            onContextMenu={(e) => {
              if (!wide) e.preventDefault();
            }}
            {...press}
          >
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-body font-semibold text-foreground">{entry.name}</span>
              {isEditor && entry.status !== 'ACTIVE' && <StatusBadge status={entry.status} />}
            </span>
            <span className="text-caption text-muted-foreground">{entry.category.name}</span>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden shrink-0 lg:inline-flex"
            aria-label={`Quick look at ${entry.name}`}
            aria-expanded={open}
            onClick={() => (open ? setOpen(false) : show(false))}
          >
            <Info aria-hidden="true" />
          </Button>
        </li>
      </PopoverAnchor>
      {wide ? (
        <PopoverContent
          align="end"
          className="w-80"
          aria-label={`Quick look at ${entry.name}`}
          onOpenAutoFocus={(e) => {
            if (byHover) e.preventDefault();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (!byHover) link.current?.focus();
          }}
          {...hover}
        >
          {look}
        </PopoverContent>
      ) : (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom">
            <SheetHeader className="pr-14">
              <SheetTitle>{entry.name}</SheetTitle>
              <SheetDescription>{entry.category.name}</SheetDescription>
            </SheetHeader>
            <div className="px-4 pb-6">{look}</div>
          </SheetContent>
        </Sheet>
      )}
    </Popover>
  );
}

function QuickLook({ entry, from }: { entry: KnowledgeEntrySummary; from: string }) {
  const hours = entry.typicalHours ?? entry.estimatedHours;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-body text-foreground">{firstSentence(entry.symptoms)}</p>
      {hours != null && (
        <p className="text-caption text-muted-foreground">
          {entry.typicalHours != null ? 'Usually' : 'Estimated'} <span className="font-mono">{formatHours(hours)}</span>
        </p>
      )}
      <Button asChild variant="outline">
        <Link to={`/knowledge-base/${entry.id}`} state={{ from }}>
          Open guide
        </Link>
      </Button>
    </div>
  );
}
