/** One filter shown as a chip that comes off with one press (`RemovableChips`). */
export interface RemovableChip {
  id: string;
  label: string;
  onRemove: () => void;
}
