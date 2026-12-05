import { useId } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Info, RotateCcw, TriangleAlert } from 'lucide-react';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { Switch } from '../../ui/switch';
import { useCan } from '../../../lib/permissions/usePermissions';
import { bellDisabled, bellNote, groupPreferences, showPushColumn } from '../../../lib/notifications/preferences';
import type { NotificationPreference } from '../../../lib/api/notificationsApi';
import { useNotificationSettings } from './useNotificationSettings';
import { DesktopPopupsRow } from './DesktopPopupsRow';

function PreferenceRow({
  pref,
  emailAvailable,
  showPush,
  onBell,
  onEmail,
  onPush,
}: {
  pref: NotificationPreference;
  emailAvailable: boolean;
  showPush: boolean;
  onBell: (on: boolean) => void;
  onEmail: (on: boolean) => void;
  onPush: (on: boolean) => void;
}) {
  const noteId = useId();
  const note = bellNote(pref);
  return (
    <li className="flex items-start gap-3 border-b border-divider px-4 py-3 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="text-body text-foreground">{pref.label}</p>
        {note && (
          <p id={noteId} className="mt-0.5 text-caption text-muted-foreground">
            {note}
          </p>
        )}
      </div>
      <div className="flex w-12 justify-center pt-0.5">
        <Switch
          checked={pref.bell}
          disabled={bellDisabled(pref)}
          onCheckedChange={onBell}
          aria-label={`Bell: ${pref.label}`}
          aria-describedby={note ? noteId : undefined}
        />
      </div>
      <div className="flex w-12 justify-center pt-0.5">
        <Switch
          checked={emailAvailable && pref.email}
          disabled={!emailAvailable}
          onCheckedChange={onEmail}
          aria-label={`Email: ${pref.label}`}
        />
      </div>
      {showPush && (
        <div className="flex w-12 justify-center pt-0.5">
          <Switch checked={pref.push.value} onCheckedChange={onPush} aria-label={`Push: ${pref.label}`} />
        </div>
      )}
    </li>
  );
}

/**
 * Spec 0031, AC-18, AC-19 and AC-26: the bell's gear view. Every type the person can receive (the
 * server filters by their roles) with a Bell and an Email switch, each saved the moment it moves; your own assignments and send backs stay in the bell.
 * Spec 0035, AC-23a: a Push column for the phone app once the person has a phone that takes pushes.
 * AC-17: below them, this browser's desktop pop up switch.
 */
export function NotificationSettings({ onBack, onNavigate }: { onBack: () => void; onNavigate: (path: string | null) => void }) {
  const { view, status, retry, setBell, setEmail, setPush, reset } = useNotificationSettings();
  const canManage = useCan('settings.manage');

  return (
    <section aria-label="Notification settings" className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 border-b border-divider px-2 py-3 pr-12 sm:pr-4">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back to notifications">
          <ArrowLeft aria-hidden="true" />
        </Button>
        <h2 className="flex-1 text-subheading text-foreground">Notification settings</h2>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {status === 'loading' && !view ? (
          <div aria-busy="true" aria-label="Loading notification settings" className="flex flex-col gap-3 p-4">
            {[0, 1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-10 w-full" />
            ))}
          </div>
        ) : status === 'error' || !view ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-10 text-center text-small text-foreground">
            <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-error-bg text-error">
              <TriangleAlert className="size-4" />
            </span>
            <span>Couldn't load your notification settings.</span>
            <Button variant="outline" size="sm" onClick={retry}>
              Retry
            </Button>
          </div>
        ) : (
          <>
            {!view.emailAvailable && (
              <p className="m-4 mb-0 flex items-start gap-2 rounded-lg border border-border bg-muted/50 p-3 text-small text-muted-foreground">
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                Email isn't set up on this server, so notifications reach your bell only.
              </p>
            )}
            {view.types.length === 0 && (
              <p className="px-6 py-10 text-center text-small text-muted-foreground">Nothing in VRMS notifies you yet.</p>
            )}
            {groupPreferences(view.types).map(({ group, types }) => (
              <div key={group} role="group" aria-label={group}>
                <div className="flex items-end gap-3 px-4 pt-4 pb-1">
                  <h3 className="flex-1 text-caption font-semibold text-muted-foreground">{group}</h3>
                  <span aria-hidden="true" className="w-12 text-center text-caption text-muted-foreground">
                    Bell
                  </span>
                  <span aria-hidden="true" className="w-12 text-center text-caption text-muted-foreground">
                    Email
                  </span>
                  {showPushColumn(view) && (
                    <span aria-hidden="true" className="w-12 text-center text-caption text-muted-foreground">
                      Push
                    </span>
                  )}
                </div>
                <ul className="flex flex-col">
                  {types.map((pref) => (
                    <PreferenceRow
                      key={pref.type}
                      pref={pref}
                      emailAvailable={view.emailAvailable}
                      showPush={showPushColumn(view)}
                      onBell={(on) => setBell(pref.type, on)}
                      onEmail={(on) => setEmail(pref.type, on)}
                      onPush={(on) => setPush(pref.type, on)}
                    />
                  ))}
                </ul>
                {/* Spec 0041, AC-40: which reports come to you is managed on the Reports page */}
                {group === 'Reports' && (
                  <Button variant="link" size="sm" asChild className="mx-1">
                    <Link to="/reports#subscriptions" onClick={() => onNavigate(null)}>
                      Manage your report subscriptions
                    </Link>
                  </Button>
                )}
              </div>
            ))}
            {view.types.length > 0 && <DesktopPopupsRow />}
            <footer className="flex flex-wrap items-center gap-2 border-t border-divider px-4 py-3">
              <Button variant="ghost" size="sm" disabled={!view.types.some((t) => t.customized)} onClick={reset}>
                <RotateCcw aria-hidden="true" />
                Reset to defaults
              </Button>
              {canManage && (
                <Button variant="link" size="sm" asChild className="ml-auto">
                  <Link to="/settings/notifications" onClick={() => onNavigate(null)}>
                    Defaults for everyone
                  </Link>
                </Button>
              )}
            </footer>
          </>
        )}
      </div>
    </section>
  );
}
