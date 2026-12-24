import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import HourlyBarChart from '../components/common/HourlyBarChart';
import HorizontalBarList from '../components/common/HorizontalBarList';

const SAMPLE_LATENCY = [
  { time: '24 h ago', latencyMs: 420 },
  { time: '22 h ago', latencyMs: 410 },
  { time: '20 h ago', latencyMs: 405 },
  { time: '18 h ago', latencyMs: 396 },
  { time: '16 h ago', latencyMs: 412 },
  { time: '14 h ago', latencyMs: 388 },
  { time: '12 h ago', latencyMs: 378 },
  { time: '10 h ago', latencyMs: 362 },
  { time: '8 h ago', latencyMs: 384 },
  { time: '6 h ago', latencyMs: 356 },
  { time: '4 h ago', latencyMs: 325 },
  { time: '2 h ago', latencyMs: 310 },
  { time: 'now', latencyMs: 290 },
];

const SAMPLE_HOURLY = [
  { hour: '00:00', count: 1400 },
  { hour: '01:00', count: 1620 },
  { hour: '02:00', count: 1850 },
  { hour: '03:00', count: 1980 },
  { hour: '04:00', count: 2100 },
  { hour: '05:00', count: 1960 },
  { hour: '06:00', count: 1920 },
  { hour: '07:00', count: 2310 },
  { hour: '08:00', count: 2650 },
  { hour: '09:00', count: 2890 },
  { hour: '10:00', count: 3100 },
  { hour: '11:00', count: 2980 },
  { hour: '12:00', count: 2900 },
  { hour: '13:00', count: 3180 },
  { hour: '14:00', count: 3420 },
  { hour: '15:00', count: 3680 },
  { hour: '16:00', count: 3890 },
  { hour: '17:00', count: 3540 },
  { hour: '18:00', count: 3250 },
  { hour: '19:00', count: 2980 },
  { hour: '20:00', count: 2740 },
  { hour: '21:00', count: 2860 },
  { hour: '22:00', count: 2980 },
  { hour: '23:00', count: 2810 },
];

const RETRY_RECOVERY_BARS = [
  { label: 'Delivered on Attempt 1 (immediate)', displayValue: '91.2%', percent: 91.2, color: '#000000' },
  { label: 'Recovered on Attempt 2–3 (backoff + jitter)', displayValue: '6.3%', percent: 6.3, color: '#000000' },
  { label: 'Recovered via Circuit Half-Open / Replay', displayValue: '1.9%', percent: 1.9, color: '#ffd400' },
  { label: 'Moved to Dead Letter Queue', displayValue: '0.6%', percent: 0.6, color: '#dc2626' },
];

const PIPELINE_STAGES = [
  {
    num: '01',
    title: 'Event Ingestion',
    desc: 'Validates Project API keys, enforces request-level rate limits, checks Idempotency-Key deduplication, and verifies HMAC-SHA256 signatures.',
  },
  {
    num: '02',
    title: 'Transactional Outbox',
    desc: 'Persists the Event and an Outbox record together in MongoDB so no accepted webhook is ever lost if Redis is temporarily unreachable.',
  },
  {
    num: '03',
    title: 'Redis & BullMQ Queue',
    desc: 'An independent Outbox Dispatcher publishes pending jobs into BullMQ for decoupled, asynchronous, and durable job scheduling.',
  },
  {
    num: '04',
    title: 'Concurrent Workers',
    desc: 'Independent Node.js worker processes deliver outbound HTTP payloads with HMAC signatures while enforcing per-endpoint rate limits.',
  },
  {
    num: '05',
    title: 'Backoff & Circuit Breaker',
    desc: 'Transient 5xx/429/timeout failures trigger exponential backoff with jitter. Repeated failures trip the circuit breaker to protect destinations.',
  },
  {
    num: '06',
    title: 'Dead Letter Queue & Replay',
    desc: 'Events exhausting all attempts move to the DLQ with full attempt history, ready for one-click single or bulk controlled replay.',
  },
];

export default function LandingPage({ onNavigate }) {
  return (
    <div className="public-container">
      <section className="landing-hero">
        <div>
          <span className="landing-tag">Distributed Webhook Reliability Engine</span>
          <h1 className="landing-h1">Recover every failed webhook from one place.</h1>
          <p className="landing-lead">
            RelayWatch ingests, persists, queues, rate-limits, and delivers webhooks across
            distributed Node.js workers—with transactional outbox guarantees, circuit breakers,
            exponential backoff, and Dead Letter Queue replay.
          </p>
          <div className="landing-actions">
            <button type="button" className="btn btn-yellow" onClick={() => onNavigate('auth')}>
              Open Dashboard
            </button>
            <button type="button" className="btn btn-outline" onClick={() => onNavigate('docs')}>
              Read Documentation
            </button>
          </div>
        </div>

        <div className="card-dark">
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="inspector-sub" style={{ marginBottom: 0 }}>
                ENGINE TELEMETRY (24H)
              </span>
              <span className="badge badge-yellow">Sample data</span>
            </div>
            <div className="inspector-id tabular" style={{ fontSize: 30, marginBottom: 16 }}>
              99.4% Delivery Reliability
            </div>
            <div className="kv-row" style={{ borderColor: '#2a2a2a' }}>
              <span>Ingested Events</span>
              <span className="tabular">58,420</span>
            </div>
            <div className="kv-row" style={{ borderColor: '#2a2a2a' }}>
              <span>Median Delivery Latency</span>
              <span className="tabular">120 ms</span>
            </div>
            <div className="kv-row" style={{ borderColor: '#2a2a2a' }}>
              <span>Auto-Recovered Retries</span>
              <span className="tabular">3,680</span>
            </div>
            <div className="kv-row" style={{ borderColor: '#2a2a2a' }}>
              <span>Active Worker Pool</span>
              <span className="tabular" style={{ color: '#ffd400' }}>3 Online (30 conc.)</span>
            </div>
          </div>
        </div>
      </section>

      <section style={{ marginBottom: 52 }}>
        <h2 className="section-heading">Reliability & Throughput Telemetry</h2>
        <p className="section-sub">
          A sample view of ingestion volume, retry recovery and latency.
        </p>

        <div className="grid-2" style={{ marginBottom: 20 }}>
          <HourlyBarChart title="Webhook Volume (Events / hour)" buckets={SAMPLE_HOURLY} />
          <HorizontalBarList title="Outcome Breakdown Across Retries" items={RETRY_RECOVERY_BARS} />
        </div>

        <div className="card">
          <h2 className="card-title">P95 Delivery Latency Trend (ms)</h2>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={SAMPLE_LATENCY} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e5e5e5" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 12, fill: '#555555' }}
                  axisLine={{ stroke: '#d9d9d9' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[250, 450]}
                  unit=" ms"
                  tick={{ fontSize: 12, fill: '#555555' }}
                  axisLine={false}
                  tickLine={false}
                  width={60}
                />
                <Tooltip
                  formatter={(value) => [`${value} ms`, 'P95 Latency']}
                  contentStyle={{
                    border: '1.5px solid #000000',
                    borderRadius: 6,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="latencyMs"
                  stroke="#000000"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#ffd400', stroke: '#000000', strokeWidth: 1.5 }}
                  activeDot={{ r: 6, fill: '#ffd400', stroke: '#000000', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section>
        <h2 className="section-heading">How RelayWatch Works</h2>
        <p className="section-sub">
          Six decoupled stages guarantee at-least-once delivery without blocking your API server.
        </p>

        <div className="pipeline-grid">
          {PIPELINE_STAGES.map((stage) => (
            <div key={stage.num} className="pipeline-step">
              <span className="pipeline-step-num">{stage.num}</span>
              <h3 className="pipeline-step-title">{stage.title}</h3>
              <p className="pipeline-step-desc">{stage.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
