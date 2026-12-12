import { ChevronDown, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

interface Props {
  /** A saved report is open: Save becomes a menu */
  saved: boolean;
  canEdit: boolean;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  onSaveChanges: () => void;
  onDiscard: () => void;
}

/**
 * Save for a ready made report. For a saved one with nothing changed, Save as new only; once something
 * changed, a menu with Save changes (when you may edit it), Save as new and Discard changes.
 */
export function SaveMenu({ saved, canEdit, dirty, saving, onSave, onSaveChanges, onDiscard }: Props) {
  if (!saved || !dirty) {
    return (
      <Button variant="outline" onClick={onSave} disabled={saving}>
        <FileText aria-hidden="true" />
        {saved ? 'Save as new' : 'Save'}
      </Button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={saving}>
          <FileText aria-hidden="true" />
          Save
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canEdit && <DropdownMenuItem onSelect={onSaveChanges}>Save changes</DropdownMenuItem>}
        <DropdownMenuItem onSelect={onSave}>Save as new</DropdownMenuItem>
        <DropdownMenuItem onSelect={onDiscard}>Discard changes</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
