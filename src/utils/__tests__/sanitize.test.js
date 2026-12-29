import { describe, it, expect } from 'vitest';
import {
  escapeHtml,
  sanitizeInput,
  isValidEmail,
  sanitizeCsvCell,
  normalizeSafeExternalUrl,
  detectResourceKind,
  sanitizeTopicResources,
} from '../sanitize.js';

describe('sanitize utilities', () => {
  it('preserves numeric 0 and handles null/undefined in escapeHtml', () => {
    expect(escapeHtml(0)).toBe('0');
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
  });

  it('neutralizes spreadsheet formula injection in sanitizeCsvCell', () => {
    expect(sanitizeCsvCell('=CMD()')).toBe('"\'=CMD()"');
    expect(sanitizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(sanitizeCsvCell('-2+3')).toBe('"\'-2+3"');
    expect(sanitizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    expect(sanitizeCsvCell('hello "world"')).toBe('"hello ""world"""');
    expect(sanitizeCsvCell(null)).toBe('""');
  });

  it('sanitizes basic XSS vectors in sanitizeInput', () => {
    expect(sanitizeInput('<b>hi</b>')).toBe('bhi/b');
    expect(sanitizeInput('javascript:alert(1)')).toBe('alert(1)');
  });

  it('validates email format properly', () => {
    expect(isValidEmail('student@university.edu')).toBe(true);
    expect(isValidEmail('not-an-email')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('allows only http/https URLs in normalizeSafeExternalUrl', () => {
    expect(normalizeSafeExternalUrl('https://youtube.com/watch?v=abc')).toBe(
      'https://youtube.com/watch?v=abc'
    );
    expect(normalizeSafeExternalUrl('  http://example.edu/notes.pdf  ')).toBe(
      'http://example.edu/notes.pdf'
    );
    expect(normalizeSafeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeSafeExternalUrl('data:text/html,hi')).toBeNull();
    expect(normalizeSafeExternalUrl('ftp://files.example.com/a')).toBeNull();
    expect(normalizeSafeExternalUrl('not a url')).toBeNull();
    expect(normalizeSafeExternalUrl('')).toBeNull();
  });

  it('detects external resource kinds accurately', () => {
    expect(detectResourceKind('https://youtu.be/xyz')).toBe('youtube');
    expect(detectResourceKind('https://www.youtube.com/watch?v=123')).toBe('youtube');
    expect(detectResourceKind('https://drive.google.com/file/d/1')).toBe('drive');
    expect(detectResourceKind('https://github.com/org/repo')).toBe('github');
    expect(detectResourceKind('https://uni.edu/slides/lec1.pdf')).toBe('pdf');
    expect(detectResourceKind('https://developer.mozilla.org/en-US/')).toBe('link');
  });

  it('sanitizes and caps topic resources array safely', () => {
    const cleaned = sanitizeTopicResources([
      { id: '1', title: '<b>Lecture 1</b>', url: 'https://youtu.be/abc' },
      { id: 'bad', title: 'XSS', url: 'javascript:alert(1)' },
      { title: '', url: 'https://github.com/mihwar/core' },
    ]);
    expect(cleaned).toHaveLength(2);
    expect(cleaned[0]).toEqual({
      id: '1',
      title: 'bLecture 1/b',
      url: 'https://youtu.be/abc',
      kind: 'youtube',
    });
    expect(cleaned[1].kind).toBe('github');
    expect(cleaned[1].title).toBe('github.com');

    const overflow = Array.from({ length: 20 }, (_, i) => ({
      id: `r${i}`,
      title: `Ref ${i}`,
      url: `https://example.com/${i}`,
    }));
    expect(sanitizeTopicResources(overflow)).toHaveLength(15);
  });
});
