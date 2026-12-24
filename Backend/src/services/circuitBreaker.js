function evaluateCircuitState(endpoint, settings, now = new Date()) {
  if (endpoint.circuitState === 'closed') {
    return { allowed: true, state: 'closed', shouldTransitionToHalfOpen: false };
  }

  if (endpoint.circuitState === 'half-open') {
    return { allowed: true, state: 'half-open', shouldTransitionToHalfOpen: false };
  }

  // State is 'open': check if cooldown has elapsed
  const openedAt = endpoint.circuitOpenedAt ? new Date(endpoint.circuitOpenedAt).getTime() : 0;
  const cooldownMs = (settings.circuitCooldownSeconds || 60) * 1000;
  if (now.getTime() - openedAt >= cooldownMs) {
    return { allowed: true, state: 'half-open', shouldTransitionToHalfOpen: true };
  }

  const remainingMs = Math.max(1000, cooldownMs - (now.getTime() - openedAt));
  return {
    allowed: false,
    state: 'open',
    retryAfterMs: remainingMs,
    shouldTransitionToHalfOpen: false,
  };
}

async function recordDeliverySuccess(endpoint) {
  endpoint.circuitState = 'closed';
  endpoint.consecutiveFailures = 0;
  endpoint.circuitOpenedAt = null;
  endpoint.lastError = null;
  await endpoint.save();
}

async function recordDeliveryFailure(endpoint, errorLabel, settings) {
  endpoint.consecutiveFailures += 1;
  endpoint.lastError = errorLabel;

  const threshold = settings.failuresBeforeCircuitOpens || 5;
  if (endpoint.circuitState === 'half-open' || endpoint.consecutiveFailures >= threshold) {
    endpoint.circuitState = 'open';
    endpoint.circuitOpenedAt = new Date();
  }
  await endpoint.save();
  return endpoint;
}

module.exports = {
  evaluateCircuitState,
  recordDeliverySuccess,
  recordDeliveryFailure,
};
