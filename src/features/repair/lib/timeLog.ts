/** Spec 0039, AC-31: "1 h 05 m", "35 m", "4 h" (screens say hours and minutes, never decimals). */
export function formatLogged(seconds: number): string {
  const total = Math.max(0, Math.round(seconds / 60));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} m`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')} m`;
}
