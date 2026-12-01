# /golang-microservices-grpc — Go Microservices: Concurrency, Channels & gRPC

High-throughput Go 1.22+ backend microservices with goroutines, channels, context cancellation, and gRPC protocol buffers.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Go Microservices: Concurrency, Channels & gRPC** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

# Go Microservices & Concurrency Best Practices
1. Always propagate context.Context across all I/O and database operations.
2. Prevent goroutine leaks by ensuring channel receivers have exit conditions.
3. Define type-safe service contracts using Protobuf v3 with gRPC-Go.
4. Implement structured slog logging and Prometheus metrics middleware.
