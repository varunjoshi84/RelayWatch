import CodeBlock from '../components/common/CodeBlock';

export default function DocsPage({ onNavigate }) {
  return (
    <div className="public-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Documentation</h1>
          <p className="page-subtitle">
            Architecture, Authentication Layers, Ingestion API, HMAC Verification, and Recovery
          </p>
        </div>
        {onNavigate && (
          <button type="button" className="btn btn-yellow" onClick={() => onNavigate('auth')}>
            Open Dashboard
          </button>
        )}
      </div>

      <div className="docs-layout">
        <aside className="docs-toc">
          <a href="#quickstart" className="docs-toc-link">1. Quickstart</a>
          <a href="#auth-layer-1" className="docs-toc-link">2. Auth Layer 1 (Dashboard)</a>
          <a href="#auth-layer-2" className="docs-toc-link">3. Auth Layer 2 (M2M)</a>
          <a href="#ingest-api" className="docs-toc-link">4. Ingest Webhooks</a>
          <a href="#hmac" className="docs-toc-link">5. HMAC Verification</a>
          <a href="#reliability" className="docs-toc-link">6. Retries, Circuit & DLQ</a>
        </aside>

        <div>
          <section id="quickstart" className="docs-section">
            <h2 className="card-title">1. Quickstart & Processes</h2>
            <p>
              RelayWatch runs three independent Node.js processes backed by MongoDB and Redis/BullMQ:
              the <strong>API Server</strong>, the <strong>Outbox Dispatcher</strong>, and one or
              more <strong>Webhook Workers</strong>.
            </p>
            <CodeBlock
              language="bash"
              code={`# 1. Seed demo endpoints, admin user, and API key
cd Backend && npm run seed

# 2. Start all services together (or run dev:api, dev:outbox, dev:worker separately)
npm start

# 3. Start the React dashboard
cd Frontend && npm run dev`}
            />
          </section>

          <section id="auth-layer-1" className="docs-section">
            <h2 className="card-title">2. Authentication Layer 1 — Dashboard Users</h2>
            <p>
              Developers authenticate with email + bcrypt-hashed passwords to receive a short-lived
              JWT access token and a rotating refresh token stored in MongoDB sessions.
            </p>
            <div className="kv-row"><span>POST /api/auth/register</span><span>Create admin or developer account</span></div>
            <div className="kv-row"><span>POST /api/auth/login</span><span>Issue JWT access + refresh token</span></div>
            <div className="kv-row"><span>POST /api/auth/refresh</span><span>Rotate refresh token and issue new JWT</span></div>
            <div className="kv-row"><span>GET /api/auth/sessions</span><span>List active sessions for current user</span></div>
            <div className="kv-row"><span>DELETE /api/auth/sessions/:id</span><span>Revoke a specific session</span></div>
            <div className="kv-row"><span>RBAC Enforcement</span><span>Admin role required for Settings & API Keys</span></div>
          </section>

          <section id="auth-layer-2" className="docs-section">
            <h2 className="card-title">3. Authentication Layer 2 — Machine-to-Machine</h2>
            <p>
              External services authenticate using Project API keys (`x-api-key`). Keys support
              per-key rate limiting, optional mandatory HMAC enforcement, rotation, and revocation.
            </p>
            <div className="kv-row"><span>x-api-key</span><span>Required Project API key header</span></div>
            <div className="kv-row"><span>Idempotency-Key</span><span>4–128 char key preventing duplicate ingestion</span></div>
            <div className="kv-row"><span>X-RateLimit-Remaining</span><span>Returned on every ingestion response</span></div>
            <div className="kv-row"><span>POST /api/api-keys/:id/rotate</span><span>Revokes old key & issues replacement</span></div>
          </section>

          <section id="ingest-api" className="docs-section">
            <h2 className="card-title">4. Ingesting Webhook Events</h2>
            <p>
              Submit events to <code>POST /api/ingest</code>. RelayWatch persists the event and an
              outbox record atomically, then returns <code>202 Accepted</code> (or <code>200 OK</code>{' '}
              with <code>duplicate: true</code> if the idempotency key was already seen).
            </p>
            <CodeBlock
              language="bash"
              code={`curl -X POST http://localhost:5000/api/ingest \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: rw_live_demo_relaywatch_key_2026" \\
  -H "Idempotency-Key: order-912-paid" \\
  -d '{
    "type": "payment.success",
    "endpointPath": "/webhooks/payment",
    "payload": { "orderId": "ord_912", "amount": 4900 }
  }'`}
            />
          </section>

          <section id="hmac" className="docs-section">
            <h2 className="card-title">5. Verifying Outbound HMAC Signatures</h2>
            <p>
              Every outbound delivery includes <code>X-RelayWatch-Timestamp</code> and{' '}
              <code>X-RelayWatch-Signature</code> computed as{' '}
              <code>sha256=HMAC_SHA256(secret, timestamp + "." + rawBody)</code>.
            </p>
            <CodeBlock
              language="javascript"
              code={`const crypto = require('crypto');

function verifyRelayWatch(rawBody, secret, signatureHeader, timestampHeader) {
  const signedContent = \`\${timestampHeader}.\${rawBody}\`;
  const expected = 'sha256=' + crypto
    .createHmac('sha256', secret)
    .update(signedContent)
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(signatureHeader), Buffer.from(expected));
}`}
            />
          </section>

          <section id="reliability" className="docs-section">
            <h2 className="card-title">6. Retries, Circuit Breaker & Dead Letter Queue</h2>
            <p>
              Failed deliveries use exponential backoff with ±25% jitter:{' '}
              <code>delay = firstRetryDelay * 2^(attempt - 2)</code>. After{' '}
              <code>failuresBeforeCircuitOpens</code> consecutive failures, the endpoint circuit
              opens and holds new events until cooldown elapses and a half-open probe succeeds.
              Events exhausting all attempts move to the Dead Letter Queue for single or bulk replay.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
