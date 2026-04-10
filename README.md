# 🚀 Zappy — Enterprise-Grade AI Workflow Automation

> **The Open-Source Zapier Alternative with AI Superpowers** — Build, automate, and monitor multi-step workflows with intelligent AI assistance, 20+ integrations, and cloud-native Kubernetes orchestration.

[![EKS Ready](https://img.shields.io/badge/EKS-Ready-blue.svg?style=for-the-badge&logo=amazon-aws)](https://aws.amazon.com/eks/)
[![Helm](https://img.shields.io/badge/Helm-v3-blue.svg?style=for-the-badge&logo=helm)](https://helm.sh/)
[![Prometheus](https://img.shields.io/badge/Prometheus-Enabled-orange.svg?style=for-the-badge&logo=prometheus)](https://prometheus.io/)
[![Grafana](https://img.shields.io/badge/Grafana-Monitoring-yellow.svg?style=for-the-badge&logo=grafana)](https://grafana.com/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)

---

## 📋 Table of Contents

- [✨ Core Capabilities](#-core-capabilities)
- [🏗 Cloud-Native Architecture](#-cloud-native-architecture)
- [🚀 Quick Start (Local)](#-quick-start-local)
- [☸️ Advanced Deployment (EKS/K8s)](#️-advanced-deployment-eksk8s)
- [📊 Observability & Monitoring](#-observability--monitoring)
- [🧠 AI Engine](#-ai-engine)
- [📡 API Reference](#-api-reference)
- [🛠 Engineering & Security](#-engineering--security)

---

## ✨ Core Capabilities

### 🎯 Automation Engine
- **DAG Workflow Support**: Complex branching (if/else), parallel execution, and merge steps.
- **Priority Scheduling**: Min-heap based job processing (Critical/High/Low) via BullMQ.
- **Resiliency**: Built-in **Circuit Breakers** and **Jittered Exponential Backoff** for external APIs.
- **Webhook Mastery**: HMAC-SHA256 secured endpoints with automatic secret rotation.

### 🧠 AI Analytics & Generation
- **Natural Language to Workflow**: Describe your automation; Zappy builds the JSON.
- **AI-Powered Debugging**: Automatic analysis of failed runs with proposed fixes.
- **Multi-Model Routing**: Seamless fallback between **Groq (Llama 3)**, **Gemini 1.5**, and **OpenAI**.

---

## 🏗 Cloud-Native Architecture

Zappy is designed for high availability and horizontal scalability.

```mermaid
graph TB
    subgraph "Traffic Induction"
        ELB[AWS Load Balancer]
        K8S_ING[Nginx Ingress]
    end

    subgraph "Zappy Core (K8s Pods)"
        API[Node.js API Server]
        WORKER[Background Workers]
        SCHEDULER[Cron Scheduler]
    end

    subgraph "State & Caching"
        POSTGRES[(PostgreSQL<br/>Drizzle ORM)]
        REDIS[(Redis<br/>BullMQ + Cache)]
    end

    subgraph "Observability Stack"
        PROM[Prometheus]
        GRAF[Grafana]
        ALERT[Alert Manager]
    end

    ELB --> K8S_ING
    K8S_ING --> API
    API --> POSTGRES
    API --> REDIS
    WORKER --> REDIS
    WORKER --> POSTGRES
    API -.->|Metrics| PROM
    PROM --> GRAF
    PROM --> ALERT
```

---

## 🚀 Quick Start (Local)

### Using Docker Compose
The fastest way to get started for development:

```bash
git clone https://github.com/zappy/zappy-backend.git
cd zappy-backend
docker-compose up -d
npm run db:seed
```

- **API Server**: `http://localhost:5000`
- **Documentation**: `http://localhost:5000/docs`
- **Health**: `http://localhost:5000/health`

---

## ☸️ Advanced Deployment (EKS/K8s)

Zappy is production-ready with **Helm v3** support.

### 1. Prerequisites
- AWS EKS Cluster (or any K8s v1.25+)
- Helm v3 Installed
- `kubectl` configured

### 2. Install via Helm
Our unified Helm chart handles the entire stack including Postgres and Redis:

```bash
cd microservices/helm/app-chart
helm install zappy-api . \
  --namespace zappy-app --create-namespace \
  --set backend.env.CLERK_SECRET_KEY=sk_... \
  --set backend.env.GROQ_API_KEY=gsk_...
```

### 3. Security Best Practices
- **Non-Root Containers**: By default, pods run as a limited-privilege `nodejs` user.
- **RBAC**: Fine-grained permissions for pod discovery and logging.
- **Resource Limits**: Configured CPU/Memory requests to prevent node exhaustion.

---

## 📊 Observability & Monitoring

Zappy provides **deep visibility** into your production workloads.

### 📈 Metrics & Dashboards
- **Native Instrumentation**: All HTTP requests and worker jobs are instrumented via `prom-client`.
- **Grafana Visualization**: Pre-built dashboards for throughput, p99 latency, and error rates.
- **ServiceMonitor**: Automatic discovery via Prometheus Operator.

### 🔔 Smart Alerting
Built-in alerting rules in `microservices/monitoring/` notify you of:
- **High Error Rate**: >10% HTTP 5xx errors for a 5-minute window.
- **Service Availability**: Immediate alerts if pods are unreachable.
- **Queue Backup**: Alerts when worker delay exceeds thresholds.

---

## 🧠 AI Engine

Zappy's AI service is model-agnostic and prioritizes speed.

| Feature | Primary Provider | Fallback |
|---------|------------------|----------|
| **Workflow Gen** | Gemini 1.5 Flash | Groq (Llama 3) |
| **Logic Inference** | Groq (Llama 3) | OpenAI GPT-4o |
| **Vector Search** | text-embedding-3-small | Local Embeddings |

---

## 🛠 Engineering & Security

### Tech Stack
- **Runtime**: Node.js 20 (TypeScript)
- **Database**: PostgreSQL with Drizzle ORM
- **Queue**: Redis (BullMQ)
- **Monitoring**: Prometheus Stack
- **Deployment**: Amazon EKS + Helm

### Security Implementations
- **AES-256 Encryption**: Integrations secrets are encrypted at rest.
- **HMAC Validation**: Webhook incoming traffic is verified for authenticity.
- **Clerk Auth**: Enterprise-grade identity management integration.

---

## 🤝 Contributing
We love contributions! Please read our [Contributing Guide](CONTRIBUTING.md).

## 📜 License
Licensed under the **MIT License**. Created with ❤️ for the Automation Community.
