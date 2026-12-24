function computeRetryDelayMs(attemptNumber, firstRetryDelaySeconds = 2, addJitter = true) {
  // attemptNumber 1 is the first delivery (immediate).
  // attemptNumber 2 waits firstRetryDelaySeconds * 2^0, attempt 3 waits * 2^1, etc.
  if (attemptNumber <= 1) return 0;
  const exponent = attemptNumber - 2;
  const baseSeconds = firstRetryDelaySeconds * Math.pow(2, exponent);
  const baseMs = baseSeconds * 1000;
  if (!addJitter) return baseMs;
  // Equal jitter: 75% to 125% of base delay to prevent thundering herd
  const jitterFactor = 0.75 + Math.random() * 0.5;
  return Math.round(baseMs * jitterFactor);
}

function buildRetrySchedule(maxAttempts = 5, firstRetryDelaySeconds = 2) {
  const schedule = [];
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (attempt === 1) {
      schedule.push({ attempt, label: 'immediately', delaySeconds: 0 });
    } else {
      const delaySeconds = firstRetryDelaySeconds * Math.pow(2, attempt - 2);
      schedule.push({ attempt, label: `after ${delaySeconds} s`, delaySeconds });
    }
  }
  return schedule;
}

module.exports = { computeRetryDelayMs, buildRetrySchedule };
