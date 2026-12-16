import { useId, useState, type ComponentProps, type KeyboardEvent } from 'react';
import { Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { LookupOption } from '../../../lib/api/vrmsConfigApi';
import { matchingParts, notInPartsList, pickedPart, typedPart, type PartName } from '../lib/partPicker';

type PartNameInputProps = Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'role'> & {
  value: PartName;
  /** The active Parts list; null while loading or when it failed, and the field is plain text. */
  parts: LookupOption[] | null;
  onValueChange: (value: PartName) => void;
};

/**
 * Spec 0051, AC-13: a part name with the Parts list under it. A text input, not the button style
 * `Combobox`, so text that is not on the list stays as typed without another step.
 */
export function PartNameInput({ value, parts, onValueChange, className, 'aria-describedby': describedBy, ...props }: PartNameInputProps) {
  const listId = useId();
  const noteId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = parts ? matchingParts(parts, value.text) : [];
  const showList = open && matches.length > 0;
  const notListed = notInPartsList(parts, value);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  const pick = (option: LookupOption) => {
    onValueChange(pickedPart(option));
    close();
  };
  const move = (next: number) => {
    setActive(next);
    document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (matches.length === 0) return;
      event.preventDefault();
      if (!showList) {
        setOpen(true);
        setActive(0);
        return;
      }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      move(active < 0 ? (step === 1 ? 0 : matches.length - 1) : (active + step + matches.length) % matches.length);
    } else if (event.key === 'Enter' && showList && active >= 0) {
      // Enter picks only a row the person moved to; otherwise the typed text stands
      event.preventDefault();
      pick(matches[active]);
    }
  };

  return (
    <Popover open={showList} onOpenChange={(next) => !next && close()}>
      <PopoverAnchor asChild>
        <Input
          {...props}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={showList ? listId : undefined}
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          aria-describedby={[describedBy, notListed && noteId].filter(Boolean).join(' ') || undefined}
          autoComplete="off"
          value={value.text}
          className={className}
          onChange={(event) => {
            onValueChange(typedPart(parts, event.target.value));
            setOpen(true);
            setActive(-1);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={onKeyDown}
          onBlur={(event) => {
            close();
            props.onBlur?.(event);
          }}
        />
      </PopoverAnchor>
      {notListed && (
        <p id={noteId} className="text-caption text-muted-foreground">
          Not in the parts list
        </p>
      )}
      <PopoverContent
        align="start"
        className="max-h-60 w-(--radix-popover-trigger-width) min-w-56 overflow-y-auto p-1"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          // A click back in the field keeps its own list open
          if (event.target instanceof Element && event.target.getAttribute('aria-controls') === listId) event.preventDefault();
        }}
      >
        <ul id={listId} role="listbox" aria-label="Parts list">
          {matches.map((option, index) => (
            <li
              key={option.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // Keeps the focus in the input, so its blur doesn't close the list before the click
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => setActive(index)}
              onClick={() => pick(option)}
              className={cn(
                'flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-body md:min-h-8',
                index === active && 'bg-accent text-accent-foreground',
              )}
            >
              <span className="min-w-0 flex-1 wrap-anywhere">{option.name}</span>
              {option.id === value.partId && <Check aria-hidden="true" className="size-4 shrink-0" />}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
