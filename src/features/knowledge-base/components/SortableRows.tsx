import { useEffect, useId, useRef, type ClipboardEvent, type KeyboardEvent, type ReactNode } from 'react';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type Announcements, type DragEndEvent } from '@dnd-kit/core';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import { FormSection } from '../../../components/shared/FormSection';
import { DRAG_INSTRUCTIONS, overTracker, stepKeyAction } from '../../repair/lib/checklist';
import { pastedLines } from '../lib/rows';

export interface RowInputProps {
  id: string;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLInputElement>) => void;
}

interface SortableRowsProps {
  title: string;
  /** "step" or "part", for labels like "Remove step 2". */
  noun: string;
  ids: string[];
  max: number;
  /** Rows the list can't go below. */
  minRows: number;
  emptyText?: string;
  listError?: string;
  /** Adds rows with these first fields at `index`, focusing the last one. */
  onInsert: (index: number, texts: string[]) => void;
  onRemove: (index: number) => void;
  onMove: (from: number, to: number) => void;
  /** A paste of several lines: the first goes into the row itself. */
  onFill: (index: number, text: string) => void;
  /** The row's fields; spread `input` on its first one. */
  /** A row id to tint and scroll to once, such as a step just added from tickets. */
  highlightId?: string;
  children: (index: number, input: RowInputProps) => ReactNode;
}

const MODIFIERS = [restrictToVerticalAxis, restrictToParentElement];
const KEYBOARD_CODES = { start: ['Space'], cancel: ['Escape'], end: ['Space'] };

/**
 * The same rows as the ticket's Edit steps (spec 0044, AC-40): a drag handle with keyboard
 * reorder, Enter adds a row below, Backspace on an empty row removes it, and pasting several
 * lines splits them into rows.
 */
export function SortableRows({ title, noun, ids, max, minRows, emptyText, listError, onInsert, onRemove, onMove, onFill, highlightId, children }: SortableRowsProps) {
  const base = useId();
  const startRef = useRef(0);
  const overRef = useRef(overTracker());
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: KEYBOARD_CODES }),
  );
  const inputId = (index: number) => `${base}-${ids[index]}-input`;
  const full = ids.length >= max;
  const label = (index: number) => `${noun[0].toUpperCase()}${noun.slice(1)} ${index + 1}`;

  const focusLater = (id: string | undefined) => {
    if (id) requestAnimationFrame(() => document.getElementById(id)?.focus());
  };

  const inputProps = (index: number): RowInputProps => ({
    id: inputId(index),
    onKeyDown: (event) => {
      const action = stepKeyAction({
        key: event.key,
        value: event.currentTarget.value,
        repeat: event.repeat,
        composing: event.nativeEvent.isComposing || event.keyCode === 229,
        count: ids.length,
      });
      if (!action) return;
      event.preventDefault();
      if (action === 'add' && !full) onInsert(index + 1, ['']);
      if (action === 'remove' && ids.length > minRows) {
        const next = index > 0 ? inputId(index - 1) : ids.length > 1 ? inputId(1) : undefined;
        onRemove(index);
        focusLater(next);
      }
    },
    onPaste: (event) => {
      const lines = pastedLines(event.clipboardData.getData('text'));
      if (lines.length < 2) return;
      event.preventDefault();
      onFill(index, lines[0]);
      const rest = lines.slice(1, 1 + max - ids.length);
      if (rest.length) onInsert(index + 1, rest);
    },
  });

  const place = (id: string | number) => ids.indexOf(String(id)) + 1;
  const name = `${noun[0].toUpperCase()}${noun.slice(1)}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${noun} ${place(active.id)}.`,
    onDragOver: ({ over }) =>
      over && overRef.current.changed(over.id) ? `${name} ${startRef.current} is now at position ${place(over.id)}.` : undefined,
    onDragEnd: ({ over }) => (over ? `${name} ${startRef.current} dropped at position ${place(over.id)}.` : 'Moving cancelled.'),
    onDragCancel: () => 'Moving cancelled.',
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && over.id !== active.id) onMove(place(active.id) - 1, place(over.id) - 1);
  };

  return (
    <FormSection title={title}>
      {ids.length === 0 && emptyText && <p className="text-body text-muted-foreground">{emptyText}</p>}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={MODIFIERS}
        accessibility={{ announcements, screenReaderInstructions: { draggable: DRAG_INSTRUCTIONS } }}
        onDragStart={({ active }) => {
          startRef.current = place(active.id);
          overRef.current.begin(active.id);
        }}
        onDragEnd={onDragEnd}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol className="flex flex-col divide-y divide-divider">
            {ids.map((id, index) => (
              <SortableRow key={id} id={id} index={index} label={label(index)} highlight={id === highlightId}>
                <div className="min-w-0 flex-1">{children(index, inputProps(index))}</div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-touch"
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label={`Remove ${noun} ${index + 1}`}
                  disabled={ids.length <= minRows}
                  onClick={() => onRemove(index)}
                >
                  <X aria-hidden="true" />
                </Button>
              </SortableRow>
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      {listError && <FieldError errors={[{ message: listError }]} />}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={full} onClick={() => onInsert(ids.length, [''])}>
          <Plus aria-hidden="true" />
          Add {noun}
        </Button>
        <p className="text-caption text-muted-foreground tabular-nums">
          {ids.length} of {max}
        </p>
      </div>
    </FormSection>
  );
}

function SortableRow({ id, index, label, highlight, children }: { id: string; index: number; label: string; highlight: boolean; children: ReactNode }) {
  const nodeRef = useRef<HTMLLIElement | null>(null);
  useEffect(() => {
    if (highlight) nodeRef.current?.scrollIntoView({ block: 'center' });
  }, [highlight]);

  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={(node) => {
        nodeRef.current = node;
        setNodeRef(node);
      }}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('flex items-start gap-1 bg-card py-1', highlight && 'bg-draft-row', isDragging && 'relative z-10 rounded-lg shadow-pop')}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        className="flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Reorder ${label.toLowerCase()}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical aria-hidden="true" className="size-4" />
      </button>
      <span aria-hidden="true" className="w-6 shrink-0 pt-2.5 text-right tabular-nums text-body text-muted-strong">
        {index + 1}.
      </span>
      {children}
    </li>
  );
}
