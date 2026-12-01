# /kubernetes-helm-devops — Kubernetes & Helm Cloud-Native Operator

Production Kubernetes deployment manifests, Helm charts, Horizontal Pod Autoscaling (HPA), Ingress-NGINX, and zero-downtime rolling updates.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Kubernetes & Helm Cloud-Native Operator** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

# Kubernetes Cloud-Native Deployment Guide
1. Always specify resource requests and limits on all containers.
2. Configure readinessProbe and livenessProbe with graceful shutdown periods.
3. Use Helm value templates for environment-specific configs (dev/stage/prod).
4. Implement Horizontal Pod Autoscaling based on CPU and custom metrics.
