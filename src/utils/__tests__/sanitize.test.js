import { describe, it, expect } from 'vitest';
import { escapeHtml, sanitizeInput, isValidEmail, sanitizeCsvCell } from '../sanitize.js';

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
});
