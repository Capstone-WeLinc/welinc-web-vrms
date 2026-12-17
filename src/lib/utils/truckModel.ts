/**
 * "Make Model" as people read it. VMMS often starts the model with the make ("Isuzu Forward FRR"),
 * so joining the two, or a label joined earlier, repeats it: "Isuzu Isuzu Forward FRR" reads as
 * "Isuzu Forward FRR". For display only: a guide's saved label keeps its make and model parts.
 */
export function truckModelText(...parts: (string | null | undefined)[]): string {
  const text = parts.map((part) => part?.trim()).filter(Boolean).join(' ');
  return text.replace(/^(\S+(?: \S+)?) \1(?= |$)/i, '$1');
}
