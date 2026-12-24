const { computeRetryDelayMs, buildRetrySchedule } = require('../../src/services/retryPolicy');

describe('retryPolicy', () => {
  test('attempt 1 is immediate (0 ms)', () => {
    expect(computeRetryDelayMs(1, 2, false)).toBe(0);
  });

  test('computes exponential backoff without jitter', () => {
    expect(computeRetryDelayMs(2, 2, false)).toBe(2000);
    expect(computeRetryDelayMs(3, 2, false)).toBe(4000);
    expect(computeRetryDelayMs(4, 2, false)).toBe(8000);
    expect(computeRetryDelayMs(5, 2, false)).toBe(16000);
  });

  test('adds bounded jitter between 75% and 125%', () => {
    for (let i = 0; i < 20; i += 1) {
      const delay = computeRetryDelayMs(3, 2, true);
      expect(delay).toBeGreaterThanOrEqual(3000);
      expect(delay).toBeLessThanOrEqual(5000);
    }
  });

  test('builds human-readable retry schedule', () => {
    const schedule = buildRetrySchedule(5, 2);
    expect(schedule).toHaveLength(5);
    expect(schedule[0].label).toBe('immediately');
    expect(schedule[1].label).toBe('after 2 s');
    expect(schedule[4].label).toBe('after 16 s');
  });
});
