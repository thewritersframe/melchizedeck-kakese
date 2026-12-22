/** Encode one CSV cell without allowing spreadsheet software to evaluate it as a formula. */
export function csvCell(value: string): string {
  const neutralized = /^\s*[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(neutralized) ? `"${neutralized.replace(/"/g, '""')}"` : neutralized;
}
