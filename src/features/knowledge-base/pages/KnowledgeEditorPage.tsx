import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '../../../components/layout/PageHeader';
import { BackLink } from '../../../components/shared/BackLink';
import { Callout } from '../../../components/shared/Callout';
import { confirm } from '../../../components/shared/confirm/confirm';
import { RecordNotFound } from '../../../components/shared/RecordNotFound';
import { ErrorState } from '../../../components/shared/ErrorState';
import { FormAlert } from '../../../components/shared/FormAlert';
import { useToast } from '../../../context/toast';
import { useHasTabBar } from '../../../components/layout/useNavSections';
import { useLeaveGuard } from '../../../hooks/useLeaveGuard';
import { getApiErrorMessage, getConflictCode, getFieldName } from '../../../lib/api/errors';
import {
  createEntry,
  getDraft,
  publishEntry,
  saveDraft,
  updateEntry,
  type EntryDraft,
  type IssueCategory,
  type KnowledgeEntryDetail,
} from '../../../lib/api/knowledgeApi';
import { getComponents } from '../../../lib/api/knowledgeLookupsApi';
import { useCan, useModuleOn } from '../../../lib/permissions/usePermissions';
import { AppliesToSection } from '../components/AppliesToSection';
import { DraftSources } from '../components/DraftSources';
import { EditorActions, type SaveIntent } from '../components/EditorActions';
import { PartsSection, StepsSection } from '../components/EntryRowSections';
import { PreviewSheet } from '../components/PreviewSheet';
import { PublishDialog } from '../components/PublishDialog';
import { useLoad } from '../hooks/useLoad';
import { EntryDetailSkeleton } from '../components/EntryDetailSkeleton';
import { LinkIssuesSection } from '../components/LinkIssuesSection';
import { BasicsSection, LooksLikeSection, SafetySection } from '../components/EntryFormSections';
import { useCategories, useEntry } from '../hooks/useKnowledgeData';
import { FROM_SUGGESTIONS, originDefaults, readOrigin, type EditorOrigin } from '../lib/editorOrigin';
import {
  entryFormSchema,
  entryToForm,
  toEntryFields,
  type EntryFormInput,
  type EntryFormValues,
} from '../lib/entryFormSchema';

const resolver = zodResolver(entryFormSchema);
const SAVE_FAILED = 'Couldn’t save the guide. Check your connection and try again.';
const fetchDraft = (id: string) => getDraft(id);

interface EntryEditorProps {
  /** Null for a new entry. */
  entry: KnowledgeEntryDetail | null;
  /** The published guide's open draft of the next version, if any. */
  draft: EntryDraft | null;
  categories: IssueCategory[];
  /** Refetches the entry; the editor remounts on the fresh copy (AC-20). */
  onReload: () => void;
  /** A new entry started from a suggestion group or a mechanic's suggestion (AC-33, AC-35). */
  origin: EditorOrigin | null;
  /** Opened from Suggestions, but the group is gone (a reload). */
  originLost: boolean;
}

function EntryEditor({ entry, draft, categories, onReload, origin, originLost }: EntryEditorProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const isNew = entry === null;
  const hasTabBar = useHasTabBar();

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { isDirty },
  } = useForm<EntryFormInput, unknown, EntryFormValues>({
    resolver,
    defaultValues: entry ? entryToForm(draft?.content ?? entry) : originDefaults(origin, categories),
    mode: 'onTouched',
  });

  const [saving, setSaving] = useState<SaveIntent | null>(null);
  // The route already requires knowledge.edit; publishing needs both (AC-44).
  const canPublish = useCan('knowledge.publish');
  const aiOn = useModuleOn('ai');
  const components = useLoad('components', getComponents, '');
  const [previewing, setPreviewing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  // A published guide is edited through its draft; a never published one in place (AC-25).
  const published = entry?.version != null;
  const nextVersion = published ? (entry.version ?? 0) + 1 : null;
  // The 409 lock: moves on with every save, so a failed publish can be retried.
  const lockRef = useRef(published ? draft?.updatedAt : entry?.updatedAt);
  const savedIdRef = useRef(entry?.id ?? null);
  const group = origin?.kind === 'group' ? origin : null;
  const [linkIds, setLinkIds] = useState(() => new Set(group?.issueIds ?? []));
  const [stale, setStale] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const savingRef = useRef(false);
  const submittedRef = useRef(false);
  const alertRef = useRef<HTMLDivElement>(null);

  useLeaveGuard({
    isDirty,
    submittedRef,
    savingRef,
    title: 'Discard your changes?',
    description: 'What you entered on this entry will be lost.',
  });

  useEffect(() => {
    if (stale || failure) alertRef.current?.focus();
  }, [stale, failure]);

  const leaveTo = entry ? `/knowledge-base/${entry.id}` : '/knowledge-base';

  /** Saves what is typed, then publishes it when asked. `note` is the What changed note. */
  const save = (intent: SaveIntent, note?: string) =>
    void handleSubmit(
      async (values) => {
        if (savingRef.current) return;
        savingRef.current = true;
        setSaving(intent);
        setFailure(null);
        setStale(false);
        setNoteError(null);
        try {
          const fields = toEntryFields(values);
          const publish = intent === 'PUBLISH';
          let id = savedIdRef.current;
          let message = publish ? 'Guide published' : published ? 'Draft saved' : 'Guide saved';
          if (!id) {
            const result = await createEntry({
              ...fields,
              publish,
              ...(group ? { linkIssueIds: [...linkIds] } : {}),
              ...(origin?.kind === 'suggestion' ? { suggestionId: origin.suggestionId } : {}),
            });
            id = result.entry.id;
            // AC-33: "Linked 11 of 12 issues. 1 was skipped."
            if (group && linkIds.size > 0) {
              const total = result.linked + result.skipped;
              message = `${message}. Linked ${result.linked} of ${total} ${total === 1 ? 'issue' : 'issues'}.`;
              if (result.skipped > 0) message += ` ${result.skipped} ${result.skipped === 1 ? 'was' : 'were'} skipped.`;
            }
          } else {
            lockRef.current = published
              ? (await saveDraft(id, fields, draft?.baseVersion ?? entry!.version!, lockRef.current)).updatedAt
              : (await updateEntry(id, fields, lockRef.current!)).updatedAt;
            if (publish) {
              const result = await publishEntry(id, lockRef.current, note || undefined);
              message = `Version ${result.version} published`;
            }
          }
          submittedRef.current = true;
          showToast(message, 'success');
          navigate(`/knowledge-base/${id}`, { replace: true });
        } catch (err) {
          savingRef.current = false;
          setSaving(null);
          const code = getConflictCode(err);
          if (getFieldName(err) === 'note') {
            setNoteError(getApiErrorMessage(err, 'Say what changed.'));
            return;
          }
          setPublishing(false);
          if (code === 'DUPLICATE_NAME') {
            setError('name', { type: 'server', message: getApiErrorMessage(err, 'A guide with this name already exists.') }, { shouldFocus: true });
          } else if (code === 'STALE') {
            setStale(true);
          } else {
            const message = getApiErrorMessage(err, SAVE_FAILED);
            setFailure(message);
            showToast(message, 'error');
          }
        }
      },
      () => setPublishing(false),
    )();

  // An existing guide asks what changed first; a new one publishes at once.
  const act = (intent: SaveIntent) => (intent === 'PUBLISH' && !isNew ? setPublishing(true) : save(intent));

  const reload = async () => {
    const ok = await confirm({
      title: 'Reload this guide?',
      description: 'You’ll see their changes, and what you typed here will be lost.',
      confirmText: 'Reload',
      cancelText: 'Keep my changes',
      tone: 'destructive',
    });
    if (ok) {
      submittedRef.current = true;
      onReload();
    }
  };

  return (
    <div className="pb-action-bar lg:pb-0">
      <BackLink to={leaveTo} label={entry ? entry.name : 'Knowledge base'} />
      <PageHeader
        title={isNew ? 'New guide' : published ? 'Edit draft' : 'Edit guide'}
        context={
          published
            ? `Draft of v${nextVersion}, from v${draft?.baseVersion ?? entry.version}`
            : 'Mechanics see it once it is published.'
        }
      />

      {originLost && (
        <Callout tone="info" className="mb-4">
          The suggestion group was lost. Open it again from Suggestions to link its issues.
        </Callout>
      )}

      <form
        noValidate
        aria-label={isNew ? 'New guide' : 'Edit guide'}
        onSubmit={(e) => {
          e.preventDefault();
          save('SAVE');
        }}
        className="flex flex-col gap-4 xl:grid xl:grid-cols-3 xl:items-start [&_:is(button,input,textarea)]:scroll-mt-24 [&_:is(button,input,textarea)]:scroll-mb-action-bar"
      >
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-2">
          <BasicsSection
            control={control}
            categories={categories}
            components={components.data}
            onSystemChange={() => setValue('componentId', '', { shouldDirty: true })}
          />
          <SafetySection control={control} />
          <StepsSection control={control} setValue={setValue} highlight={draft?.highlightStep} />
          <PartsSection control={control} setValue={setValue} />
          <LooksLikeSection control={control} />
          <AppliesToSection control={control} setValue={setValue} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {aiOn && entry && !published && <DraftSources entryId={entry.id} />}
          {group && (
            <LinkIssuesSection
              issues={group.issues}
              checked={linkIds}
              onToggle={(issueId, on) =>
                setLinkIds((ids) => {
                  const next = new Set(ids);
                  if (on) next.add(issueId);
                  else next.delete(issueId);
                  return next;
                })
              }
            />
          )}
        </div>

        {(stale || failure) && (
          <div ref={alertRef} tabIndex={-1} className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring xl:col-span-3">
            {stale ? (
              <FormAlert
                message="Someone else changed this guide. Reload to see their changes."
                action={
                  <Button type="button" variant="outline" size="sm" onClick={() => void reload()}>
                    <RotateCw aria-hidden="true" />
                    Reload
                  </Button>
                }
              />
            ) : (
              <FormAlert message={failure ?? SAVE_FAILED} />
            )}
          </div>
        )}

        <div className="xl:col-span-3">
          <EditorActions
            saving={saving}
            saveLabel={published || isNew ? 'Save draft' : 'Save'}
            publishLabel={canPublish ? (nextVersion ? `Publish v${nextVersion}` : 'Publish') : null}
            aboveTabBar={hasTabBar}
            onCancel={() => navigate(leaveTo)}
            onPreview={() => setPreviewing(true)}
            onSave={act}
          />
        </div>
      </form>
      <PreviewSheet control={control} open={previewing} onOpenChange={setPreviewing} />
      <PublishDialog
        open={publishing}
        onOpenChange={(open) => {
          setPublishing(open);
          setNoteError(null);
        }}
        title={nextVersion ? `Publish v${nextVersion}?` : 'Publish this guide?'}
        error={noteError}
        saving={saving === 'PUBLISH'}
        onPublish={(note) => save('PUBLISH', note)}
      />
    </div>
  );
}

/** The categories the picker offers: active ones, plus the entry's own when it is inactive. */
function pickerCategories(active: IssueCategory[], entry: KnowledgeEntryDetail | null): IssueCategory[] {
  if (!entry || active.some((c) => c.id === entry.category.id)) return active;
  return [
    ...active,
    { id: entry.category.id, name: entry.category.name, isActive: false, description: null, fixHours: null, sortOrder: 0, entryCount: 0, updatedAt: '' },
  ];
}

/** /knowledge-base/new and /knowledge-base/:entryId/edit (spec 0007, AC-17 to AC-21). */
export function KnowledgeEditorPage() {
  const { entryId } = useParams<{ entryId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const categories = useCategories();
  const entry = useEntry(entryId ?? null);
  const draft = useLoad(entry.data?.version != null ? entry.data.id : null, fetchDraft, 'The draft didn’t load.');
  const isNew = !entryId;
  const draftPending = entry.data?.version != null && draft.state !== 'ready';

  // Kept in memory and stripped from history, so a reload can't link a stale group (AC-33).
  const [origin] = useState(() => (isNew ? readOrigin(location.state) : null));
  const hasState = location.state != null;
  useEffect(() => {
    if (origin && hasState) navigate({ search: `?from=${FROM_SUGGESTIONS}` }, { replace: true, state: null });
  }, [origin, hasState, navigate]);
  const originLost = isNew && !origin && searchParams.get('from') === FROM_SUGGESTIONS;

  const failed = categories.state === 'error' || (!isNew && (entry.state === 'error' || draft.state === 'error'));
  if (failed) {
    const notFound = !isNew && (entry.errorCode === 404 || entry.errorCode === 400);
    return (
      <div>
        <BackLink to="/knowledge-base" label="Knowledge base" />
        <PageHeader title={isNew ? 'New guide' : 'Edit guide'} />
        {notFound ? (
            <RecordNotFound
              scenes="drawer"
              title="This guide isn’t available."
              action={
                <Button asChild variant="outline">
                  <Link to="/knowledge-base">Back to the knowledge base</Link>
                </Button>
              }
            />
          ) : (
            <ErrorState
              kind="page"
              reassure={false}
              title="Couldn’t open the editor."
              message={categories.errorMessage ?? entry.errorMessage ?? draft.errorMessage ?? SAVE_FAILED}
              onRetry={() => {
                categories.retry();
                entry.retry();
                draft.retry();
              }}
              retryText="Retry"
            />
          )}
      </div>
    );
  }

  if (categories.state !== 'ready' || (!isNew && (entry.state !== 'ready' || draftPending))) return <EntryDetailSkeleton />;

  const loaded = isNew ? null : entry.data;
  return (
    <EntryEditor
      key={loaded ? `${loaded.id}:${loaded.updatedAt}:${draft.data?.updatedAt ?? ''}` : 'new'}
      entry={loaded}
      draft={draft.data}
      categories={pickerCategories(categories.data ?? [], loaded)}
      onReload={() => {
        entry.retry();
        draft.retry();
      }}
      origin={origin}
      originLost={originLost}
    />
  );
}
