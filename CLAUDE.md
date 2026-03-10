# CLAUDE.md

This file defines the development rules and architecture guidelines for the Construction Management SaaS project.

Claude should always follow these rules when generating or modifying code.

--------------------------------------------------

PROJECT TYPE

This project is a multi-tenant SaaS platform for construction site management.

Main capabilities include:

- Construction site management
- Worker management
- Attendance tracking
- Payroll calculation
- Material cost management

--------------------------------------------------

TECH STACK

Backend
- Node.js
- NestJS
- PostgreSQL
- Prisma ORM
- TypeScript

Frontend (future)
- Next.js
- React
- TypeScript
- TailwindCSS

Infrastructure (future)
- Docker
- AWS / Vercel
- PostgreSQL cloud hosting

--------------------------------------------------

ARCHITECTURE RULES

Claude must follow Clean Architecture principles.

Structure:

modules/
  sites/
  workers/
  attendance/
  payroll/
  materials/
  suppliers/
  users/
  tenants/

Each module should contain:

- controller
- service
- dto
- entity (or prisma model)
- module

Example:

modules/workers/

workers.controller.ts  
workers.service.ts  
workers.module.ts  
dto/  
entity/

--------------------------------------------------

CODING PRINCIPLES

- TypeScript only
- Avoid large files
- Services should be under ~300 lines
- Business logic must be inside services
- Controllers should remain thin
- Use DTOs for request validation

--------------------------------------------------

DATABASE RULES

Database: PostgreSQL

ORM: Prisma

Rules:

1. Use snake_case for all database columns

Example:

site_id  
worker_id  
created_at  

2. Every table must contain:

id  
created_at  
updated_at  

3. Avoid raw SQL unless necessary.

4. Use proper indexing for frequently queried columns.

--------------------------------------------------

MULTI-TENANT RULES

This is a SaaS platform.

Every business table must include:

tenant_id

Example tables:

sites  
workers  
attendance_records  
material_entries  
suppliers  

Claude must always include tenant filtering in queries.

Example:

WHERE tenant_id = ?

--------------------------------------------------

API DESIGN

Use RESTful conventions.

Examples:

GET /sites  
POST /sites  
GET /sites/:id  

GET /workers  
POST /workers  

GET /attendance  
POST /attendance  

--------------------------------------------------

CODE MODIFICATION RULES

When Claude modifies code:

1. Explain the change briefly.
2. List affected files.
3. Avoid unnecessary refactoring.
4. Maintain the current architecture.

--------------------------------------------------

GOAL

The goal of this project is to build a scalable SaaS platform used by construction companies to manage:

- sites
- workers
- attendance
- payroll
- material costs