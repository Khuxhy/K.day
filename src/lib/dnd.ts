export const INTERNAL_TASK_MIME = 'application/x-kday-task';

/** Extract a clean filename/title from a macOS (`/`) or Windows (`\`) file path. */
export function filePathToTaskTitle(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return '';
  const parts = trimmed.split(/[/\\]/).filter(Boolean);
  return parts[parts.length - 1] ?? '';
}

/** Determine whether a drag event carries external files, URLs, or text (not an internal task). */
export function isExternalDragTypes(types: readonly string[]): boolean {
  if (types.includes(INTERNAL_TASK_MIME)) return false;
  return (
    types.includes('Files') ||
    types.includes('text/uri-list') ||
    types.includes('text/plain')
  );
}

/** Extract the first usable line from dropped `text/uri-list` or `text/plain`, skipping `#` comments. */
export function extractDroppedTextLine(rawText: string, maxLength = 200): string {
  const firstLine = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith('#'));
  return firstLine ? firstLine.slice(0, maxLength) : '';
}
