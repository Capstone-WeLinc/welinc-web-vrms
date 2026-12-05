import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type SaveIntent = 'SAVE' | 'PUBLISH';

interface EditorActionsProps {
  /** Which save is running, so only its button spins. */
  saving: SaveIntent | null;
  /** "Publish" or "Publish v4"; null for editors without the publish right. */
  publishLabel: string | null;
  saveLabel: string;
  onCancel: () => void;
  onPreview: () => void;
  onSave: (intent: SaveIntent) => void;
  /** Everyone but admins has the bottom tab bar below 768px; the bar sits on top of it. */
  aboveTabBar: boolean;
}

// Narrower padding below 768px, so the buttons fit side by side at 375px.
const SIZE = 'min-w-0 flex-1 px-2 md:flex-none md:px-5 lg:h-10 lg:text-body';

function Actions({ saving, publishLabel, saveLabel, onCancel, onPreview, onSave, className }: Omit<EditorActionsProps, 'aboveTabBar'> & { className?: string }) {
  const busy = saving !== null;
  return (
    <div className={cn('flex gap-2 md:justify-end md:gap-3', className)}>
      <Button type="button" variant="ghost" size="touch" className={SIZE} disabled={busy} onClick={onCancel}>
        Cancel
      </Button>
      <Button type="button" variant="outline" size="touch" className={SIZE} disabled={busy} onClick={onPreview}>
        Preview
      </Button>
      <Button type="button" variant={publishLabel ? 'outline' : 'default'} size="touch" className={SIZE} disabled={busy} loading={saving === 'SAVE'} onClick={() => onSave('SAVE')}>
        {saveLabel}
      </Button>
      {publishLabel && (
        <Button type="button" size="touch" className={SIZE} disabled={busy} loading={saving === 'PUBLISH'} onClick={() => onSave('PUBLISH')}>
          {publishLabel}
        </Button>
      )}
    </div>
  );
}

/** A bar fixed to the bottom below 1024px, inline at the end of the form from 1024px (AC-41). */
export function EditorActions({ aboveTabBar, ...props }: EditorActionsProps) {
  return (
    <>
      <Actions {...props} className="hidden lg:flex" />
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-safe lg:hidden">
        <Actions {...props} className={cn('p-3 md:px-8', aboveTabBar && 'mb-16 md:mb-0')} />
      </div>
    </>
  );
}
