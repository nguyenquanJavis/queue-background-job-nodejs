# Queue & Background Jobs — Node.js Demo

> BullMQ + Redis + TypeScript + Docker

## Kiến trúc

```
HTTP Request
    │
    ▼
[Express API]  ──add job──►  [Redis Queue]  ──pull──►  [Worker Process]
    │                                                        │
    └── respond instantly (< 50ms)                          └── process in background
                                                                 retry on failure
                                                                 report to Bull Board
```

## Queues

| Queue | Concurrency | Rate Limit | Retries | Use case |
|-------|------------|-----------|---------|----------|
| `email` | 5 | — | 3 (exponential backoff) | Email gửi qua SMTP |
| `image-processing` | 2 | 10/min | 5 | Resize, compress, watermark |
| `notification` | 20 | — | 2 | Push / SMS / in-app |
| `report` | 1 (serialized) | — | 3 | Báo cáo nặng |
| `dead-letter` | — | — | — | Jobs fail hết retry |

## Cách chạy

### Option A — Docker (khuyến nghị)

```bash
docker-compose up
```

- API server: http://localhost:3000
- Bull Board: http://localhost:3000/admin/queues

### Option B — Local

```bash
# 1. Khởi động Redis
docker-compose up redis -d

# 2. Cài packages
yarn install

# 3. Chạy API server (terminal 1)
yarn dev

# 4. Chạy Worker process (terminal 2)
yarn dev:worker
```

### Demo tất cả features

```bash
bash scripts/demo.sh
```

## API Endpoints

### Email
```bash
# Single email
POST /api/email/send
{ "to": "alice@example.com", "subject": "Hello", "body": "...", "delay": 5000 }

# Batch
POST /api/email/batch
{ "emails": [{ "to": "...", "subject": "..." }] }

# Trigger permanent failure → DLQ
POST /api/email/send
{ "to": "fail@example.com", "subject": "Will fail" }
```

### Image Processing
```bash
POST /api/image/upload
{ "fileName": "photo.jpg", "operations": ["resize", "compress", "thumbnail"] }
```

### Notifications
```bash
POST /api/notification/send
{ "userId": "u1", "title": "Alert", "channel": "push" }

# Rate limit demo
POST /api/notification/blast
{ "count": 50 }
```

### Reports (cron + on-demand)
```bash
POST /api/report/generate
{ "reportType": "weekly-stats", "targetEmail": "admin@example.com", "delay": 10000 }
```

### Monitoring
```bash
GET  /api/stats                   # queue counts
GET  /api/jobs/:queue/:jobId      # job status
GET  /api/dlq                     # dead-letter contents
POST /api/dlq/:jobId/retry        # re-enqueue from DLQ
```

## Benchmark

```bash
ts-node src/benchmark.ts
```

So sánh sync (block request 5000ms) vs async (respond in <50ms, xử lý nền).

## Các khái niệm được demo

- **Producer/Consumer pattern** — API và Worker tách biệt hoàn toàn
- **Retry + Exponential Backoff** — tự động thử lại 2s → 4s → 8s
- **Delayed Jobs** — job chờ N ms trước khi chạy
- **Cron Jobs** — daily-summary lúc 08:00, weekly-stats thứ Hai
- **Rate Limiting** — image queue tối đa 10 jobs/phút
- **Concurrency Control** — report worker chạy tuần tự
- **Dead Letter Queue** — job fail hết retry → DLQ, có thể retry thủ công
- **Idempotency** — jobId cố định ngăn duplicate trong DLQ và cron
- **Bull Board Dashboard** — monitor real-time tại `/admin/queues`
- **Bulk Enqueue** — `addBulk` cho batch processing
- **Progress Tracking** — image worker report % tiến độ
