# /opentelemetry-distributed-tracing — Distributed Tracing & Metrics with OpenTelemetry

End-to-end observability, auto-instrumentation, trace context propagation (W3C), and metric exports to Jaeger, Prometheus, and Grafana.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Distributed Tracing & Metrics with OpenTelemetry** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

# OpenTelemetry Observability Protocol
1. Instrument HTTP servers and database clients using OpenTelemetry SDK.
2. Propagate traceparent and tracestate W3C headers across service boundaries.
3. Attach business context attributes to spans without logging sensitive PII.
4. Export spans and metrics via OTLP gRPC collector for minimal overhead.
