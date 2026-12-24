// Export untrusted text as literal spreadsheet cells. Keep signed decimals
// numeric so coordinates and prices still round-trip through the importer.
export function csvCell(value: string): string {
  const text = value.replace(/[\r\n\t]+/g, " ").trim();
  const literal =
    /^[=+@\-＝＋＠－]/u.test(text) && !/^[+-]?\d+(?:\.\d+)?$/.test(text) ? "'" + text : text;
  return /[",]/.test(literal) ? `"${literal.replace(/"/g, '""')}"` : literal;
}
