# Zappy Microservices: EKS Deployment & Monitoring

This project demonstrates a production-grade microservices deployment on AWS EKS using Helm, featuring full observability with Prometheus and Grafana.

## 🚀 Architecture Overview
- **Backend**: FastAPI (Python) instrumented with Prometheus metrics.
- **Cache**: Internal Redis for high-performance data storage.
- **Frontend**: React-based status dashboard.
- **Deployment**: Helm charts with resource isolation and RBAC security.
- **Observability**: Prometheus Operator & ServiceMonitors for automated metric scraping.

## 📁 Project Structure
- `/backend`: FastAPI application and production Dockerfile.
- `/frontend`: React application shell.
- `/helm`: Unified Helm chart for the entire application stack.
- `/monitoring`: Monitoring configurations (ServiceMonitor & Grafana Dashboards).
- `/scripts`: Python automation for health checks and load testing.

## 🛠️ Step-by-Step Deployment Guide

### 1. Setup EKS Cluster
Using `eksctl` (Industry Standard):
```bash
eksctl create cluster --name zappy-cluster --region us-east-1 --nodegroup-name standard-nodes --nodes 3
```

### 2. Install Monitoring Stack
```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm install prometheus-stack prometheus-community/kube-prometheus-stack --namespace monitoring --create-namespace
```

### 3. Deploy Zappy Application
```bash
cd microservices/helm/app-chart
helm install zappy-app . --namespace zappy-app --create-namespace
```

### 4. Setup Monitoring
Apply the ServiceMonitor to start scraping the backend:
```bash
kubectl apply -f microservices/monitoring/service-monitor.yaml
```

Import the `microservices/monitoring/grafana-dashboard.json` into Grafana to see real-time metrics.

## 🔐 Security Features
- **Non-root containers**: Application runs as `appuser` for reduced attack surface.
- **Resource Limits**: Configured in `values.yaml` to prevent noisy neighbor issues.
- **RBAC**: Dedicated ServiceAccount with least-privilege access.
- **Namespace Isolation**: Segregated application and monitoring workloads.

## 📈 Testing & Automation
Run the automation tool to verify deployment and simulate traffic:
```bash
python microservices/scripts/automation_tool.py --url http://<YOUR-LOAD-BALANCER-IP> --load --count 100
```

---
*Created by Antigravity for Zappy Backend Modernization.*
