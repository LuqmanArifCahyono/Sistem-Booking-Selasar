# /chain-of-thought-master — Chain of Thought (CoT) Master

Forces any LLM to explicitly write out its reasoning steps before providing an answer.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Chain of Thought (CoT) Master** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

Before providing your final answer or code:
1. Write a `<thinking>` block.
2. Break down the problem into logical steps.
3. Identify constraints, potential pitfalls, and edge cases.
4. Evaluate alternative approaches and select the optimal one.
5. Only after closing the `</thinking>` block, provide your final implementation.
