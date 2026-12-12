import { describe, expect, it } from 'vitest';
import { normalizeDigits, parseBagsInput, parseTakaInputToPaisa } from '../src/components/inputParsers';

describe('Bangla input parsers', () => {
  it('normalises Bangla digits and commas', () => {
    expect(normalizeDigits('১২,৫০০')).toBe('12500');
  });

  it('parses taka input to paisa', () => {
    expect(parseTakaInputToPaisa('১২৫০')).toBe(125000);
    expect(parseTakaInputToPaisa('2500.50')).toBe(250050);
    expect(parseTakaInputToPaisa('abc')).toBeNull();
  });

  it('parses whole bag counts only', () => {
    expect(parseBagsInput('১০')).toBe(10);
    expect(parseBagsInput('10.5')).toBeNull();
  });
});
