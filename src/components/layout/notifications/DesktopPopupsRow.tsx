import { useId } from 'react';
import { Switch } from '../../ui/switch';
import { useDesktopPopups } from './useDesktopPopups';

const NOTE: Record<ReturnType<typeof useDesktopPopups>['state'], string> = {
  unsupported: "This browser can't show desktop pop ups.",
  denied:
    "Your browser blocks notifications from VRMS. Allow them in the browser's site settings (the icon left of the address bar), then come back and turn this on.",
  off: 'New items pop up on your desktop while no VRMS tab is in view. Only on this browser.',
  on: 'New items pop up on your desktop while no VRMS tab is in view. Only on this browser.',
};

/**
 * Spec 0031, AC-17: the opt in switch behind the bell's gear, kept per browser. Turning it on asks
 * the browser's permission; a blocked permission explains how to allow it.
 */
export function DesktopPopupsRow() {
  const { state, asking, toggle } = useDesktopPopups();
  const noteId = useId();
  return (
    <div role="group" aria-label="This browser">
      <h3 className="px-4 pt-4 pb-1 text-caption font-semibold tracking-wide text-muted-foreground uppercase">
        This browser
      </h3>
      <div className="flex items-start gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-body text-foreground">Desktop pop ups</p>
          <p
            id={noteId}
            className={state === 'denied' ? 'mt-0.5 text-caption text-warning' : 'mt-0.5 text-caption text-muted-foreground'}
          >
            {NOTE[state]}
          </p>
        </div>
        <div className="flex w-12 justify-center pt-0.5">
          <Switch
            checked={state === 'on'}
            disabled={asking || state === 'unsupported' || state === 'denied'}
            onCheckedChange={toggle}
            aria-label="Desktop pop ups"
            aria-describedby={noteId}
          />
        </div>
      </div>
    </div>
  );
}
