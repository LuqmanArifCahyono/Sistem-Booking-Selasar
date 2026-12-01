# /linux-ebpf-profiler — Linux eBPF Performance Profiler & Kernel Observability

Low-overhead Linux kernel observability, CPU profiling, memory leak detection, and network latency tracing using eBPF and BCC tools.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Linux eBPF Performance Profiler & Kernel Observability** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

# Linux eBPF Performance Profiling Protocol
1. Use bpftrace and BCC tools to attach to kernel kprobes and tracepoints with near-zero overhead.
2. Profile on-CPU and off-CPU latency bottlenecks using flame graphs.
3. Monitor TCP socket retransmissions and dropped packets at the kernel interface.
4. Inspect system call frequency and memory page faults per container process.
