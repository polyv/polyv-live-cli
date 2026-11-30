/**
 * @fileoverview Unit tests for the local calendar date helpers
 */
import { localDateDaysAgo, toLocalDateString } from './local-date';

describe('local calendar dates', () => {
  describe('toLocalDateString', () => {
    it('formats the local calendar date of a moment', () => {
      // Constructed from local components, so it is that calendar day in every time zone.
      expect(toLocalDateString(new Date(2026, 11, 1, 5, 30))).toBe('2026-12-01');
    });

    it('pads single-digit months and days', () => {
      expect(toLocalDateString(new Date(2026, 0, 5))).toBe('2026-01-05');
    });

    it('names the local day even when UTC is already on the next or the previous one', () => {
      // 00:30 local is still the previous day in UTC for every zone east of UTC, and
      // already the next day west of it; either way the local calendar is what is asked for.
      const local = new Date(2026, 5, 15, 0, 30);
      expect(toLocalDateString(local)).toBe('2026-06-15');

      const lateEvening = new Date(2026, 5, 15, 23, 30);
      expect(toLocalDateString(lateEvening)).toBe('2026-06-15');
    });
  });

  describe('localDateDaysAgo', () => {
    it('counts back across a month boundary', () => {
      expect(localDateDaysAgo(7, new Date(2026, 11, 1, 5, 30))).toBe('2026-11-24');
    });

    it('counts back across a year boundary in a leap year', () => {
      expect(localDateDaysAgo(1, new Date(2024, 2, 1))).toBe('2024-02-29');
    });

    it('gives the same day for zero', () => {
      expect(localDateDaysAgo(0, new Date(2026, 11, 1, 5, 30))).toBe('2026-12-01');
    });
  });
});
