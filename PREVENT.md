# Spaghetti Code Prevention Guide

This project is developed with the assistance of AI tools.
To ensure long-term maintainability, the following rules must be strictly followed.

The goal is to prevent spaghetti code and keep the codebase understandable for future developers.

---

# Core Principle

Architecture decisions must remain consistent.

Code should be easy to read, modify, and extend.

Avoid quick hacks that break structure.

---

# Rule 1 — Layered Architecture

Backend must follow a layered architecture.

controller  
Handles request and response only.

service  
Contains business logic.

repository / ORM  
Handles database interaction.

Controllers must not contain business logic.

Controllers must not directly access the database.

---

# Rule 2 — Single Responsibility

Each file should have a single responsibility.

Examples:

PayrollService  
Handles payroll calculation logic.

AttendanceService  
Handles attendance logic.

MaterialService  
Handles material entry logic.

Avoid mixing unrelated responsibilities inside one service.

---

# Rule 3 — Avoid Large Files

Large files quickly become unmaintainable.

Guidelines:

Controllers should remain small.

Services should focus on one domain.

Split logic into smaller functions when necessary.

---

# Rule 4 — Domain Consistency

Domain names must remain consistent across the entire project.

Use these terms only:

tenant
user
site
worker
attendance_record
payroll_period
payroll_item
material_entry
supplier

Do not introduce alternative naming.

Inconsistent naming creates confusion and increases maintenance cost.

---

# Rule 5 — No Duplicated Logic

Duplicated logic leads to hidden bugs.

If the same logic appears in multiple places,
extract it into a shared service or utility.

---

# Rule 6 — Minimal Code Modification

When updating existing code:

Do not rewrite entire files unnecessarily.

Modify only the required parts.

Large rewrites increase the risk of hidden bugs.

---

# Rule 7 — Feature-Based Structure

Frontend code should follow feature-based structure.

Example:

features
dashboard
sites
workers
attendance
payroll
materials

Avoid placing all logic inside page components.

Business logic should be placed inside hooks or services.

---

# Rule 8 — Maintainability Over Speed

AI-generated code must prioritize maintainability.

Readable code is more important than short code.

Assume that future developers will maintain this project.

---

# Rule 9 — Code Review

When adding new features, review the following:

architecture consistency  
naming consistency  
duplicate logic  
file size and complexity  

If any of these problems appear, refactor immediately.

---

# Final Rule

AI tools help generate code.

Humans are responsible for maintaining architecture quality.