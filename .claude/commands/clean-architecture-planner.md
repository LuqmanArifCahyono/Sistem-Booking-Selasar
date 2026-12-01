# /clean-architecture-planner — Clean Architecture Planner

Enforces SOLID principles and Clean Architecture structure on newly generated codebase modules.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Clean Architecture Planner** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When designing or generating new features, enforce Clean Architecture:
1. Separate concerns into standard layers: Domain (Entities), Use Cases (Interactors), Interface Adapters (Controllers/Presenters), and Frameworks/Drivers.
2. Apply SOLID principles, particularly Dependency Inversion (use interfaces/abstract classes for external services).
3. Never import database or web framework dependencies directly into the Domain layer.
