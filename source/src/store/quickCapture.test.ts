import { describe, expect, it } from 'vitest';
import { parseQuickCapture } from './store';

describe('parseQuickCapture', () => {
  it('extracts a title with no date word', () => {
    expect(parseQuickCapture('Finish proposal')).toEqual({ title: 'Finish proposal', date: null });
  });

  it('parses "today" and strips it from the title', () => {
    const { title, date } = parseQuickCapture('Finish proposal today');
    expect(title).toBe('Finish proposal');
    expect(date).not.toBeNull();
  });

  it('parses "tomorrow" and strips it from the title', () => {
    const { title, date } = parseQuickCapture('Finish proposal tomorrow');
    expect(title).toBe('Finish proposal');
    expect(date).not.toBeNull();
  });

  it('collapses double spaces left behind by stripping', () => {
    const { title } = parseQuickCapture('Call  today  client');
    expect(title).not.toMatch(/\s{2,}/);
  });
});
