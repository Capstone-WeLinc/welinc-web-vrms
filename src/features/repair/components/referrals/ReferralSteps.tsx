import { Check, Inbox, X } from 'lucide-react';

const STEPS = [
  { icon: Inbox, title: 'VMMMS sends a truck', text: 'An inspection or a fuel check finds a problem and refers the truck here.' },
  { icon: Check, title: 'You accept', text: 'A repair ticket opens with the truck and the findings filled in.' },
  { icon: X, title: 'Or you decline', text: 'Give a reason. VMMMS gets it back with the referral.' },
];

/** List board r1, Referrals A: what the page is for, shown while at most one referral waits. */
export function ReferralSteps() {
  return (
    <ul aria-label="How referrals work" className="grid gap-3 md:grid-cols-3">
      {STEPS.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex gap-2.5 rounded-xl border border-dashed border-border px-3.5 py-3">
          <span className="flex size-7.5 shrink-0 items-center justify-center rounded-lg bg-info-bg text-primary">
            <Icon aria-hidden="true" className="size-4" />
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="text-body font-semibold text-foreground">{title}</span>
            <span className="text-small text-muted-foreground">{text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
