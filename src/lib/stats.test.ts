import { describe, expect, it } from 'vitest';
import { dailyAverages, quantile, rollingMean, tirBuckets, type DayAverage } from './stats';
import type { Reading } from './glucose';

const reading = (d: Date, mmol: number): Reading => ({ id: d.getTime().toString(36), time: d, mmol, unit: 'mmol/L', context: '', note: '', updated: 1, deleted: null });

describe('dailyAverages', () => {
  const from = new Date(2026, 9, 10);
  const to = new Date(2026, 9, 14);
  const readings = [
    reading(new Date(2026, 9, 9, 23, 30), 12),
    reading(new Date(2026, 9, 10, 8), 5),
    reading(new Date(2026, 9, 10, 20), 7),
    reading(new Date(2026, 9, 12, 7, 15), 6.5),
    reading(new Date(2026, 9, 14, 0, 5), 9),
  ];

  it('gives one entry per day of the span, oldest first', () => {
    const days = dailyAverages(readings, from, to);
    expect(days.map((d) => d.start.getDate())).toEqual([10, 11, 12, 13]);
  });

  it('averages each day and tracks its count and spread', () => {
    const [first, , third] = dailyAverages(readings, from, to);
    expect(first.mean).toBe(6);
    expect(first.count).toBe(2);
    expect(first.min).toBe(5);
    expect(first.max).toBe(7);
    expect(third.mean).toBe(6.5);
    expect(third.count).toBe(1);
  });

  it('leaves days without readings empty', () => {
    const days = dailyAverages(readings, from, to);
    expect(days[1]).toEqual({ start: new Date(2026, 9, 11), mean: null, count: 0, min: null, max: null });
    expect(days[3].mean).toBeNull();
  });

  it('ignores readings outside the span', () => {
    const days = dailyAverages(readings, from, to);
    expect(days.reduce((n, d) => n + d.count, 0)).toBe(3);
  });

  it('starts from the beginning of the first day', () => {
    const days = dailyAverages(readings, new Date(2026, 9, 10, 15), new Date(2026, 9, 11));
    expect(days).toHaveLength(1);
    expect(days[0].start.getTime()).toBe(new Date(2026, 9, 10).getTime());
    expect(days[0].count).toBe(2);
  });
});

describe('rollingMean', () => {
  const day = (mean: number | null): DayAverage => ({ start: new Date(2026, 9, 10), mean, count: mean === null ? 0 : 1, min: mean, max: mean });

  it('averages the days around each day, each day weighing the same', () => {
    const out = rollingMean([4, 6, 8, 10, 12].map(day), 3, 2);
    expect(out).toEqual([5, 6, 8, 10, 11]);
  });

  it('gives nothing to someone testing twice a week over a 7-day window', () => {
    const days = Array.from({ length: 28 }, (_, i) => day(i % 7 === 0 || i % 7 === 3 ? 7 : null));
    expect(rollingMean(days, 7).every((v) => v === null)).toBe(true);
    expect(rollingMean(days, 14).some((v) => v !== null)).toBe(true);
  });

  it('skips empty days and needs enough days with readings', () => {
    const out = rollingMean([day(4), day(null), day(null), day(8), day(10)], 3, 2);
    expect(out).toEqual([null, null, null, 9, 9]);
  });
});

describe('quantile', () => {
  it('interpolates between the nearest values', () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([4, 1, 3, 2, 5], 0.25)).toBe(2);
    expect(quantile([10, 20], 0.75)).toBe(17.5);
  });

  it('is null without values', () => {
    expect(quantile([], 0.5)).toBeNull();
  });
});

describe('tirBuckets', () => {
  const targets = { low: 3.9, high: 10 };

  it('splits into calendar months, the first starting where the span does', () => {
    const readings = [reading(new Date(2026, 0, 20, 8), 6), reading(new Date(2026, 1, 3, 8), 12), reading(new Date(2026, 2, 31, 8), 3)];
    const buckets = tirBuckets(readings, targets, 'mmol/L', new Date(2026, 0, 15), new Date(2026, 3, 1), 'month');
    expect(buckets.map((b) => [b.start.getMonth(), b.start.getDate()])).toEqual([
      [0, 15],
      [1, 1],
      [2, 1],
    ]);
    expect(buckets.map((b) => b.counts)).toEqual([
      { low: 0, inRange: 1, high: 0 },
      { low: 0, inRange: 0, high: 1 },
      { low: 1, inRange: 0, high: 0 },
    ]);
  });
});
