import { useState } from 'react';
import { CircleHelp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { usePermissions } from '../../lib/permissions/usePermissions';
import { useHelp } from './helpContext';
import { tipFor, type TipId } from './helpContent';
import { tipOpensNow } from './helpRules';
import { useWhenPageAllows } from './usePageState';

/**
 * Spec 0054, AC-8 to AC-10: the About this page button after a page title. Its popover opens by
 * itself on the first visit once the page has loaded, without taking focus; any close records the
 * tip as seen. Outside the shell (or when the help routes failed) it only opens on press.
 */
export function AboutPage({ id }: { id: TipId }) {
  const help = useHelp();
  const { ability } = usePermissions();
  const tip = tipFor(id, help?.can ?? ((key) => ability.can(key, 'Permission')));
  const [open, setOpen] = useState(false);
  const [auto, setAuto] = useState(false);

  const seen = !help || help.progress.tipsSeen.includes(id);
  const waiting = !!help && help.status === 'ready' && !seen && !open;
  useWhenPageAllows(
    waiting && !!help?.welcomeDecided && !help.welcomeOpen && !help.welcomeOpenedThisView,
    help?.viewKey ?? '',
    (page) =>
      !!help &&
      tipOpensNow({
        seen,
        welcomeOpen: help.welcomeOpen,
        welcomeDecided: help.welcomeDecided,
        welcomeOpenedThisView: help.welcomeOpenedThisView,
        page,
      }),
    () => {
      setAuto(true);
      setOpen(true);
    },
  );

  const change = (next: boolean) => {
    setOpen(next);
    if (next) {
      setAuto(false);
    } else {
      help?.markTip(id);
    }
  };

  return (
    <>
      {/* AC-9: always mounted, so a screen reader hears the tip that opened by itself */}
      <span className="sr-only" aria-live="polite">
        {open && auto ? `${tip.title}. ${tip.text}` : ''}
      </span>
      <Popover open={open} onOpenChange={change}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label="About this page" aria-expanded={open}>
            <CircleHelp className="size-4 text-muted-foreground" aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          collisionPadding={16}
          className="w-80 max-w-(--radix-popover-content-available-width)"
          // AC-9: opened by itself, it leaves focus where it was, on open and on close
          onOpenAutoFocus={(event) => {
            if (auto) event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            if (auto) event.preventDefault();
          }}
        >
          <p className="text-body font-semibold text-foreground">{tip.title}</p>
          <p className="mt-1 text-small text-foreground">{tip.text}</p>
          <div className="mt-2 flex justify-end">
            <Button variant="link" size="sm" className="h-auto px-0 py-1" onClick={() => change(false)}>
              Got it
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
