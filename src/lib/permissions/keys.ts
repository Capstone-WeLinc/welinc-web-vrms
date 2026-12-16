import { createMongoAbility, type MongoAbility } from '@casl/ability';

/**
 * The permission keys of specs 0011 and 0012, mirroring the backend's `src/auth/permissions/catalog.ts`.
 * The server decides who holds which; the browser only reads the keys `/vrms/permissions/me`
 * sends and the per ticket `can` flags.
 */
export type PermissionKey =
  | 'ticket.view'
  | 'ticket.view_all'
  | 'ticket.create'
  | 'ticket.work'
  | 'ticket.administer'
  | 'ticket.verify'
  | 'ticket.costs.view'
  | 'ticket.costs.edit'
  | 'ticket.assign'
  | 'ticket.edit'
  // Spec 0030, AC-8: the due date hand change and reset
  | 'ticket.due_date.edit'
  | 'ticket.unlock'
  | 'ticket.status.override'
  // Spec 0038, AC-2: outside shop jobs (send and bring back, the job's money, approval)
  | 'ticket.outsource'
  | 'ticket.outsource.costs'
  | 'ticket.outsource.approve'
  // Spec 0039, AC-27: fix other people's time entries
  | 'ticket.time.manage'
  // Spec 0049, AC-8: confirm or reject holds
  | 'ticket.hold.approve'
  | 'ticket.checklist.edit'
  | 'ticket.files.add'
  | 'ticket.documents.add'
  | 'ticket.files.remove_any'
  // Spec 0052, AC-28: a photo from the VMMS inspection
  | 'ticket.files.remove_vmms'
  | 'ai.use'
  // Spec 0029, AC-11: VMMS referrals, BMS expedite requests and failed deliveries
  | 'integration.respond'
  | 'audit.view'
  | 'analytics.view'
  // Spec 0041, AC-31
  | 'reports.view'
  | 'reports.export'
  | 'reports.manage'
  // Spec 0039, AC-32: labour columns on the mechanic workload report
  | 'reports.labour.view'
  | 'config.read'
  | 'mechanics.view'
  | 'vehicle.manage'
  | 'knowledge.view'
  | 'knowledge.suggest'
  | 'knowledge.edit'
  // Spec 0044, AC-44: works only together with knowledge.edit
  | 'knowledge.publish'
  // Suite spec 0013, AC-30, AC-31: the Users page as a team and work view. users.manage and
  // permissions.manage left with account and matrix editing (now in the portal)
  | 'team.manage'
  // Spec 0046: which garages a limited person handles, and the key that lifts the garage lock
  | 'team.garages.manage'
  | 'garages.all'
  | 'settings.manage'
  | 'lookups.manage';

/** The modules an Admin can switch off (spec 0012). An off module's keys never reach the browser. */
export type ModuleName = 'ai' | 'analytics' | 'knowledge';
export type Modules = Record<ModuleName, boolean>;

export const ALL_MODULES_ON: Modules = { ai: true, analytics: true, knowledge: true };

export const MODULE_LABELS: Record<ModuleName, string> = {
  ai: 'AI',
  analytics: 'Analytics',
  knowledge: 'Knowledge base',
};

/** Only flag rules (`can(key, 'Permission')`): rules with conditions stay on the server (AC-16). */
export type AppAbility = MongoAbility<[PermissionKey, 'Permission']>;

export function buildAbility(keys: readonly string[]): AppAbility {
  return createMongoAbility<AppAbility>(
    keys.map((key) => ({ action: key as PermissionKey, subject: 'Permission' })),
  );
}

// Spec 0011, AC-23; since spec 0031 (AC-16) only while the notification stream is down
export const PERMISSIONS_REFETCH_MS = 60_000;

/** Spec 0031, AC-16: repeats of the `permissions` signal within this window become one refetch. */
export const PERMISSIONS_SIGNAL_MS = 300;

/** Fired by the axios instance on any 403, so the permissions refetch at once (AC-23). */
export const FORBIDDEN_EVENT = 'welinc:forbidden';

// Spec 0011, AC-24: one fixed text whatever the body says, at most once per 5 seconds
export const DENIED_MESSAGE = 'You no longer have permission to do that.';
export const DENIED_TOAST_MS = 5_000;
