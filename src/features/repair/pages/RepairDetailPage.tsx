import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BreadcrumbTail } from '../../../components/layout/Breadcrumbs';
import { PageHeader } from '../../../components/layout/PageHeader';
import { BackLink } from '../../../components/shared/BackLink';
import { LiveFlash } from '../../../components/shared/LiveFlash';
import { RecordNotFound } from '../../../components/shared/RecordNotFound';
import { GateScene } from '../../../components/brand/scenes/GateScene';
import { ScenePanel } from '../../../components/brand/scenes/ScenePanel';
import { ErrorState } from '../../../components/shared/ErrorState';
import { statusLabel } from '../../../components/shared/statusLabels';
import { useToast } from '../../../context/toast';
import {
  getApiErrorCode,
  getApiErrorMessage,
  getApiErrorStatus,
  getConflictCode,
  getDriverExists,
  getInvalidTransition,
  getPhotoRequired,
  otherGarageMessage,
} from '../../../lib/api/errors';
import { acceptExpedite, declineExpedite } from '../../../lib/api/expediteApi';
import {
  approveTransfer,
  rejectTransfer,
  requestTransfer,
  withdrawTransfer,
  type TransferRequestBody,
} from '../../../lib/api/transferApi';
import { ApproveTransferDialog } from '../components/transfer/ApproveTransferDialog';
import { RequestTransferDialog } from '../components/transfer/RequestTransferDialog';
import { TransferBanner } from '../components/transfer/TransferBanner';
import { changeHoldDate, confirmHold, rejectHold, resumeHold, startHold, type StartHoldBody } from '../../../lib/api/holdsApi';
import { PutOnHoldDialog } from '../components/hold/PutOnHoldDialog';
import { ChangeHoldDateDialog } from '../components/hold/ChangeHoldDateDialog';
import { HoldBanner, HoldToConfirmNote } from '../components/hold/HoldBanner';
import { canPutOnHold, detailHold, HOLD_REASON_MIN } from '../lib/hold';
import { OutsourceJobPanel } from '../components/outsource/OutsourceJobPanel';
import { SendToShopDialog } from '../components/outsource/SendToShopDialog';
import { CloseShopJobDialog } from '../components/outsource/CloseShopJobDialog';
import {
  approveShopJob,
  bringBackInHouse,
  closeShopJob,
  returnShopJob,
  sendToShop,
  type CloseShopJobBody,
  type SendToShopBody,
} from '../../../lib/api/outsourceApi';
import { canBringBack, RETURN_REASON_MIN } from '../lib/outsource';
import { useAuthStore } from '../../../store/authStore';
import { TRANSFER_REJECT_MIN } from '../lib/transfer';
import { OPEN_STATUSES } from '../../../lib/repairStatus';
import { DetailSection } from '../../../components/shared/DetailSection';
import { AcceptExpediteDialog } from '../components/expedite/AcceptExpediteDialog';
import { ExpediteBanner } from '../components/expedite/ExpediteBanner';
import { UpcomingTripsList } from '../components/trips/UpcomingTripsList';
import { useVehicleSchedule } from '../hooks/useVehicleSchedule';
import { acceptBody, type AcceptExpediteValues } from '../lib/expedite';
import {
  addTicketIssue,
  changeDueDate,
  editTicketDetails,
  pauseTicketTime,
  resetDueDate,
  editTicketIssue,
  lockRepairTicket,
  moveTicketGarage,
  removeTicketIssue,
  saveIssueChecklist,
  overrideRepairStatus,
  setMechanics,
  startTicketTime,
  unlockRepairTicket,
  updateRepairStatus,
  type EditDetailsPayload,
} from '../../../lib/api/repairApi';
import { useHasTabBar } from '../../../components/layout/useNavSections';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { useCan } from '../../../lib/permissions/usePermissions';
import type { ExpediteRequest, IssueResolution, RepairIssue, RepairStatus, RepairTicket } from '../../../types';
import { Callout } from '../../../components/shared/Callout';
import { CostsSection } from '../components/CostsSection';
import { AssignMechanicDialog } from '../components/AssignMechanicDialog';
import { NextActionBar } from '../components/NextActionBar';
import { RepairDetailSkeleton } from '../components/RepairDetailSkeleton';
import { SendBackBanner } from '../components/SendBackBanner';
import { IssuesSection } from '../components/IssuesSection';
import { ReviewIssues } from '../components/ReviewIssues';
import { PhotosCard } from '../components/PhotosCard';
import { TicketNoteDialog } from '../components/TicketNoteDialog';
import type { KeptNote } from '../lib/resolutionForm';
import type { CloseExtras } from '../lib/resolutionForm';
import { DetailsCard, MoreActions, NotesCard, PeopleCard, StatusCard, BlockedReason } from '../components/TicketSidePanel';
import { TicketHeader } from '../components/TicketHeader';
import { TicketLinks } from '../components/TicketLinks';
import { TicketActionButtons } from '../components/TicketActionButtons';
import { ClockBar } from '../components/ClockBar';
import { statusClockExtras } from '../lib/timeLog';
import { ThingsToLookAt } from '../components/ThingsToLookAt';
import { TimePeopleCard } from '../components/TimePeopleCard';
import { TruckCard } from '../components/TruckCard';
import { CostsSummaryCard } from '../components/CostsSummaryCard';
import { PriorityBadge } from '../../../components/shared/PriorityBadge';
import { EditDetailsDialog } from '../components/edit/EditDetailsDialog';
import { DueDateDialog } from '../components/due/DueDateDialog';
import { localToIso, type DueDateValues } from '../lib/dueDateEdit';
import { StatusOverrideDialog } from '../components/StatusOverrideDialog';
import { overrideToast, type StatusOverrideValues } from '../lib/statusOverride';
import { MoveGarageDialog } from '../components/MoveGarageDialog';
import { canMoveGarage, isCantMoveNow, moveGarageToast, type MoveGarageValues } from '../lib/moveGarage';
import { IssueEditDialog, type IssueSave } from '../components/edit/IssueEditDialog';
import { ChecklistEditDialog, type ChecklistSave } from '../components/edit/ChecklistEditDialog';
import { canEditChecklist, STALE_CHECKLIST_MESSAGE } from '../lib/checklist';
import { confirm } from '../../../components/shared/confirm/confirm';
import { TicketFilesProvider } from '../components/TicketFilesProvider';
import { guardedClose, useEditSession } from '../hooks/useEditSession';
import { useRepairTicket } from '../hooks/useRepairTicket';
import { editNeedsReason, issueRemovalSummary, opensAddIssue, ticketEditable } from '../lib/ticketEdits';
import { photosInFlight, PHOTOS_SECTION_ID } from '../lib/photoUpload';
import {
  canLockAgain,
  canWorkTicket,
  dropReadOnlyMode,
  hasCosts,
  readOnlyApplies,
  isClosed,
  primaryTarget,
  STALE_TICKET_MESSAGE,
  ticketActions,
  UNLOCK_DESCRIPTION,
  usesReviewLayout,
} from '../lib/nextAction';

/** Primary is the forward move or Unlock; secondary is Return to mechanic (spec 0014, AC-15). */
type DialogKind = 'primary' | 'secondary' | 'cancel' | null;

/** The list passes its own URL as `state.from`, so Back returns to the same filters and page. */
function backLink(ticket: RepairTicket | null, from: unknown) {
  if (ticket && isClosed(ticket)) return { to: '/history', label: 'Back to history' };
  const listUrl = typeof from === 'string' && from.startsWith('/repairs') ? from : '/repairs';
  return { to: listUrl, label: 'Back to repairs' };
}

const motion = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

export function RepairDetailPage() {
  const { repairId = '' } = useParams<{ repairId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const readOnlyMode = searchParams.get('mode') === 'readonly';
  // Page level keys; what this caller may do on this ticket comes from ticket.can (spec 0011, AC-22)
  const seesCosts = useCan('ticket.costs.view');
  const holdsVerify = useCan('ticket.verify');
  // Spec 0029 (child 0003), AC-11 and AC-19: who may answer BMS's expedite requests
  const respondsToSystems = useCan('integration.respond');
  // Spec 0033, AC-1: Change status… in the Status card's ⋮ menu
  const overridesStatus = useCan('ticket.status.override');
  const hasTabBar = useHasTabBar();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<DialogKind>(null);
  // The text typed for a move the server refused, so opening that move again doesn't start empty
  const [refused, setRefused] = useState<(KeptNote & { ticketId: string; to: RepairStatus; n: number }) | null>(null);
  // Spec 0029 (child 0003), AC-19: the expedite request being answered, and how
  const [expedite, setExpedite] = useState<{ request: ExpediteRequest; kind: 'accept' | 'decline' } | null>(null);
  // Spec 0034: the transfer request dialog open now, if any
  const [transfer, setTransfer] = useState<'request' | 'approve' | 'reject' | null>(null);
  // Spec 0049: the hold dialog open now, and the hold a Reject is for
  const [holdDialog, setHoldDialog] = useState<'start' | 'date' | { reject: string } | null>(null);
  const [holdBusy, setHoldBusy] = useState(false);
  // Spec 0049, AC-8: confirm or reject holds; an approver may also hold any ticket in their garages
  const approvesHolds = useCan('ticket.hold.approve');
  // Spec 0038, 0002 AC-15: the Send to outside shop dialog
  const [shopSend, setShopSend] = useState(false);
  // Spec 0038, 0003 AC-32: the Close shop job dialog
  const [shopClose, setShopClose] = useState(false);
  // Boards R5 and R6: Costs is a summary line, Breakdown opens the full card; Truck's More details opens the record
  const [costsOpen, setCostsOpen] = useState(false);
  // Typed costs not saved yet: Escape or a click outside asks first
  const [costsDirty, setCostsDirty] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  // Spec 0038, 0004 AC-42: the approve confirm or the return reason
  const [shopDecision, setShopDecision] = useState<'return' | 'bringBack' | null>(null);
  // Spec 0039: clock start/pause in flight, and any paused clock on another truck until this page is left
  const [clockBusy, setClockBusy] = useState(false);
  const clockBusyRef = useRef(false);
  const [lockBusy, setLockBusy] = useState(false);
  const lockBusyRef = useRef(false);
  const [switchedState, setSwitchedState] = useState<{ ticketId: string; plate: string } | null>(null);
  const viewerId = useAuthStore((state) => state.user?.id);
  // Spec 0038, AC-3: the shop job's money key sets the amount and closes jobs
  const setsShopAmount = useCan('ticket.outsource.costs');
  const closesShopJobs = setsShopAmount;
  // Spec 0024, AC-18: from 1024px the sidebar sits on the right; below, one column in the phone order
  const wide = useMediaQuery('(min-width: 1024px)');
  const { state, ticket, loadedAt, errorCode, errorMessage, errorGarage, replace, reload, retry } = useRepairTicket(repairId, {
    // The status dialogs are keyed on the ticket's version, so a refetch would clear a typed note
    paused: dialog !== null || expedite !== null || transfer !== null || holdDialog !== null || shopSend || shopClose || shopDecision !== null,
    // Spec 0019, AC-23: removed from the ticket (403) or the ticket is gone (404) while it was open
    onGone: (code) => {
      showToast(
        code === 403 && ticket ? `You’re no longer assigned to ${ticket.repairNumber}.` : 'This ticket is no longer available.',
        'warning',
      );
      navigate('/repairs', { replace: true });
    },
  });
  // History's read only mode holds only on a locked finished ticket; an open or unlocked one is the editable view
  const readOnly = readOnlyMode && (!ticket || readOnlyApplies(ticket));
  const dropMode = readOnlyMode && !!ticket && !readOnly;
  useEffect(() => {
    if (dropMode) setSearchParams((params) => dropReadOnlyMode(params), { replace: true, state: location.state });
  }, [dropMode, setSearchParams, location.state]);
  // `reload` is a new function each render; the fix note poll needs one that stays
  const reloadRef = useRef(reload);
  useEffect(() => {
    reloadRef.current = reload;
  });
  const refresh = useCallback(() => void reloadRef.current(), []);
  // Spec 0019: the edit dialogs, one at a time, each with the ticket it opened with (AC-22)
  const edits = useEditSession();
  // Spec 0048, AC-4: the new ticket form's "Add the new issues to this ticket" lands here
  const addIssueParam = searchParams.get('addIssue');
  const [addIssueRead, setAddIssueRead] = useState(false);
  if (addIssueParam !== null && !addIssueRead && state === 'ready' && ticket) {
    setAddIssueRead(true);
    if (opensAddIssue(addIssueParam, ticket, readOnly)) edits.open('addIssue', ticket);
  }
  useEffect(() => {
    if (!addIssueRead || addIssueParam === null) return;
    const next = new URLSearchParams(searchParams);
    next.delete('addIssue');
    setSearchParams(next, { replace: true, state: location.state });
  }, [addIssueRead, addIssueParam, searchParams, setSearchParams, location.state]);
  // Spec 0029 (child 0003), AC-16: an open ticket's truck, read live from BMS once per visit
  const tripsVehicleId = ticket && OPEN_STATUSES.includes(ticket.status) ? (ticket.vehicleId ?? '') : '';
  const trips = useVehicleSchedule(tripsVehicleId);

  const back = backLink(ticket, (location.state as { from?: unknown } | null)?.from);

  if (state !== 'ready' || !ticket) {
    let body;
    if (state === 'loading') {
      return <RepairDetailSkeleton />;
    } else if (errorCode === 404 || errorCode === 400) {
      // A link with a bad id answers 400 (not a UUID): the same page as a ticket that is gone
      body = (
        <RecordNotFound
          scenes="pair"
          title="Repair ticket not found"
          line="It may have been deleted, or the link has a typo. Check the ticket number and try again."
          action={<Button asChild variant="outline"><Link to="/repairs">Back to repairs</Link></Button>}
        />
      );
    } else if (errorCode === 403) {
      body = (
        <ScenePanel
          scene={<GateScene />}
          title={errorGarage ? otherGarageMessage(errorGarage) : 'This ticket isn’t assigned to you'}
          actions={<Button asChild variant="outline"><Link to="/repairs">Back to repairs</Link></Button>}
        />
      );
    } else {
      body = <ErrorState kind="page" reassure={false} title="We couldn’t load this ticket" message={errorMessage ?? 'This repair ticket didn’t load.'} onRetry={retry} />;
    }
    return (
      <div>
        <BackLink to="/repairs" label="Back to repairs" />
        <PageHeader title="Repair ticket" />
        {body}
      </div>
    );
  }

  const rep = ticket.repairNumber;
  // Spec 0014, AC-15: every button comes from the moves the server sent
  const actions = ticketActions(ticket, holdsVerify);
  const { primary, secondary, cancel } = actions;
  const move = primary?.kind === 'move' ? primary.move : null;
  // The bottom bar shows only when this user has a primary button.
  const barLabel = !readOnly && primary ? (primary.kind === 'move' ? primary.move.label : primary.label) : null;
  const barSecondary = barLabel && secondary ? secondary.label : null;
  const moveTo = primaryTarget(actions);
  const keptFor = (to: RepairStatus) => (refused?.ticketId === ticket.id && refused.to === to ? refused : undefined);

  // A 409 closes the dialog, says so, and shows the latest ticket with its own next action.
  const handleStale = () => {
    setDialog(null);
    edits.close();
    showToast(STALE_TICKET_MESSAGE, 'error');
    void reload();
  };

  /**
   * Spec 0029 (child 0003), AC-19: an answer to BMS. A request someone else answered first closes
   * the dialog and reloads; a stale ticket goes the usual way; anything else stays in the dialog.
   */
  const answerExpedite = async (request: ExpediteRequest, send: () => Promise<RepairTicket>, done: string) => {
    try {
      const updated = await send();
      setExpedite(null);
      replace(updated);
      showToast(done, 'success');
    } catch (err) {
      if (getConflictCode(err) === 'EXPEDITE_ALREADY_DECIDED') {
        setExpedite(null);
        showToast(`${request.jobOrderNumber} was already answered.`, 'warning');
        void reload();
        return;
      }
      if (getApiErrorStatus(err) === 409) {
        setExpedite(null);
        handleStale();
        return;
      }
      throw err;
    }
  };
  const acceptRequest = (request: ExpediteRequest, values: AcceptExpediteValues) =>
    answerExpedite(
      request,
      () => acceptExpedite(request.id, acceptBody(values, ticket)),
      `Accepted ${request.jobOrderNumber}. BMS is told.`,
    );
  const declineRequest = (request: ExpediteRequest, reason: string) =>
    answerExpedite(request, () => declineExpedite(request.id, reason), `Declined ${request.jobOrderNumber}. BMS is told.`);

  /** Spec 0034, AC-1 and AC-2: the request is sent; the banner shows it after the reload. */
  const sendTransferRequest = async (body: TransferRequestBody) => {
    try {
      await requestTransfer(ticket.id, body);
      setTransfer(null);
      showToast('Transfer requested. A Chief Mechanic or Admin decides.', 'success');
      void reload();
    } catch (err) {
      // TRANSFER_PENDING or TRANSFER_NOT_ALLOWED: the ticket changed under the dialog
      if (getApiErrorStatus(err) === 409) {
        setTransfer(null);
        showToast(getApiErrorMessage(err, 'This ticket can’t be handed off right now.'), 'warning');
        void reload();
        return;
      }
      throw err;
    }
  };

  /**
   * Spec 0034, AC-5 to AC-9: approve, reject or withdraw. A request someone else decided first
   * closes the dialog and reloads (AC-9); anything else stays in the dialog.
   */
  const decideTransfer = async (send: () => Promise<RepairTicket>, done: string) => {
    try {
      const updated = await send();
      setTransfer(null);
      replace(updated);
      showToast(done, 'success');
    } catch (err) {
      if (getApiErrorStatus(err) === 409) {
        setTransfer(null);
        showToast(
          getConflictCode(err) === 'TRANSFER_DECIDED' ? 'This request was already decided.' : getApiErrorMessage(err, STALE_TICKET_MESSAGE),
          'warning',
        );
        void reload();
        return;
      }
      throw err;
    }
  };
  /**
   * Spec 0049: every hold write answers the ticket. A ticket or hold that changed first (STALE,
   * HOLD_OPEN, HOLD_DECIDED, NO_MECHANIC) closes the dialog, says why and reloads; a refused move
   * does the same; anything else stays in the dialog.
   */
  const holdWrite = async (send: () => Promise<RepairTicket & { clockSwitched?: { plate: string } | null }>, done: string) => {
    try {
      const updated = await send();
      if (updated.clockSwitched) setSwitchedState({ ticketId: ticket.id, plate: updated.clockSwitched.plate });
      setHoldDialog(null);
      replace(updated);
      showToast(done, 'success');
    } catch (err) {
      const code = getConflictCode(err);
      if (getApiErrorStatus(err) === 409 || getInvalidTransition(err)) {
        setHoldDialog(null);
        showToast(
          code === 'HOLD_DECIDED' ? 'This hold was already decided.' : getApiErrorMessage(err, STALE_TICKET_MESSAGE),
          'warning',
        );
        void reload();
        return;
      }
      throw err;
    }
  };
  const sendHold = (body: Omit<StartHoldBody, 'lastUpdatedAt'>) =>
    holdWrite(() => startHold(ticket.id, { ...body, lastUpdatedAt: ticket.updatedAt }), 'Put on hold');
  // The buttons outside a dialog show their error as a toast
  const holdButton = (send: () => Promise<RepairTicket & { clockSwitched?: { plate: string } | null }>, done: string) => {
    if (holdBusy) return;
    setHoldBusy(true);
    holdWrite(send, done)
      .catch((err: unknown) => showToast(getApiErrorMessage(err, 'That didn’t go through. Try again.'), 'error'))
      .finally(() => setHoldBusy(false));
  };
  const resumeTicket = () =>
    holdButton(() => resumeHold(ticket.id, { lastUpdatedAt: ticket.updatedAt, ...statusClockExtras(ticket.timeLog) }), 'Job resumed');
  const confirmTicketHold = (holdId: string) => holdButton(() => confirmHold(ticket.id, holdId, ticket.updatedAt), 'Hold confirmed');
  const withdrawRequest = (id: string) =>
    decideTransfer(() => withdrawTransfer(id), 'Transfer request withdrawn.').catch((err: unknown) =>
      showToast(getApiErrorMessage(err, 'That didn’t withdraw. Try again.'), 'error'),
    );

  /**
   * Spec 0038, 0002 AC-16 and AC-31: send to the shop. A stale ticket, an open job or a status that
   * no longer allows a send closes the dialog and reloads; a shop gone from VMMS's list or VMMS
   * being down stays in the dialog with the server's words.
   */
  const sendTicketToShop = async (body: SendToShopBody) => {
    try {
      const { job, ticket: updated } = await sendToShop(ticket.id, body);
      setShopSend(false);
      replace(updated);
      showToast(
        job.jobOrderId ? `${rep} is at ${job.shopName}. Job order ${job.jobOrderNumber} is ready.` : `${rep} is at ${job.shopName}. The job order isn’t ready yet.`,
        job.jobOrderId ? 'success' : 'warning',
      );
    } catch (err) {
      const code = getConflictCode(err);
      if (code === 'SHOP_NOT_LISTED') throw err;
      if (getApiErrorStatus(err) === 409 || getApiErrorStatus(err) === 422) {
        setShopSend(false);
        showToast(code === 'JOB_OPEN' || getApiErrorStatus(err) === 422 ? getApiErrorMessage(err, STALE_TICKET_MESSAGE) : STALE_TICKET_MESSAGE, 'warning');
        void reload();
        return;
      }
      throw err;
    }
  };

  /** Spec 0038, 0003 AC-35: close the shop job. A ticket or job that changed closes the dialog and reloads. */
  const closeTicketShopJob = async (body: CloseShopJobBody) => {
    try {
      const { ticket: updated, approvalNeeded } = await closeShopJob(ticket.id, body);
      setShopClose(false);
      replace(updated);
      showToast(approvalNeeded ? `${rep} waits for approval of the shop cost.` : `${rep} is closed. The shop cost joined its total.`, 'success');
    } catch (err) {
      const status = getApiErrorStatus(err);
      if (status === 409 || status === 422) {
        setShopClose(false);
        showToast(status === 422 ? getApiErrorMessage(err, STALE_TICKET_MESSAGE) : STALE_TICKET_MESSAGE, 'warning');
        void reload();
        return;
      }
      throw err;
    }
  };

  /** Spec 0038, 0004 AC-43, AC-45 and AC-48: approve or return. A decision someone made first closes the dialog and reloads. */
  const decideShopJob = async (send: () => Promise<{ ticket: RepairTicket }>, done: string) => {
    try {
      const { ticket: updated } = await send();
      setShopDecision(null);
      replace(updated);
      showToast(done, 'success');
    } catch (err) {
      if (getApiErrorStatus(err) === 409) {
        setShopDecision(null);
        showToast(getConflictCode(err) === 'ALREADY_DECIDED' ? 'Someone already decided this.' : STALE_TICKET_MESSAGE, 'warning');
        void reload();
        return;
      }
      throw err;
    }
  };

  /** Spec 0038, 0004 AC-43: a plain confirm; nothing to type. */
  const approveShop = async (opened: RepairTicket) => {
    const job = opened.outsourceJob;
    if (!job) return;
    const yes = await confirm({
      title: `Approve the ${job.shopName} cost?`,
      description: 'The ticket closes and the shop cost joins its total. You are recorded as the approver.',
      confirmText: 'Approve',
    });
    if (!yes) return;
    await decideShopJob(() => approveShopJob(opened.id, opened.updatedAt), `${rep} is approved and closed.`).catch((err: unknown) =>
      showToast(getApiErrorMessage(err, 'That didn’t approve. Try again.'), 'error'),
    );
  };

  /** AC-19: a move the server no longer allows closes the dialog, says why and reloads. */
  const handleRefused = (err: unknown) => {
    if (getApiErrorStatus(err) === 409) {
      handleStale();
      return true;
    }
    // Spec 0018: a photo rule the ticket no longer meets is handled the same way
    const invalid = getInvalidTransition(err) ?? getPhotoRequired(err);
    if (!invalid) return false;
    setDialog(null);
    showToast(invalid, 'error');
    void reload();
    return true;
  };

  const changeStatus = async (
    to: RepairStatus,
    extras: { remarks?: string; cancellationReason?: string; resolutions?: IssueResolution[] } & Partial<CloseExtras>,
  ) => {
    try {
      const updated = await updateRepairStatus(ticket.id, to, {
        ...extras,
        lastUpdatedAt: ticket.updatedAt,
        ...statusClockExtras(ticket.timeLog),
      });
      if (updated.clockSwitched) {
        setSwitchedState({ ticketId: ticket.id, plate: updated.clockSwitched.plate });
      }
      setDialog(null);
      setRefused(null);
      replace(updated);
      showToast(
        updated.retirement?.status === 'WAITING'
          ? `${rep} is closed. VMMMS is asked to retire the truck.`
          : `${rep} moved to ${statusLabel(updated.status)}.`,
        'success',
      );
    } catch (err) {
      // Other 400s show their message inside the dialog, with the typed note kept
      if (!handleRefused(err)) throw err;
      setRefused((last) => ({
        ticketId: ticket.id,
        to,
        note: extras.remarks ?? extras.cancellationReason ?? '',
        resolutions: extras.resolutions,
        n: (last?.n ?? 0) + 1,
      }));
    }
  };

  /** Spec 0039: Start or Pause the viewer's clock, then reload. Double clicks send only one request. */
  const toggleClock = async () => {
    if (!ticket.timeLog?.can.clock || clockBusyRef.current) return;
    clockBusyRef.current = true;
    setClockBusy(true);
    const runningId = ticket.timeLog.myRunningEntryId;
    try {
      if (runningId) {
        await pauseTicketTime(ticket.id, runningId);
      } else {
        const res = await startTicketTime(ticket.id, crypto.randomUUID());
        if (res.switched) {
          setSwitchedState({ ticketId: ticket.id, plate: res.switched.plate });
        }
      }
      await reload();
    } catch (err) {
      const status = getApiErrorStatus(err);
      const code = getApiErrorCode(err);
      if ((status === 409 && code === 'TICKET_NOT_IN_PROGRESS') || (status === 404 && code === 'ENTRY_NOT_FOUND')) {
        showToast(getApiErrorMessage(err, 'This ticket changed. Loaded the latest state.'), 'warning');
        void reload();
      } else {
        showToast(
          getApiErrorMessage(err, runningId ? 'Couldn’t pause your clock. Try again.' : 'Couldn’t start your clock. Try again.'),
          'error',
        );
      }
    } finally {
      clockBusyRef.current = false;
      setClockBusy(false);
    }
  };

  const unlock = async (reason: string) => {
    try {
      const updated = await unlockRepairTicket(ticket.id, reason.trim(), ticket.updatedAt);
      setDialog(null);
      replace(updated);
      // An unlock from History's view only page goes on in the editable view, so the edits show
      if (readOnly) {
        setSearchParams((params) => dropReadOnlyMode(params), { replace: true, state: location.state });
      }
      showToast(`${rep} is unlocked.`, 'success');
    } catch (err) {
      if (getApiErrorStatus(err) === 409) return handleStale();
      // A 400 means someone else unlocked it first.
      if (getApiErrorStatus(err) !== 400) throw err;
      setDialog(null);
      showToast(getApiErrorMessage(err, 'This ticket can’t be unlocked right now.'), 'error');
      void reload();
    }
  };

  /** Lock ticket: the status save with the ticket's own status relocks it and writes LOCKED (spec 0021, AC-3). */
  const lockAgain = async () => {
    if (lockBusyRef.current) return;
    const ok = await confirm({
      title: `Lock ${rep}?`,
      description: 'The ticket becomes read only again. Another unlock is needed to change it.',
      confirmText: 'Lock ticket',
    });
    if (!ok || lockBusyRef.current) return;
    lockBusyRef.current = true;
    setLockBusy(true);
    try {
      const updated = await lockRepairTicket(ticket);
      replace(updated);
      showToast(`${rep} is locked.`, 'success');
    } catch (err) {
      if (getApiErrorStatus(err) === 409) return handleStale();
      showToast(getApiErrorMessage(err, 'This ticket can’t be locked right now.'), 'error');
      // A 400 means it is no longer unlocked (someone saved costs or locked it first)
      if (getApiErrorStatus(err) === 400) void reload();
    } finally {
      lockBusyRef.current = false;
      setLockBusy(false);
    }
  };

  const assign = async (mechanicIds: string[]) => {
    try {
      const updated = await setMechanics(ticket.id, mechanicIds, { lastUpdatedAt: ticket.updatedAt });
      setDialog(null);
      replace(updated);
      showToast(`${rep} is assigned.`, 'success');
    } catch (err) {
      // A stale ticket or a ticket that is no longer Open closes the dialog and reloads, like the other actions
      if (handleRefused(err)) return;
      throw err;
    }
  };

  // Spec 0019, AC-18: a save replaces the ticket; a 409 closes the dialog and reloads, other errors stay in it
  const saveDetails = async (payload: EditDetailsPayload) => {
    try {
      const updated = await editTicketDetails(ticket.id, payload);
      edits.close();
      replace(updated);
      showToast(`${rep} is updated.`, 'success');
    } catch (err) {
      // DRIVER_EXISTS is also a 409, but the dialog shows it with "Use <name>" (AC-4); only a stale ticket reloads
      if (getApiErrorStatus(err) === 409 && !getDriverExists(err)) return handleStale();
      throw err;
    }
  };

  // Spec 0030, AC-8 and AC-9: a hand date or back to automatic, from the ticket as the dialog opened
  const saveDueDate = async (opened: RepairTicket, values: DueDateValues) => {
    const base = { reason: values.reason, lastUpdatedAt: opened.updatedAt };
    try {
      const updated =
        values.mode === 'automatic'
          ? await resetDueDate(opened.id, base)
          : await changeDueDate(opened.id, { ...base, dueAt: localToIso(values.dueAt) });
      edits.close();
      replace(updated);
      showToast(`Due date on ${rep} is saved.`, 'success');
    } catch (err) {
      // TICKET_NOT_OPEN and NOT_MANUAL are 409s too: the ticket changed under the dialog, so reload
      if (getApiErrorStatus(err) === 409) return handleStale();
      throw err;
    }
  };

  /**
   * Spec 0033, AC-11: the override, from the ticket as the dialog opened. A status or mechanic
   * change under the dialog closes it and reloads; a 400, or a reopen the truck refuses (AC-12), stays in
   * the dialog.
   */
  const saveOverride = async (opened: RepairTicket, values: StatusOverrideValues) => {
    try {
      const updated = await overrideRepairStatus(opened.id, { ...values, expectedStatus: opened.status });
      edits.close();
      replace(updated);
      showToast(overrideToast(rep, updated.status), 'success');
    } catch (err) {
      const code = getConflictCode(err);
      if (code === 'STATUS_CHANGED' || code === 'SAME_STATUS') {
        edits.close();
        showToast(`${rep} changed status since you opened this. Here it is now.`, 'warning');
        void reload();
        return;
      }
      if (code === 'HAS_MECHANICS' || code === 'NO_MECHANICS') {
        // Its mechanics changed under the dialog, so the statuses offered changed too
        edits.close();
        showToast(getApiErrorMessage(err, `${rep} changed. Here it is now.`), 'warning');
        void reload();
        return;
      }
      if (code === 'OPEN_TICKET_EXISTS' || code === 'TRUCK_INACTIVE') {
        // AC-12: the truck changed after the page loaded. The dialog stays open and shows why; the
        // page reloads so its own copy of the ticket catches up
        void reload();
        throw err;
      }
      if (getApiErrorStatus(err) === 409) return handleStale();
      throw err;
    }
  };

  // Spec 0019, AC-9: the full list, from the ticket as the dialog opened
  const saveMechanics = async (opened: RepairTicket, mechanicIds: string[], reason?: string) => {
    try {
      const updated = await setMechanics(ticket.id, mechanicIds, { lastUpdatedAt: opened.updatedAt, reason });
      edits.close();
      replace(updated);
      showToast(`Mechanics on ${rep} are updated.`, 'success');
    } catch (err) {
      if (getApiErrorStatus(err) === 409) return handleStale();
      throw err;
    }
  };

  // Spec 0046, AC-17 and AC-18: move to another active garage; CANT_MOVE_NOW and 400s stay inline in the dialog
  const saveMoveGarage = async (opened: RepairTicket, values: MoveGarageValues) => {
    try {
      const moved = await moveTicketGarage(opened.id, {
        garageId: values.garageId,
        reason: values.reason.trim(),
        keepMechanics: values.keepMechanics,
        lastUpdatedAt: opened.updatedAt,
      });
      edits.close();
      const message = moveGarageToast(moved.repairNumber, moved.garage.name);
      showToast(message, 'success');
      if (!moved.canOpen) {
        navigate('/repairs', { replace: true });
        return;
      }
      void reload();
    } catch (err) {
      if (getApiErrorStatus(err) === 409 && !isCantMoveNow(err)) return handleStale();
      throw err;
    }
  };

  // Spec 0019, AC-14 and AC-15: add or reword an issue, from the ticket as the dialog opened
  const saveIssue = async (opened: RepairTicket, issueId: string | undefined, save: IssueSave) => {
    try {
      const base = { lastUpdatedAt: opened.updatedAt, reason: save.reason };
      const updated =
        save.mode === 'add'
          ? await addTicketIssue(ticket.id, {
              ...base,
              categoryId: save.categoryId,
              rootCause: save.rootCause,
              description: save.description,
              knowledgeEntryId: save.knowledgeEntryId,
              offers: save.offers,
            })
          : await editTicketIssue(ticket.id, issueId!, { ...base, categoryId: save.categoryId, text: save.text, offers: save.offers });
      edits.close();
      replace(updated);
      showToast(save.mode === 'add' ? `Issue added to ${rep}.` : `Issue on ${rep} is updated.`, 'success');
    } catch (err) {
      if (getApiErrorStatus(err) === 409) return handleStale();
      throw err;
    }
  };

  // Spec 0023, AC-6 and AC-17: the issue's full list; a 409 closes the dialog, reloads and says why
  const saveChecklist = async (issueId: string, save: ChecklistSave) => {
    try {
      const updated = await saveIssueChecklist(ticket.id, issueId, save);
      edits.close();
      replace(updated);
      showToast(`Steps on ${rep} are saved.`, 'success');
    } catch (err) {
      if (getApiErrorStatus(err) === 409) {
        edits.close();
        showToast(STALE_CHECKLIST_MESSAGE, 'error');
        void reload();
        return;
      }
      throw err;
    }
  };

  /** AC-16: remove after a confirm naming what goes with it; a closed ticket asks for the reason too. */
  const removeIssue = async (issue: RepairIssue, taggedPhotos: number) => {
    const detail = issueRemovalSummary(issue, taggedPhotos);
    if (editNeedsReason(ticket)) {
      edits.open('removeIssue', ticket, { issueId: issue.id, detail });
      return;
    }
    const ok = await confirm({ title: 'Remove this issue?', description: detail, confirmText: 'Remove issue', tone: 'destructive' });
    if (!ok) return;
    try {
      await sendRemoval(ticket, issue.id);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t remove the issue. Try again.'), 'error');
    }
  };

  const sendRemoval = async (opened: RepairTicket, issueId: string, reason?: string) => {
    try {
      const updated = await removeTicketIssue(ticket.id, issueId, { lastUpdatedAt: opened.updatedAt, reason });
      edits.close();
      replace(updated);
      showToast(`Issue removed from ${rep}.`, 'success');
    } catch (err) {
      if (getApiErrorStatus(err) === 409) return handleStale();
      throw err;
    }
  };

  // Spec 0019, AC-1 and AC-2: the Edit buttons follow the ticket's flags and lock state
  const canEditDetails = !readOnly && ticket.can.edit && ticketEditable(ticket);
  const canEditMechanics = !readOnly && ticket.can.assign && ticketEditable(ticket);
  const canAskTransfer = !readOnly && ticket.canRequestTransfer === true;
  // Spec 0049, AC-5 and AC-17: Put on hold; the server checks the garage rules again
  const openHold = detailHold(ticket);
  const mayHold =
    !readOnly &&
    canPutOnHold(ticket, { approver: approvesHolds, assignedToMe: !!ticket.timeLog?.totals.perPerson.some((p) => p.isMe) });

  /**
   * AC-13: scroll to the Photos card and focus the needed group's add tile (the file picker can't start after the
   * click); with no tile (the group is full, or the viewer can't add), its heading.
   */
  const goToPhotos = () => {
    const card = document.getElementById(PHOTOS_SECTION_ID);
    card?.scrollIntoView({ behavior: motion(), block: 'start' });
    (
      card?.querySelector<HTMLElement>('[data-photo-needed]') ??
      card?.querySelector<HTMLElement>('[data-photo-add]') ??
      card?.querySelector<HTMLElement>('h2')
    )?.focus({ preventScroll: true });
  };

  const noMechanic =
    ticket.can.administer && (moveTo === 'IN_PROGRESS' || moveTo === 'FOR_VERIFICATION') && (ticket.mechanics ?? []).length === 0;
  const noCosts = seesCosts && moveTo === 'CLOSED' && !hasCosts(ticket);

  return (
    // Keyed by ticket, so a link to another ticket (similar repairs) starts every section fresh.
    <div key={ticket.id} className={barLabel ? (barSecondary ? 'pb-36 md:pb-20 lg:pb-0' : 'pb-20 lg:pb-0') : undefined}>
      {/* Spec 0027, AC-9: "VRMS › Repair tickets › REP-…" */}
      <BreadcrumbTail label={rep} />
      {/* From 1024px the breadcrumb is the way back (boards R5 and R6 draw no Back link) */}
      <div className="lg:hidden">
        <BackLink to={back.to} label={back.label} />
      </div>
      {transfer === 'request' && (
        <RequestTransferDialog
          open
          onOpenChange={(open) => !open && setTransfer(null)}
          repairNumber={rep}
          garage={ticket.garage ?? ticket.garageLocation}
          onTicket={(ticket.mechanics ?? []).map((m) => m.id)}
          onSubmit={sendTransferRequest}
        />
      )}
      {transfer === 'approve' && ticket.transferRequest && (
        <ApproveTransferDialog
          open
          onOpenChange={(open) => !open && setTransfer(null)}
          repairNumber={rep}
          garage={ticket.garage ?? ticket.garageLocation}
          request={ticket.transferRequest}
          onTicket={(ticket.mechanics ?? []).map((m) => m.id)}
          onSubmit={(replacementId) => {
            const request = ticket.transferRequest!;
            return decideTransfer(
              () => approveTransfer(request.id, replacementId),
              `Approved. ${request.requester.name} is off ${rep}.`,
            );
          }}
        />
      )}
      {transfer === 'reject' && ticket.transferRequest && (
        <TicketNoteDialog
          open
          onOpenChange={(open) => !open && setTransfer(null)}
          title={`Reject ${ticket.transferRequest.requester.name}’s handoff?`}
          description="They stay on the ticket and see your reason."
          fieldLabel="Why"
          requiredMessage="Say why the handoff is rejected."
          minLength={TRANSFER_REJECT_MIN}
          confirmLabel="Reject request"
          onSubmit={(reason) => {
            const request = ticket.transferRequest!;
            return decideTransfer(() => rejectTransfer(request.id, reason.trim()), 'Transfer request rejected.');
          }}
        />
      )}
      {holdDialog === 'start' && (
        <PutOnHoldDialog open onOpenChange={(open) => !open && setHoldDialog(null)} repairNumber={rep} approver={approvesHolds} onSubmit={sendHold} />
      )}
      {holdDialog === 'date' && openHold && (
        <ChangeHoldDateDialog
          open
          onOpenChange={(open) => !open && setHoldDialog(null)}
          expectedAt={openHold.expectedAt}
          startedAt={openHold.startedAt}
          onSubmit={(body) => holdWrite(() => changeHoldDate(ticket.id, { ...body, lastUpdatedAt: ticket.updatedAt }), 'Hold date changed')}
        />
      )}
      {typeof holdDialog === 'object' && holdDialog !== null && (
        <TicketNoteDialog
          open
          onOpenChange={(open) => !open && setHoldDialog(null)}
          title="Reject this hold?"
          description={
            openHold?.id === holdDialog.reject
              ? 'The ticket goes back to In progress with its old due date, and the mechanic sees your reason.'
              : 'The time on hold gives the ticket no extra days, and the mechanic sees your reason.'
          }
          fieldLabel="Why"
          requiredMessage="Say why the hold is rejected."
          minLength={HOLD_REASON_MIN}
          confirmLabel="Reject hold"
          onSubmit={(reason) =>
            holdWrite(() => rejectHold(ticket.id, holdDialog.reject, { reason: reason.trim(), lastUpdatedAt: ticket.updatedAt }), 'Hold rejected')
          }
        />
      )}
      {shopSend && (
        <SendToShopDialog
          open
          onOpenChange={setShopSend}
          ticketId={ticket.id}
          repairNumber={rep}
          lastUpdatedAt={ticket.updatedAt}
          canSetAmount={setsShopAmount}
          onSubmit={sendTicketToShop}
        />
      )}
      {shopDecision === 'return' && ticket.outsourceJob && (
        <TicketNoteDialog
          open
          onOpenChange={(open) => !open && setShopDecision(null)}
          title="Return the shop job?"
          description={`${ticket.outsourceJob.closedByName ?? 'The closer'} sees your reason and submits the close again.`}
          fieldLabel="What to fix"
          requiredMessage="Say what to fix."
          minLength={RETURN_REASON_MIN}
          confirmLabel="Return"
          onSubmit={(reason) => decideShopJob(() => returnShopJob(ticket.id, reason.trim(), ticket.updatedAt), `${rep} is back with the closer.`)}
        />
      )}
      {shopDecision === 'bringBack' && (
        <TicketNoteDialog
          open
          onOpenChange={(open) => !open && setShopDecision(null)}
          title={`Bring ${rep} back in house?`}
          description="The shop job ends, the ticket goes back to Open with no shop, and its due date is worked out again."
          fieldLabel="Why"
          requiredMessage="Say why it comes back."
          minLength={RETURN_REASON_MIN}
          confirmLabel="Bring back"
          onSubmit={(reason) => decideShopJob(() => bringBackInHouse(ticket.id, reason.trim(), ticket.updatedAt), `${rep} is back in house.`)}
        />
      )}
      {expedite?.kind === 'accept' && (
        <AcceptExpediteDialog
          open
          onOpenChange={(open) => !open && setExpedite(null)}
          request={expedite.request}
          ticket={{ priority: ticket.priority ?? expedite.request.ticketPriority, dueAt: ticket.dueAt }}
          onSave={(values) => acceptRequest(expedite.request, values)}
        />
      )}
      {expedite?.kind === 'decline' && (
        <TicketNoteDialog
          open
          onOpenChange={(open) => !open && setExpedite(null)}
          title={`Decline ${expedite.request.jobOrderNumber}`}
          description="BMS sees your reason and keeps planning around the current date."
          fieldLabel="Why"
          requiredMessage="Say why you can’t speed it up."
          minLength={5}
          confirmLabel="Decline request"
          onSubmit={(reason) => declineRequest(expedite.request, reason)}
        />
      )}

      {/* Spec 0017: one file list and one upload queue for the photos and the Documents card. Spec 0018: a
          file change reloads the ticket (its photo rules), and photos still in the queue hold Start work. */}
      <TicketFilesProvider ticketId={ticket.id} unlocked={ticket.isUnlocked === true} onFilesChanged={reload}>
        {({ queue }) => {
          const shown = photosInFlight(queue.items) ? ticketActions(ticket, holdsVerify, true) : actions;
          // Spec 0037, AC-11: a card whose values changed in the background gets the landing flash
          const flash = (watch: unknown, node: ReactNode) => (
            <LiveFlash watch={watch} ticketId={ticket.id} className="block rounded-xl empty:hidden">
              {node}
            </LiveFlash>
          );
          const notes = <NotesCard ticket={ticket} />;
          const peopleAction =
            canEditMechanics || canAskTransfer ? (
              <div className="flex gap-2">
                {/* Spec 0034, AC-1: a mechanic on the ticket asks to hand it off */}
                {canAskTransfer && (
                  <Button variant="outline" size="sm" onClick={() => setTransfer('request')}>
                    Request transfer
                  </Button>
                )}
                {canEditMechanics && (
                  <Button variant="outline" size="sm" aria-label="Edit mechanics" onClick={() => edits.open('mechanics', ticket)}>
                    Edit
                  </Button>
                )}
              </div>
            ) : null;
          const details = (
            <DetailsCard
              ticket={ticket}
              now={loadedAt}
              action={
                canEditDetails ? (
                  <Button variant="outline" size="sm" aria-label="Edit vehicle and driver" onClick={() => edits.open('details', ticket)}>
                    Edit
                  </Button>
                ) : null
              }
            />
          );
          // Spec 0039, AC-25 (board Verify-B): the chief's review panel; AC-31 (board Mech-A): the mechanic's clock bar.
          // Both need the wide layout; below 1024px the status line and the fixed bar do their jobs.
          // The server sends verifyChecks on every response; the panel is for a verifier at For verification or after Close
          const reviewView = usesReviewLayout(ticket, holdsVerify, wide);
          // The bar is the clock's home: without a time log (or without can.clock) the buttons sit in the title bar like the chief's
          const mechBar = wide && !readOnly && !holdsVerify && !reviewView && !!ticket.timeLog?.can.clock;
          const titleButtons = wide && !readOnly && !mechBar && !reviewView;
          const buttons = (layout: 'inline' | 'equal') => (
            <TicketActionButtons actions={shown} layout={layout} onPrimary={() => setDialog('primary')} onSecondary={() => setDialog('secondary')} />
          );
          const reason = <BlockedReason id="primary-blocked" actions={shown} onPhotos={goToPhotos} />;
          const people = ticket.timeLog ? (
            <TimePeopleCard
              ticket={ticket}
              timeLog={ticket.timeLog}
              title={holdsVerify ? 'Time' : 'People'}
              action={peopleAction}
              readOnly={readOnly}
              onReload={refresh}
            />
          ) : (
            <PeopleCard ticket={ticket} action={peopleAction} />
          );
          // Spec 0029 (child 0003), AC-16: what this repair puts at risk, while it is open
          const upcoming = tripsVehicleId ? (
            <DetailSection title="Upcoming trips">
              <p className="-mt-3 text-caption text-muted-foreground">From BMS, the next 14 days</p>
              <UpcomingTripsList state={trips} />
            </DetailSection>
          ) : null;
          const truck = <TruckCard ticket={ticket} trips={trips} onMore={() => setDetailsOpen(true)} />;
          const costs = seesCosts ? flash([ticket.laborCost, ticket.partsCost, ticket.totalCost, ticket.isLumpSum], <CostsSummaryCard ticket={ticket} onOpen={() => setCostsOpen(true)} />) : null;
          const switchedPlate = switchedState?.ticketId === ticket.id ? switchedState.plate : null;
          return (
            <>
              <TicketHeader
                ticket={ticket}
                badge={reviewView && ticket.priority ? <PriorityBadge priority={ticket.priority} standalone /> : undefined}
                actions={
                  <>
                    <TicketLinks ticketId={ticket.id} repairNumber={rep} showDocuments={seesCosts} />
                    {titleButtons && buttons('inline')}
                    {wide && (
                      <MoreActions
                        ticketId={ticket.id}
                        cancel={!readOnly ? (cancel ?? null) : null}
                        onCancel={() => setDialog('cancel')}
                        onMoveGarage={!readOnly && canMoveGarage(ticket) ? () => edits.open('moveGarage', ticket) : undefined}
                        onOverride={!readOnly && overridesStatus ? () => edits.open('override', ticket) : undefined}
                        onOutsource={!readOnly && ticket.can.outsource ? () => setShopSend(true) : undefined}
                        onBringBack={!readOnly && canBringBack(ticket) ? () => setShopDecision('bringBack') : undefined}
                        onPutOnHold={mayHold ? () => setHoldDialog('start') : undefined}
                      />
                    )}
                  </>
                }
              />
              {/* Prefixed: right after a send back its time equals ticket.updatedAt, the key of the dialog below */}
              {ticket.lastRejection && <SendBackBanner key={`rejection-${ticket.lastRejection.at}`} rejection={ticket.lastRejection} now={loadedAt} />}
              {/* Spec 0049, AC-17: the open hold, or an ended one waiting for an approver */}
              {(openHold || ticket.holdToDecide) && (
                <div className="mb-4 flex flex-col gap-4 lg:gap-2">
                  {openHold && (
                    <HoldBanner
                      hold={openHold}
                      now={loadedAt}
                      busy={holdBusy}
                      onResume={!readOnly && openHold.canResume ? resumeTicket : null}
                      onChangeDate={!readOnly && openHold.canChangeDate ? () => setHoldDialog('date') : null}
                      onConfirm={!readOnly && openHold.canConfirm ? () => confirmTicketHold(openHold.id) : null}
                      onReject={!readOnly && openHold.canConfirm ? () => setHoldDialog({ reject: openHold.id }) : null}
                    />
                  )}
                  {ticket.holdToDecide && (
                    <HoldToConfirmNote
                      hold={ticket.holdToDecide}
                      now={loadedAt}
                      busy={holdBusy}
                      onConfirm={!readOnly ? () => confirmTicketHold(ticket.holdToDecide!.id) : null}
                      onReject={!readOnly ? () => setHoldDialog({ reject: ticket.holdToDecide!.id }) : null}
                    />
                  )}
                </div>
              )}
              {((ticket.expediteRequests?.length ?? 0) > 0 || ticket.transferRequest) && (
                <div className="mb-4 flex flex-col gap-4 lg:gap-2">
                  <ExpediteBanner
                    requests={ticket.expediteRequests ?? []}
                    now={loadedAt}
                    onAccept={respondsToSystems ? (request) => setExpedite({ request, kind: 'accept' }) : null}
                    onDecline={respondsToSystems ? (request) => setExpedite({ request, kind: 'decline' }) : null}
                  />
                  {/* Spec 0034, AC-4: the waiting transfer request with what this caller may do */}
                  {ticket.transferRequest && (
                    <TransferBanner
                      request={ticket.transferRequest}
                      now={loadedAt}
                      onApprove={!readOnly && ticket.transferRequest.canDecide ? () => setTransfer('approve') : null}
                      onReject={!readOnly && ticket.transferRequest.canDecide ? () => setTransfer('reject') : null}
                      onWithdraw={!readOnly && ticket.transferRequest.canWithdraw ? () => void withdrawRequest(ticket.transferRequest!.id) : null}
                    />
                  )}
                </div>
              )}
              {mechBar && (
                <ClockBar
                  timeLog={ticket.timeLog}
                  loadedAt={loadedAt}
                  onToggle={() => void toggleClock()}
                  busy={clockBusy}
                  switchedPlate={switchedPlate}
                  note={shown.blocked ? reason : shown.note}
                >
                  {buttons('inline')}
                </ClockBar>
              )}
              {/* The main column keeps its place in the tree at every width, so a resize never resets the issue rows */}
              <div className="flex flex-col gap-4 lg:flex-row-reverse lg:items-start">
                {wide && (
                  <aside aria-label="Ticket summary" className="sticky top-20 flex w-full min-w-0 shrink-0 flex-col gap-4 lg:w-85">
                    {reviewView ? (
                      <ThingsToLookAt
                        ticket={ticket}
                        buttons={readOnly ? (shown.primary?.kind === 'unlock' ? buttons('equal') : null) : buttons('equal')}
                        reason={readOnly ? null : reason}
                      />
                    ) : (
                      flash(
                        [ticket.status, ticket.priority, ticket.dueAt],
                        <StatusCard
                          ticket={ticket}
                          now={loadedAt}
                          readOnly={readOnly}
                          actions={shown}
                          onLock={!readOnly && canLockAgain(ticket) ? () => void lockAgain() : undefined}
                          lockBusy={lockBusy}
                          menuInTitle
                          hideReason={mechBar}
                          onPrimary={() => setDialog('primary')}
                          onSecondary={() => setDialog('secondary')}
                          onCancel={() => setDialog('cancel')}
                          onPhotosBlocked={goToPhotos}
                          onChangeDue={!readOnly && ticket.can.editDueDate && ticket.status !== 'ON_HOLD' ? () => edits.open('dueDate', ticket) : undefined}
                        />,
                      )
                    )}
                    {flash([ticket.remarks, ticket.issueDescription], notes)}
                    {!(ticket.timeLog && holdsVerify) && flash(ticket.mechanics, people)}
                    {truck}
                    {costs}
                  </aside>
                )}

                <div className="flex min-w-0 flex-1 flex-col gap-4">
                  {!wide && flash([ticket.status, ticket.priority, ticket.dueAt], (
                    <StatusCard
                      ticket={ticket}
                      now={loadedAt}
                      readOnly={readOnly}
                      actions={shown}
                      onLock={!readOnly && canLockAgain(ticket) ? () => void lockAgain() : undefined}
                      lockBusy={lockBusy}
                      variant="line"
                      onPrimary={() => setDialog('primary')}
                      onSecondary={() => setDialog('secondary')}
                      onCancel={() => setDialog('cancel')}
                      onPhotosBlocked={goToPhotos}
                      onChangeDue={!readOnly && ticket.can.editDueDate && ticket.status !== 'ON_HOLD' ? () => edits.open('dueDate', ticket) : undefined}
                      onMoveGarage={canMoveGarage(ticket) ? () => edits.open('moveGarage', ticket) : undefined}
                      onOverride={overridesStatus ? () => edits.open('override', ticket) : undefined}
                      onOutsource={ticket.can.outsource ? () => setShopSend(true) : undefined}
                      onBringBack={canBringBack(ticket) ? () => setShopDecision('bringBack') : undefined}
                      onPutOnHold={mayHold ? () => setHoldDialog('start') : undefined}
                    />
                  ))}
                  {!wide && flash([ticket.remarks, ticket.issueDescription], notes)}
                  {/* Spec 0038, 0002 AC-22: the open shop job, above the work */}
                  {ticket.outsourceJob && (
                    <OutsourceJobPanel
                      ticketId={ticket.id}
                      job={ticket.outsourceJob}
                      now={loadedAt}
                      onJobOrderStored={() => void reload()}
                      onClose={
                        !readOnly && closesShopJobs && ticket.status === 'OUTSOURCED' && ticket.outsourceJob.state === 'AT_SHOP'
                          ? () => setShopClose(true)
                          : undefined
                      }
                      viewerClosed={!!viewerId && ticket.outsourceJob.closedByUserId === viewerId}
                      onApprove={
                        !readOnly && ticket.outsourceJob.canApprove && ticket.outsourceJob.closedByUserId !== viewerId
                          ? () => void approveShop(ticket)
                          : undefined
                      }
                      onReturn={!readOnly && ticket.outsourceJob.canApprove ? () => setShopDecision('return') : undefined}
                    />
                  )}
                  {/* Inside the files provider: the dialog uploads and lists the job's receipts */}
                  {shopClose && ticket.outsourceJob && (
                    <CloseShopJobDialog
                      open
                      onOpenChange={setShopClose}
                      ticketId={ticket.id}
                      job={ticket.outsourceJob}
                      lastUpdatedAt={ticket.updatedAt}
                      onSubmit={closeTicketShopJob}
                    />
                  )}
                  {flash(ticket.issues, reviewView ? (
                  <ReviewIssues ticket={ticket} onRefresh={refresh} />
                  ) : (
                  <IssuesSection
                    ticket={ticket}
                    canWork={!readOnly && canWorkTicket(ticket)}
                    onChanged={replace}
                    onStale={handleStale}
                    onRefresh={refresh}
                    onEditSteps={
                      !readOnly && canEditChecklist(ticket) ? (issue) => edits.open('checklist', ticket, { issueId: issue.id }) : null
                    }
                    edit={
                      canEditDetails
                        ? {
                            onAdd: () => edits.open('addIssue', ticket),
                            onEdit: (issue) => edits.open('editIssue', ticket, { issueId: issue.id }),
                            onRemove: (issue, photos) => void removeIssue(issue, photos),
                          }
                        : null
                    }
                  />
                  ))}
                  {/* Board Verify-B: the chief's Time card sits under the issues */}
                  {wide && ticket.timeLog && holdsVerify && flash(ticket.mechanics, people)}
                  <PhotosCard ticket={ticket} blockedBy={shown.blockedBy} />
                  {!wide && costs}
                  {!wide && flash(ticket.mechanics, people)}
                  {!wide && truck}
                </div>
              </div>

              {barLabel && (
                <NextActionBar
                  label={barLabel}
                  secondaryLabel={barSecondary}
                  aboveTabBar={hasTabBar}
                  blockedReason={shown.blocked}
                  onAction={() => setDialog('primary')}
                  onSecondary={() => setDialog('secondary')}
                />
              )}

              {/* Truck's More details: the whole record, with the trips from BMS */}
              <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
                <DialogContent className="max-h-11/12 overflow-y-auto sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle className="sr-only">Truck details</DialogTitle>
                  </DialogHeader>
                  {details}
                  {upcoming}
                </DialogContent>
              </Dialog>
              {/* Costs' Breakdown: the full costs card, Edit costs included */}
              {seesCosts && (
                <Dialog open={costsOpen} onOpenChange={guardedClose(costsDirty, false, setCostsOpen)}>
                  <DialogContent className="max-h-11/12 overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                      <DialogTitle className="sr-only">Costs</DialogTitle>
                    </DialogHeader>
                    <CostsSection
                      ticket={ticket}
                      readOnly={readOnly}
                      onSaved={replace}
                      onReload={reload}
                      onDirtyChange={setCostsDirty}
                    />
                  </DialogContent>
                </Dialog>
              )}
            </>
          );
        }}
      </TicketFilesProvider>

      {move && (
        <TicketNoteDialog
          open={dialog === 'primary'}
          onOpenChange={(open) => setDialog(open ? 'primary' : null)}
          title={`${move.label} on ${rep}?`}
          fieldLabel="Remarks"
          confirmLabel={move.label}
          // Keyed by version and suggested hours, so the per issue blocks start from the ticket as it is now
          key={`${ticket.updatedAt}:${(ticket.timeLog?.suggestedHours ?? []).map((s) => `${s.issueId}=${s.hours}`).join(',')}:${keptFor(move.to)?.n ?? 0}`}
          kept={keptFor(move.to)}
          resolutionIssues={move.needs === 'resolutions' ? (ticket.issues ?? []) : undefined}
          suggestedHours={move.needs === 'resolutions' ? ticket.timeLog?.suggestedHours : undefined}
          // Spec 0029 (child 0005), AC-28 and AC-31: the close asks for the closing odometer, and
          // whoever verifies (Chief Mechanic or Admin) may close a truck VMMS knows as beyond repair
          close={
            move.to === 'CLOSED'
              ? { opening: ticket.odometerReading ?? 0, canRetire: holdsVerify && ticket.truckInVmms === true }
              : undefined
          }
          onSubmit={(note, resolutions, close) => changeStatus(move.to, { remarks: note.trim() || undefined, resolutions, ...close })}
        >
          {noMechanic && <Callout tone="warning">No mechanic is assigned yet.</Callout>}
          {noCosts && (
            <Callout tone="warning">
              {ticket.can.editCosts ? (
                <>
                  <p>No costs are recorded yet. Once closed, the ticket locks, and costs can only be added after an unlock.</p>
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto px-0"
                    onClick={() => {
                      setDialog(null);
                      // After the dialog's close animation hands focus back, move to Costs.
                      window.setTimeout(() => setCostsOpen(true), 250);
                    }}
                  >
                    Go to costs
                  </Button>
                </>
              ) : (
                <p>No costs recorded yet. An Admin will need to unlock this ticket to add them.</p>
              )}
            </Callout>
          )}
        </TicketNoteDialog>
      )}

      {secondary && (
        <TicketNoteDialog
          open={dialog === 'secondary'}
          onOpenChange={(open) => setDialog(open ? 'secondary' : null)}
          title={`${secondary.label} ${rep}?`}
          description="The ticket goes back to In progress. Ticked steps and saved notes stay."
          fieldLabel="What needs fixing?"
          requiredMessage="Say what needs fixing."
          minLength={5}
          confirmLabel={secondary.label}
          key={`back-${ticket.updatedAt}:${keptFor(secondary.to)?.n ?? 0}`}
          kept={keptFor(secondary.to)}
          onSubmit={(note) => changeStatus(secondary.to, { remarks: note.trim() })}
        />
      )}

      {cancel && (
        <TicketNoteDialog
          open={dialog === 'cancel'}
          onOpenChange={(open) => setDialog(open ? 'cancel' : null)}
          title={`Cancel ${rep}?`}
          fieldLabel="Cancellation reason"
          requiredMessage="Enter a reason for cancelling."
          confirmLabel={cancel.label}
          cancelLabel="Keep ticket"
          destructive
          key={`cancel-${keptFor(cancel.to)?.n ?? 0}`}
          kept={keptFor(cancel.to)}
          onSubmit={(reason) => changeStatus(cancel.to, { cancellationReason: reason.trim() })}
        />
      )}

      {primary?.kind === 'assign' && (
        <AssignMechanicDialog
          open={dialog === 'primary'}
          onOpenChange={(open) => setDialog(open ? 'primary' : null)}
          repairNumber={rep}
          garage={ticket.garage ?? ticket.garageLocation}
          status={ticket.status}
          onSubmit={assign}
        />
      )}

      {edits.session?.kind === 'mechanics' && (
        <AssignMechanicDialog
          key={edits.session.n}
          open={edits.session.open}
          onOpenChange={(open) => !open && edits.close()}
          repairNumber={rep}
          garage={edits.session.ticket.garage ?? edits.session.ticket.garageLocation}
          status={edits.session.ticket.status}
          current={edits.session.ticket.mechanics ?? []}
          needsReason={editNeedsReason(edits.session.ticket)}
          onSubmit={(ids, reason) => saveMechanics(edits.session!.ticket, ids, reason)}
        />
      )}

      {edits.session?.kind === 'details' && (
        <EditDetailsDialog
          key={edits.session.n}
          open={edits.session.open}
          onOpenChange={(open) => !open && edits.close()}
          ticket={edits.session.ticket}
          onSave={saveDetails}
        />
      )}

      {edits.session?.kind === 'dueDate' && (
        <DueDateDialog
          key={edits.session.n}
          open={edits.session.open}
          onOpenChange={(open) => !open && edits.close()}
          ticket={edits.session.ticket}
          onSave={(values) => saveDueDate(edits.session!.ticket, values)}
        />
      )}

      {edits.session?.kind === 'override' && (
        <StatusOverrideDialog
          key={edits.session.n}
          open={edits.session.open}
          onOpenChange={(open) => !open && edits.close()}
          ticket={edits.session.ticket}
          onSave={(values) => saveOverride(edits.session!.ticket, values)}
        />
      )}

      {edits.session?.kind === 'moveGarage' && (
        <MoveGarageDialog
          key={edits.session.n}
          open={edits.session.open}
          onOpenChange={(open) => !open && edits.close()}
          ticket={edits.session.ticket}
          onSave={(values) => saveMoveGarage(edits.session!.ticket, values)}
        />
      )}

      {(edits.session?.kind === 'addIssue' || edits.session?.kind === 'editIssue') && (
        <IssueEditDialog
          key={edits.session.n}
          open={edits.session.open}
          onOpenChange={(open) => !open && edits.close()}
          ticket={edits.session.ticket}
          issue={edits.session.ticket.issues?.find((i) => i.id === edits.session?.issueId)}
          onSave={(save) => saveIssue(edits.session!.ticket, edits.session!.issueId, save)}
        />
      )}

      {edits.session?.kind === 'checklist' &&
        (() => {
          const issueId = edits.session.issueId!;
          const openedIssue = edits.session.ticket.issues?.find((i) => i.id === issueId);
          if (!openedIssue) return null;
          return (
            <ChecklistEditDialog
              key={edits.session.n}
              open={edits.session.open}
              onOpenChange={(open) => !open && edits.close()}
              issue={openedIssue}
              latestSteps={ticket.issues?.find((i) => i.id === issueId)?.steps ?? []}
              onSave={(save) => saveChecklist(issueId, save)}
            />
          );
        })()}

      {edits.session?.kind === 'removeIssue' && (
        <TicketNoteDialog
          key={edits.session.n}
          open={edits.session.open}
          onOpenChange={(open) => !open && edits.close()}
          title="Remove this issue?"
          description={edits.session.detail}
          fieldLabel="Reason for the change"
          requiredMessage="Say why this closed ticket is being changed."
          minLength={5}
          confirmLabel="Remove issue"
          destructive
          onSubmit={(reason) => sendRemoval(edits.session!.ticket, edits.session!.issueId!, reason.trim())}
        />
      )}

      {primary?.kind === 'unlock' && (
        <TicketNoteDialog
          open={dialog === 'primary'}
          onOpenChange={(open) => setDialog(open ? 'primary' : null)}
          title={`Unlock ${rep}?`}
          description={UNLOCK_DESCRIPTION}
          fieldLabel="Reason"
          requiredMessage="Enter a reason for unlocking."
          confirmLabel="Unlock ticket"
          onSubmit={unlock}
        />
      )}
    </div>
  );
}
