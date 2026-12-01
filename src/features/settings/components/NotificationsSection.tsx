import { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { getNotificationPreferences } from '../../../lib/api/notificationsApi';
import { ThresholdsSection } from './ThresholdsSection';

/**
 * VRMS spec 0031, AC-20 and AC-26: the Notifications section, one "Email by default" switch per
 * type plus the email delay and the bell's retention. Defaults reach everyone who hasn't chosen
 * in their own bell. Without a notification sender the defaults still save, and a note says so.
 * Spec 0035, AC-20 and AC-23a: the "Push by default" switches come from the same catalog; without
 * phone push on the server they still save, with their own note.
 */
export function NotificationsSection() {
  const [available, setAvailable] = useState<{ email: boolean; push: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getNotificationPreferences()
      .then((view) => {
        if (!cancelled) setAvailable({ email: view.emailAvailable, push: view.pushAvailable });
      })
      // Only for the note: the section works without it
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-4">
      {available?.email === false && (
        <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 p-3 text-body text-muted-foreground">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Email isn't set up on this server, so no notification email goes out. These defaults apply once it is.
        </p>
      )}
      {available?.push === false && (
        <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 p-3 text-body text-muted-foreground">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Phone push isn't set up on this server, so no push reaches the WeLinc app. The Push defaults apply once it is.
        </p>
      )}
      <ThresholdsSection scope="notifications" />
    </div>
  );
}
