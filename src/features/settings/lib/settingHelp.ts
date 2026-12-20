import type { Setting } from '../../../lib/api/settingsApi';
import { exampleFor } from './settingExamples';

// One line of help for the settings whose catalog description runs longer. The full description
// then opens with the example, so nothing the server says is lost.
export const SHORT_HELP: Record<string, string> = {
  'tickets.due_soon_hours': 'How long before the due time a ticket shows Due soon.',
  'tickets.repeat_repair_days': 'A problem on the same truck within this time of a closed repair is a comeback.',
  'tickets.odometer_jump_warn_km': 'A reading this far above the last one must be confirmed.',
  'tickets.protect_before_photos': 'Only a Chief Mechanic or Admin can then remove or move one.',
  'tickets.require_after_photo_to_send': 'A ticket needs an after photo before it is sent.',
  'tickets.hold_confirm_hours': 'How long a hold waits for the Chief before it is flagged.',
  'tickets.hold_max_days': 'How long a ticket can stay on hold before it is flagged.',
  'dashboard.signoff_wait_hours': 'How long a repair waits for sign off before it is flagged.',
  'uploads.max_file_mb': 'The biggest photo or document a ticket takes.',
  'integration.retryWindowHours': 'How long VRMS resends a message before marking it failed.',
  'integration.deliveryRetentionDays': 'How long sent messages stay on the Deliveries tab.',
  'fleet.reconcileMinutes': 'How often VRMS reads the full list from VMMMS.',
  'repairs.repeatCount': 'Closed tickets on one truck with the same issue category.',
  'repairs.repeatWindowDays': 'How far back closed tickets count toward a recurring issue.',
  'outsource.approvalThreshold': 'A job that costs at least this waits for approval.',
  'outsource.overAuthorizedPercent': 'A job this far over its authorized amount waits for approval.',
  'ai.manual_runs_per_day': 'How often one person can ask AI by hand in a day.',
  'ai.similar_floor': 'Anything less alike is left out of hints and search.',
  'analytics.min_repairs': 'Closed repairs needed before Analytics shows a rate.',
  'knowledge.review_months': 'How long until a published guide is due for review.',
  'knowledge.reason_repeat_count': 'How often the same reason comes up before a review.',
  'notifications.email_delay_minutes': 'An email goes out after this long, only if still unread.',
  'reports.subscription_hour': 'The hour subscribed reports go out, Philippine time.',
  'timelog.usual_time_flag_percent': 'Typed hours this far from the usual time are flagged.',
  'timelog.entered_gap_flag_percent': 'Typed hours this far from the logged time are flagged.',
  'dashboard.phone_app_url': 'Shown as a QR code to mechanics. Leave it empty to hide the card.',
};

/** The help line under a setting's name. */
export function helpFor(setting: Pick<Setting, 'key' | 'description'>): string {
  return SHORT_HELP[setting.key] ?? setting.description;
}

/** What the Example button opens: the full description when the help line is a shorter one, then the example. */
export function detailsFor(setting: Pick<Setting, 'key' | 'description'>): string[] {
  const lines = SHORT_HELP[setting.key] ? [setting.description] : [];
  const example = exampleFor(setting.key);
  return [...lines, ...(example ? [example] : [])].filter(Boolean);
}
