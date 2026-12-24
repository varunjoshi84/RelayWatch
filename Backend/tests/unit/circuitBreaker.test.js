const { evaluateCircuitState } = require('../../src/services/circuitBreaker');

describe('circuitBreaker', () => {
  const settings = { circuitCooldownSeconds: 60 };

  test('allows traffic when circuit is closed', () => {
    const res = evaluateCircuitState({ circuitState: 'closed' }, settings);
    expect(res.allowed).toBe(true);
    expect(res.state).toBe('closed');
  });

  test('blocks traffic when circuit is open and cooldown has not elapsed', () => {
    const openedRecently = new Date(Date.now() - 10_000);
    const res = evaluateCircuitState(
      { circuitState: 'open', circuitOpenedAt: openedRecently },
      settings
    );
    expect(res.allowed).toBe(false);
    expect(res.state).toBe('open');
    expect(res.retryAfterMs).toBeGreaterThan(0);
  });

  test('transitions to half-open when cooldown has elapsed', () => {
    const openedLongAgo = new Date(Date.now() - 90_000);
    const res = evaluateCircuitState(
      { circuitState: 'open', circuitOpenedAt: openedLongAgo },
      settings
    );
    expect(res.allowed).toBe(true);
    expect(res.state).toBe('half-open');
    expect(res.shouldTransitionToHalfOpen).toBe(true);
  });
});
