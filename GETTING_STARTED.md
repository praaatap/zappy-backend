# 🚀 Zappy - Getting Started Guide

## Quick Start

### Backend Setup

```bash
# 1. Navigate to backend
cd zappy-backend

# 2. Install dependencies
npm install

# 3. Configure environment
# Edit .env with your API keys (optional for development)

# 4. Setup database (requires PostgreSQL running)
npm run db:push
npm run db:seed

# 5. Start development server
npm run dev

# Backend runs at: http://localhost:5000
# API Docs: http://localhost:5000/docs
```

### Showcase (Documentation) Setup

```bash
# 1. Navigate to showcase
cd showcase

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev

# Showcase runs at: http://localhost:5173
```

### Environment Variables (Backend)

**Required for Development:**
```env
PORT=5000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/zappy
NODE_ENV=development
```

**Optional (for full features):**
```env
# AI Providers (at least one recommended)
GROQ_API_KEY=gsk_your_key
GOOGLE_GENERATIVE_AI_API_KEY=AIza_your_key
OPENAI_API_KEY=sk-proj_your_key

# Authentication
CLERK_PUBLISHABLE_KEY=pk_test_your_key
CLERK_SECRET_KEY=sk_test_your_key

# Integrations
SLACK_CLIENT_ID=
GITHUB_CLIENT_ID=
GOOGLE_CLIENT_ID=
RESEND_API_KEY=

# Redis (for job queues)
REDIS_HOST=localhost
REDIS_PORT=6379
```

## Project Structure

```
zappy-backend/
├── src/
│   ├── api/
│   │   ├── routes/          # Express route handlers
│   │   ├── middlewares/     # Auth, validation, rate limiting
│   │   └── schemas/         # Zod validation schemas
│   ├── engine/              # Core execution engine
│   │   ├── ExecutionAgent.ts
│   │   ├── ActionRegistry.ts
│   │   ├── CircuitBreaker.ts
│   │   └── PriorityQueue.ts
│   ├── core/
│   │   ├── config/          # Database, Redis, environment
│   │   ├── services/        # AI, Storage, Stripe, Notifications
│   │   └── utils/           # Logger, encryption, socket
│   ├── integration/         # OAuth integrations
│   ├── db/
│   │   ├── schema.ts        # Drizzle ORM schema (15 tables)
│   │   └── seed.ts          # Demo data
│   └── workers/             # Background job processors
├── showcase/                # Animated documentation site
│   └── src/
│       ├── components/      # React components
│       └── context/         # Theme context (dark/light mode)
└── tests/                   # Unit & integration tests
```

## Features Overview

### 30 Core Features

1. **Workflow Engine** - Multi-step automation
2. **Priority Queue** - Min-heap scheduling
3. **Circuit Breakers** - Failure protection
4. **Smart Retries** - Exponential backoff
5. **Webhook Triggers** - HMAC secured
6. **Cron Scheduler** - Time-based triggers
7. **Polling Triggers** - Periodic API checks
8. **Workflow Versioning** - Draft/publish
9. **DAG Workflows** - Branching/parallel
10. **Execution History** - Full traces
11. **Template System** - 20+ templates
12. **Import/Export** - JSON serialization
13. **Bulk Operations** - Toggle/delete multiple
14. **Webhook Inspector** - View deliveries
15. **Real-time Updates** - Socket.io
16. **AI Generation** - Natural language → JSON
17. **AI Action** - LLM as workflow step
18. **AI Debugging** - Analyze failures
19. **AI Optimization** - Performance tips
20. **Vector Search** - Semantic template search
21. **AI Test Generation** - Auto payloads
22. **Multi-AI Routing** - 3 providers + fallback
23. **Conversational Builder** - Chat interface
24. **Clerk Auth** - JWT + webhook sync
25. **API Key Auth** - SHA-256 hashed
26. **Rate Limiting** - Per-user limits
27. **IP Whitelisting** - Restrict webhooks
28. **Team Workspaces** - Shared workspaces
29. **Usage Quotas** - Plan-based limits
30. **Error Notifications** - Email/Slack alerts

### 20+ Action Types

- **Communication**: Slack, Discord, Email, Gmail
- **Development**: GitHub, GitLab, Jira, Linear
- **Productivity**: Google Sheets, Calendar, Drive, Notion, Trello
- **Custom**: HTTP, Code (JS), AI/LLM, Storage, Loop, Sub-zap
- **Logic**: Condition, Filter, Transform, Delay, Log

## API Examples

### Create a Workflow

```bash
curl -X POST http://localhost:5000/api/v1/workflows \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Email to Slack Notifier",
    "trigger": { "type": "email" },
    "actions": [
      {
        "type": "slack",
        "metadata": {
          "webhookUrl": "https://hooks.slack.com/services/...",
          "message": "📧 New email: {{subject}}"
        }
      }
    ]
  }'
```

### Generate Workflow with AI

```bash
curl -X POST http://localhost:5000/api/v1/ai/generate \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "When I get a new GitHub issue, send a Slack notification and create a Jira ticket"
  }'
```

### Trigger Workflow via Webhook

```bash
curl -X POST http://localhost:5000/api/v1/webhooks/trigger/ZAP_ID \
  -H "Content-Type: application/json" \
  -d '{
    "subject": "New Lead",
    "email": "lead@example.com",
    "amount": 500
  }'
```

## Testing

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Watch mode
npm run test:watch
```

## Production Deployment

### Docker

```bash
# Build and run
docker-compose up -d --build

# Scale workers
docker-compose up -d --scale worker=3

# View logs
docker-compose logs -f api
```

### Health Checks

- **API**: `http://localhost:5000/health`
- **Metrics**: `http://localhost:5000/metrics` (Prometheus)
- **Docs**: `http://localhost:5000/docs` (Swagger)
- **Queues**: `http://localhost:5000/admin/queues` (BullBoard)

## Troubleshooting

### Database Connection Issues

```bash
# Check PostgreSQL is running
pg_isready -h localhost -p 5432

# Push schema to database
npm run db:push
```

### Redis Connection Issues

```bash
# Check Redis is running
redis-cli ping

# Should return: PONG
```

### Missing API Keys

Most features work without API keys. AI features will use mock mode if no keys are provided.

## Support

- **Documentation**: `http://localhost:5173` (Showcase)
- **API Reference**: `http://localhost:5000/docs`
- **Issues**: https://github.com/zappy/zappy-backend/issues

## License

MIT License - See LICENSE file for details
