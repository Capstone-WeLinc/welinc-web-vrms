import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Columns3, GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { ReportInfo } from '@/lib/api/reportsApi';
import { columnOrder, shownAfterMove, toggleColumn } from '../lib/reportQuery';

type Col = NonNullable<ReportInfo['columns']>[number];

function Row({ column, checked, last, money, onToggle }: { column: Col; checked: boolean; last: boolean; money: boolean; onToggle: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: column.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={`flex items-center gap-2 rounded-md px-1 py-1.5 ${isDragging ? 'bg-accent shadow-card' : ''}`}>
      <button type="button" ref={setActivatorNodeRef} {...listeners} {...attributes} aria-label={`Move ${column.label}`} className="cursor-grab rounded p-1 text-muted-strong outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <GripVertical aria-hidden="true" className="size-4" />
      </button>
      <label className="flex min-w-0 flex-1 items-center gap-2 text-body">
        <Checkbox checked={checked} disabled={checked && last} onCheckedChange={onToggle} />
        <span className="truncate">{column.label}</span>
        {money && <span className="rounded bg-muted px-1.5 text-small text-muted-strong">Costs</span>}
      </label>
    </li>
  );
}

interface Props {
  columns: Col[];
  /** The ids shown now, in order */
  shown: string[];
  onChange: (cols: string[] | null) => void;
}

// Spec 0041, AC-16: every column the caller may see, with a checkbox and a drag handle (keyboard too).
export function ColumnsPopover({ columns, shown, onChange }: Props) {
  const all = columns.map((c) => c.id);
  const defaults = columns.filter((c) => c.default).map((c) => c.id);
  const order = columnOrder(all, shown);
  const byId = new Map(columns.map((c) => [c.id, c]));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const commit = (next: string[]) => {
    const same = next.length === defaults.length && next.every((id, i) => id === defaults[i]);
    onChange(same ? null : next);
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    commit(shownAfterMove(arrayMove(order, order.indexOf(String(active.id)), order.indexOf(String(over.id))), shown));
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <Columns3 aria-hidden="true" />
          Columns
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-3">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-group font-semibold">Columns</h2>
          <span className="text-small text-muted-strong">
            {shown.length} of {all.length} shown
          </span>
        </div>
        <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]} onDragEnd={onDragEnd}>
          <SortableContext items={order} strategy={verticalListSortingStrategy}>
            <ul className="max-h-80 overflow-y-auto">
              {order.map((id) => {
                const column = byId.get(id)!;
                return <Row key={id} column={column} checked={shown.includes(id)} last={shown.length === 1} money={column.type === 'peso'} onToggle={() => commit(toggleColumn(shownAfterMove(order, shown), id, order))} />;
              })}
            </ul>
          </SortableContext>
        </DndContext>
        <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={() => onChange(null)} disabled={shown.join() === defaults.join()}>
          Reset to default
        </Button>
      </PopoverContent>
    </Popover>
  );
}
