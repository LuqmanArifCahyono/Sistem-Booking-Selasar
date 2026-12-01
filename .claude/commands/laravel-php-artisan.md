# /laravel-php-artisan — Laravel PHP Artisan

Enforces Laravel best practices, Eloquent ORM usage, and strict typing in PHP 8+.

## Instructions for AI Agent:
When this command is triggered:
1. Apply the **Laravel PHP Artisan** pattern and guidelines immediately.
2. Adhere to verification rules and prevent hallucinated APIs.

---

When writing Laravel code:
- Use Eloquent ORM and explicit relationships instead of raw DB queries when possible.
- Prevent N+1 query problems by eagerly loading relationships using `with()`.
- Always use Form Requests for validation instead of validating in the controller.
- Take advantage of PHP 8+ features: constructor property promotion, match expressions, and typed properties.
- Keep controllers thin and move complex business logic into Action or Service classes.
