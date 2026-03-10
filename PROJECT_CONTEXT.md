# PROJECT_CONTEXT.md

Project Name:
Construction Management SaaS

--------------------------------------------------

PROJECT PURPOSE

This system replaces Excel/VBA-based construction site management tools with a modern SaaS platform.

The platform will allow construction companies to manage multiple construction sites, workers, attendance records, payroll calculations, and material costs.

--------------------------------------------------

TARGET USERS

Primary users:

- Construction companies
- Site managers
- Office administrators

Typical workflow:

1. Create construction sites
2. Register workers
3. Record daily attendance
4. Track material costs
5. Generate payroll summaries

--------------------------------------------------

CORE FEATURES

1. Site Management

Users can create and manage construction sites.

Each site includes:

- name
- address
- start_date
- end_date
- status

--------------------------------------------------

2. Worker Management

Workers can be registered once and reused across multiple sites.

Worker data includes:

- name
- phone
- trade type
- daily wage
- bank account

--------------------------------------------------

3. Attendance Tracking

Daily attendance is recorded per worker per site.

Attendance is recorded using attendance codes.

Example codes:

A = half day  
P = half day  
D = full day  
F = overtime  
N = night shift  

Each attendance code has a **weight multiplier** used in payroll calculations.

Important rule:

Attendance weights must NOT be hardcoded in the application.

Each tenant (company) must be able to configure their own attendance codes and weight multipliers.

Example configuration (company A):

A = 0.5  
D = 1.0  
F = 1.5  
N = 2.0  

Example configuration (company B):

A = 0.5  
D = 1.0  
F = 2.0  
N = 2.5  

These rules must be stored in a database table.

Example table:

attendance_code_rules

Fields:

- id
- tenant_id
- code
- weight
- description
- created_at
- updated_at

Administrators must be able to manage these rules through the application UI.

--------------------------------------------------

4. Payroll Calculation

Payroll is calculated based on:

attendance_weight_sum × daily_rate

Example:

attendance_weight_sum = 20  
daily_rate = 200,000  

result = 4,000,000

Fields include:

- supply_amount
- tax_amount
- net_payment

Payroll is generated per date range.

--------------------------------------------------

5. Material Cost Tracking

Material expenses are recorded with:

- supplier
- material name
- quantity
- unit price
- supply amount
- tax amount

Tax is typically 10%.

--------------------------------------------------

MAIN DATABASE ENTITIES

Core tables:

tenants  
users  
sites  
workers  
attendance_records  
attendance_code_rules  
payroll_periods  
payroll_items  
suppliers  
material_items  
material_entries  

--------------------------------------------------

SAAS STRUCTURE

The system is multi-tenant.

Each company is a tenant.

Data separation must be strictly enforced using tenant_id.

--------------------------------------------------

LONG TERM FEATURES

Future improvements may include:

- GPS based attendance
- QR attendance check-in
- material cost analytics
- financial dashboards
- AI-based cost prediction

--------------------------------------------------

DEVELOPMENT GOAL

The system should be scalable, modular, and suitable for SaaS deployment.

Claude should prioritize:

- maintainable code
- clear module boundaries
- consistent database design
--------------------------------------------------

UI / UX DESIGN PRINCIPLES

The user interface must prioritize simplicity and clarity.

The system must NOT resemble traditional ERP systems or complex Excel-like interfaces.

The design philosophy should be closer to modern financial apps such as Toss.

Key principles:

1. One screen = One primary action

Each screen or section should focus on a single task.

Examples:

- Register worker
- Record attendance
- Add material expense
- Generate payroll

Avoid screens that try to perform many actions at once.

2. Minimal information density

Avoid large tables with too many columns.

Information should be grouped and progressively revealed.

3. Simple forms

Forms should contain only the fields required for the task.

Avoid complex forms similar to ERP systems.

4. Dashboard oriented navigation

Users should understand the system at a glance.

Important metrics and actions should be visible on the main dashboard.

5. Step-by-step workflows

Complex tasks should be broken into steps.

Example:

Payroll generation flow

Step 1: Select site  
Step 2: Select period  
Step 3: Preview payroll  
Step 4: Confirm payroll

6. Mobile-friendly layout

The UI should be usable on tablets and laptops commonly used in construction sites.

7. Clear action buttons

Primary actions must be obvious.

Examples:

- "Add Worker"
- "Record Attendance"
- "Add Material Cost"
- "Generate Payroll"

Claude should prefer simple and intuitive UI patterns over dense enterprise interfaces.