<div align="center">

<img src="Frontend/src/assets/logo.svg" alt="RelayWatch" width="56" />

# RelayWatch

### Distributed Webhook Reliability Engine

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5.2-000000?style=for-the-badge&logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-BullMQ_5-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.8-010101?style=for-the-badge&logo=socket.io&logoColor=white)
![Jest](https://img.shields.io/badge/Jest-Supertest-C21325?style=for-the-badge&logo=jest&logoColor=white)
![License](https://img.shields.io/badge/License-ISC-FFD400?style=for-the-badge)

**A fault-tolerant, distributed webhook ingestion, delivery, and observability platform.**
Featuring a transactional outbox, independent BullMQ worker processes, exponential backoff with jitter, per-endpoint rate limiting, circuit breakers, Dead Letter Queue replay, SSRF protection, and real-time Socket.IO monitoring.

[Data Flow Diagram](#-data-flow-diagram-dfd) • [Web Dashboard](Frontend) • [Backend Core](Backend) • [Quick Start](#-quick-start) • [API Overview](#-api-overview)

</div>

---

## 🌟 Key Highlights

- **Reliable Event Ingestion & Transactional Outbox**: Persists accepted webhook events alongside an outbox record in MongoDB (with standalone fallback when not running a replica set) before publishing jobs to Redis/BullMQ via an independent dispatcher process.
- **Distributed Worker Processing**: Independent Node.js worker processes consume BullMQ jobs concurrently, sign outbound payloads with HMAC-SHA256 (`X-RelayWatch-Signature`, `X-RelayWatch-Timestamp`), and record per-attempt latency and error categories.
- **Configurable Retry Policy**: Exponential backoff with ±25% jitter (`firstRetryDelaySeconds * 2^(attempt - 2)`).
- **Circuit Breakers & Rate Limiting**: Automatic endpoint circuit breaking (`closed` → `open` → `half-open`) after consecutive failures, plus Redis-backed per-endpoint and per-API-key rate limiting.
- **Dead Letter Queue & Controlled Replay**: Exhausted events transition to `dead` with full delivery history and support single-event or bulk replay (restricted to dead-lettered events).
- **SSRF Protection**: Server-side URL validation blocks `localhost`, private/loopback/link-local/metadata IP ranges, DNS resolution to internal IPs, and HTTP redirects during delivery.
- **Dual-Layer Authentication**:
  - **Layer 1 (Dashboard Users)**: Email/password registration and login (`bcryptjs`), JWT access tokens, rotating refresh tokens stored in MongoDB `Session` records, RBAC (`admin`, `developer`), and active session management/revocation.
  - **Layer 2 (Machine-to-Machine)**: Project API keys (`x-api-key`), key rotation and revocation, request-level rate limiting (`X-RateLimit-*` headers), `Idempotency-Key` validation/deduplication, and optional mandatory HMAC signature verification.
- **Real-Time Operational Dashboard**: React + Vite + Vanilla CSS dashboard with Socket.IO live updates across Overview, Endpoints, Events, Dead Letter Queue, Workers, Analytics, Settings, Landing, and Documentation views.

---

## Architecture & Project Structure

```text
RelayWatch/
├── Backend/
│   ├── server.js                      # Entrypoint (runs api, outbox, worker together or individually)
│   ├── src/
│   │   ├── config/                    # Environment, MongoDB, and Redis/BullMQ connection setup
│   │   ├── models/                    # Mongoose schemas (User, Session, ApiKey, Endpoint, Event, Outbox, DeliveryAttempt, WorkerHeartbeat, Settings)
│   │   ├── middleware/                # JWT auth, RBAC, API key auth, HMAC verification, rate limiting, idempotency, validation
│   │   ├── services/                  # Ingestion, delivery, retry policy, circuit breaker, rate limiter, queue, replay, analytics, auth
│   │   ├── routes/                    # Express REST endpoints (/api/auth, /api/api-keys, /api/ingest, /api/endpoints, /api/events, /api/dlq, /api/workers, /api/analytics, /api/settings)
│   │   ├── realtime/                  # Redis Pub/Sub event bus bridged to Socket.IO
│   │   ├── processes/                 # Independent API server, outbox dispatcher, and BullMQ worker processes
│   │   └── utils/                     # Crypto/HMAC helpers, SSRF URL validator, and database seeder
│   └── tests/
│       ├── unit/                      # Retry policy, circuit breaker, and crypto unit tests
│       └── integration/               # Supertest API, auth, RBAC, and SSRF tests
└── Frontend/
    ├── vite.config.js                 # Dev proxy for /api and /socket.io -> http://127.0.0.1:5001
    └── src/
        ├── styles/                    # Vanilla CSS tokens, layout, components, pages, and public styles
        ├── api/                       # Axios client with automatic JWT refresh interceptor
        ├── realtime/                  # Socket.IO client connection
        ├── components/                # Layout (Sidebar, PublicNavbar, PageHeader), common charts/badges/code blocks, modals
        └── pages/                     # Landing, Docs, Auth, Overview, Endpoints, Events, DLQ, Workers, Analytics, Settings
```

---

## Data Flow Diagram (DFD)

```mermaid
flowchart LR
    P["External Producer"] -->|"POST /api/ingest\n(x-api-key, Idempotency-Key, HMAC)"| API["API Server\n(Auth, Rate Limit, Validation)"]
    API -->|"Transactional Write\n(Event + Outbox)"| DB[("MongoDB\nEvents, Outbox, Attempts,\nEndpoints, Users, Sessions")]
    DB -->|"Poll Pending Outbox"| OD["Outbox Dispatcher"]
    OD -->|"Enqueue Job"| RQ[("Redis & BullMQ\nDelivery Queue")]
    RQ -->|"Consume Job"| W["Webhook Workers\n(Concurrent)"]

    W -->|"Check Circuit & Rate Limit"| CB{"Circuit Open /\nRate Limited?"}
    CB -->|"Yes (Hold + Re-queue)"| RQ
    CB -->|"No"| DEST["Destination Webhook\nEndpoint (HTTPS)"]

    DEST -->|"2xx OK"| DB
    DEST -->|"5xx / 429 / Timeout"| RP{"Attempts < Max?"}
    RP -->|"Yes (Backoff + Jitter)"| RQ
    RP -->|"No (Exhausted)"| DLQ["Dead Letter Queue\n(Status: dead)"]

    W -->|"Publish Event"| PUB["Redis Pub/Sub"]
    API -->|"Publish Event"| PUB
    PUB -->|"Emit Live Updates"| SIO["Socket.IO Server"]
    SIO -->|"WebSocket Stream"| UI["React Dashboard"]
    U["Developer / Admin"] -->|"JWT + RBAC"| API
    UI -->|"Replay Dead Events"| API
```

---

## Prerequisites

- **Node.js** (v18+ recommended)
- **MongoDB** (`mongod` running on `127.0.0.1:27017` or configured via `MONGO_URI`)
- **Redis** (`redis-server` running on `127.0.0.1:6379` or configured via `REDIS_URL`)

---

## Quick Start

### 1. Install Dependencies

```bash
cd Backend && npm install
cd ../Frontend && npm install
```

### 2. Seed Demo Data (Optional)

Seeds sample endpoints, events, delivery attempts, a global settings document, a demo API key, and two dashboard accounts:

```bash
cd Backend && npm run seed
```

- **Admin Account**: `admin@relaywatch.dev` / `relaywatch123`
- **Developer Account**: `demo@relaywatch.dev` / `demo12345`
- **Demo API Key**: `rw_live_demo_relaywatch_key_2026`

### 3. Start Backend Services

Run the API server (`http://localhost:5001`), outbox dispatcher, and local worker together:

```bash
cd Backend && npm start
```

Or run each process independently in separate terminals:

```bash
npm run dev:api      # Express API + Socket.IO server
npm run dev:outbox   # Transactional outbox -> BullMQ dispatcher
npm run dev:worker   # BullMQ webhook delivery worker
```

### 4. Start Frontend Dashboard

```bash
cd Frontend && npm run dev
```

Open `http://localhost:5173` in your browser.

---

## API Overview

| Group | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /api/health` | Public | API health status |
| **Ingest** | `POST /api/ingest` | Layer 2 (`x-api-key`) | Ingest webhook event (`202 Accepted` or `200 OK` on duplicate `Idempotency-Key`) |
| **Auth** | `POST /api/auth/register`, `login`, `refresh`, `logout` | Public / Refresh Token | Dashboard user authentication & session lifecycle |
| **Sessions** | `GET /api/auth/sessions`, `DELETE /api/auth/sessions/:sessionId`, `POST /api/auth/logout-all` | Layer 1 (JWT) | View and revoke active user sessions |
| **API Keys** | `GET /api/api-keys`, `POST /api/api-keys`, `POST /api/api-keys/:id/rotate`, `revoke` | Layer 1 (`admin` for mutations) | Manage M2M project API keys |
| **Endpoints** | `GET /api/endpoints`, `POST /api/endpoints`, `POST /api/endpoints/:id/reset-circuit`, `DELETE /api/endpoints/:id` | Layer 1 (`admin` for mutations) | Manage webhook destinations & circuit state |
| **Events & DLQ** | `GET /api/events`, `GET /api/events/:eventId`, `GET /api/dlq`, `POST /api/dlq/:eventId/replay`, `POST /api/dlq/replay-all` | Layer 1 (JWT) | Inspect delivery attempts and replay dead-lettered events |
| **Monitoring** | `GET /api/workers`, `GET /api/analytics/overview`, `GET /api/analytics/summary` | Layer 1 (JWT) | Worker heartbeats, BullMQ counts, and 24h analytics |
| **Settings** | `GET /api/settings`, `PUT /api/settings` | Layer 1 (`admin` for `PUT`) | Configure retry attempts, delays, rate limits, and circuit breaker thresholds |

---

## Testing & Verification

### Backend Tests (Jest + Supertest)

```bash
cd Backend && npm test
```

### Frontend Production Build

```bash
cd Frontend && npm run build
```

---

## Environment Variables (`Backend/.env`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `5001` | API server port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/relaywatch` | MongoDB connection URI |
| `REDIS_URL` | `redis://127.0.0.1:6379` | Redis connection URL |
| `JWT_SECRET` | `relaywatch-dev-jwt-secret-change-in-prod` | Secret for signing JWT access tokens |
| `JWT_EXPIRES_IN` | `15m` | Access token lifetime |
| `REFRESH_TOKEN_TTL_DAYS` | `7` | Refresh token session lifetime (days) |
| `HMAC_MAX_SKEW_SECONDS` | `300` | Allowed timestamp skew for inbound HMAC verification |
| `WORKER_CONCURRENCY` | `10` | BullMQ worker concurrency |
| `OUTBOX_POLL_MS` | `1000` | Outbox dispatcher polling interval |
| `DELIVERY_TIMEOUT_MS` | `10000` | Outbound HTTP request timeout |
