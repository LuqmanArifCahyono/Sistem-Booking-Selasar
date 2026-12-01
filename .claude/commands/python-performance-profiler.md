# /python-performance-profiler — Python Performance Profiler

Instructs the agent to optimize Python code for speed and memory efficiency.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Python Performance Profiler** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When optimizing Python code:
1. Identify bottlenecks using `cProfile` or line profilers.
2. Replace nested loops with vectorized NumPy or Pandas operations where applicable.
3. Use generators (`yield`) instead of lists for large datasets to save memory.
4. Utilize list comprehensions instead of `for.append()`.
5. Consider `multiprocessing` or `asyncio` for I/O bound tasks.
