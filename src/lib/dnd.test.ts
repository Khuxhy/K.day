import { describe, expect, it } from 'vitest';
import {
  INTERNAL_TASK_MIME,
  extractDroppedTextLine,
  filePathToTaskTitle,
  isExternalDragTypes,
} from './dnd';

describe('filePathToTaskTitle', () => {
  it('extracts filenames from macOS and Windows paths', () => {
    expect(filePathToTaskTitle('/Users/me/Documents/report.pdf')).toBe('report.pdf');
    expect(filePathToTaskTitle('C:\\Users\\me\\Desktop\\notes.txt')).toBe('notes.txt');
  });

  it('handles trailing slashes, spaces, unicode, and empty strings', () => {
    expect(filePathToTaskTitle('/Users/me/folder/')).toBe('folder');
    expect(filePathToTaskTitle('C:\\Docs\\My Resume (2026).pdf')).toBe('My Resume (2026).pdf');
    expect(filePathToTaskTitle('/tmp/猫.png')).toBe('猫.png');
    expect(filePathToTaskTitle('   ')).toBe('');
    expect(filePathToTaskTitle('///')).toBe('');
  });
});

describe('isExternalDragTypes', () => {
  it('rejects internal task drags even when text/plain is also present', () => {
    expect(isExternalDragTypes([INTERNAL_TASK_MIME, 'text/plain'])).toBe(false);
    expect(isExternalDragTypes([INTERNAL_TASK_MIME])).toBe(false);
  });

  it('accepts external files, URLs, and plain text', () => {
    expect(isExternalDragTypes(['Files'])).toBe(true);
    expect(isExternalDragTypes(['text/uri-list'])).toBe(true);
    expect(isExternalDragTypes(['text/plain'])).toBe(true);
    expect(isExternalDragTypes([])).toBe(false);
  });
});

describe('extractDroppedTextLine', () => {
  it('skips blank lines and uri-list comments', () => {
    expect(extractDroppedTextLine('\n# comment line\nhttps://example.com\nhttps://other.com')).toBe(
      'https://example.com',
    );
  });

  it('returns empty string for only whitespace or comments', () => {
    expect(extractDroppedTextLine('  \r\n# just a comment\n  ')).toBe('');
  });

  it('clamps overly long lines to maxLength', () => {
    const long = 'a'.repeat(250);
    expect(extractDroppedTextLine(long, 200)).toHaveLength(200);
  });
});
