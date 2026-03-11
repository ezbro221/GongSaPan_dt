# CURRENT_IMPLEMENTATION_SPEC.md
> 개발자 대상 구현 명세서
> 코드베이스 기준 작성일: 2026-03-11
> 이 문서는 참고용이며, 실제 코드와 반드시 대조 확인할 것.

---

## 목차

1. [프로젝트 개요](#1-프로젝트-개요)
2. [구현된 기능 목록](#2-구현된-기능-목록)
3. [기능별 상세 명세](#3-기능별-상세-명세)
4. [코드 파일 매핑](#4-코드-파일-매핑)
5. [기능-API-코드 교차 참조표](#5-기능-api-코드-교차-참조표)
6. [도메인 / 데이터베이스 매핑](#6-도메인--데이터베이스-매핑)
7. [의존성 및 데이터 흐름](#7-의존성-및-데이터-흐름)
8. [유지보수 가이드](#8-유지보수-가이드)
9. [위험 요소 및 관찰 사항](#9-위험-요소-및-관찰-사항)

---

## 1. 프로젝트 개요

**제품명**: 건설 현장 관리 멀티테넌트 SaaS

**핵심 기능**: 현장 관리, 작업자 관리, 출근 관리, 급여 계산, 자재비 관리

### 기술 스택

| 계층 | 기술 |
|---|---|
| 백엔드 | NestJS + TypeScript |
| ORM | Prisma |
| 데이터베이스 | PostgreSQL |
| 프론트엔드 | Next.js 15 (App Router) + TypeScript |
| 스타일링 | TailwindCSS |
| 서버 상태 관리 | TanStack React Query v5 |
| 인증 | JWT (쿠키 저장) |
| HTTP 클라이언트 | Axios (인터셉터 적용) |

### 디렉토리 구조

```
construction-saas/
├── api/                     # NestJS 백엔드
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── common/          # 가드, 데코레이터
│   │   ├── modules/         # 기능별 모듈
│   │   └── prisma/          # PrismaService / PrismaModule
│   └── prisma/
│       └── schema.prisma
└── web/                     # Next.js 프론트엔드
    ├── app/
    │   ├── (auth)/          # 로그인, 회원가입 페이지
    │   └── (dashboard)/     # 인증 이후 모든 페이지
    ├── components/          # 공통 UI 컴포넌트
    ├── hooks/               # 기능별 데이터 훅
    ├── lib/                 # api.ts, utils.ts, providers.tsx
    └── types/               # 공통 TypeScript 인터페이스
```

### API 기본 설정

- **접두사**: `/api/v1`
- **포트**: `process.env.PORT` 또는 `3000`
- **CORS**: `FRONTEND_URL` 환경변수 또는 `localhost:3001` 허용
- **유효성 검사**: 전역 `ValidationPipe` (whitelist, forbidNonWhitelisted, transform 활성화)

---

## 2. 구현된 기능 목록

### 완전 구현

| 기능 | 프론트엔드 | 백엔드 |
|---|---|---|
| 인증 (회원가입 / 로그인 / 프로필 수정) | ✅ | ✅ |
| 현장 CRUD | ✅ | ✅ |
| 작업자 CRUD | ✅ | ✅ |
| 작업자 ↔ 현장 배정 | ✅ | ✅ |
| 출근 코드 관리 | ✅ | ✅ |
| 출근 일괄 입력 | ✅ | ✅ |
| 급여 기간 CRUD | ✅ | ✅ |
| 급여 계산 및 생성 | ✅ | ✅ |
| 급여 항목 일당 수정 | ✅ | ✅ |
| 급여 확정 | ✅ | ✅ |
| 자재 항목 CRUD | ✅ | ✅ |
| 공급업체 CRUD | ✅ | ✅ |
| 공급업체별 비용 집계 | ✅ | ✅ |
| 대시보드 요약 | ✅ | — (복합 조회) |
| 다크 / 라이트 테마 | ✅ | — |

### 미완성 / 누락

| 기능 | 상태 | 설명 |
|---|---|---|
| 급여 `PAID` 상태 전환 | 미완성 | DB에 상태 존재, UI 전환 버튼 없음 |
| 출근 기록 개별 삭제 | 미완성 | 가중치 수정만 가능, 삭제 불가 |
| 현장 상세 → 자재비 탭 | 미완성 | 조회만 가능, 추가/수정 불가 |
| 작업자 삭제 | 백엔드만 구현 | UI 삭제 버튼 없음 |
| 역할 기반 접근 제어 | 백엔드만 구현 | `RolesGuard` 존재, 프론트 반영 없음 |
| 페이지네이션 | 미구현 | 전체 리스트를 풀 fetch |
| 자재 항목 수정 | 미구현 | 삭제 후 재입력만 가능 |
| 설정 페이지 | 미완성 | `settings/page.tsx` 존재하나 기능 없음 |

---

## 3. 기능별 상세 명세

---

### 3.1 인증 (Auth)

**회원가입 흐름:**
1. `POST /api/v1/auth/register` — `{ companyName, userName, email, password }`
2. 새 `Tenant` 생성 (slug = 회사명 정규화 + 타임스탬프)
3. `User` 생성 (role: `OWNER`)
4. 기본 `AttendanceCodeRule` 4개 자동 생성: D(1.0), A(0.5), F(1.5), N(2.0)
5. `{ access_token, user }` 반환

**로그인 흐름:**
1. `POST /api/v1/auth/login` — `{ email, password }`
2. 비밀번호 bcrypt 검증
3. JWT 발급 (payload: `sub`, `tenant_id`, `role`, `email`)
4. 프론트엔드는 `js-cookie`로 토큰 저장

**보호된 라우트:**
- `(dashboard)/layout.tsx`에서 토큰 존재 여부 확인
- Axios 인터셉터가 모든 요청에 `Authorization: Bearer <token>` 자동 추가
- 401 응답 시 `/login`으로 자동 리다이렉트

**프로필 수정:**
- `PATCH /api/v1/auth/me`
- `name`, `email` 수정 가능
- 비밀번호 변경 시 `currentPassword` 필수 입력

---

### 3.2 현장 (Sites)

**목록 조회:** `GET /api/v1/sites`
- 테넌트의 전체 현장 반환 (`is_deleted = false` 제외)
- 선택적 쿼리: `?status=ACTIVE`

**생성:** `POST /api/v1/sites`
- 필드: `name`(필수), `address`, `start_date`, `end_date`, `contract_amount`, `status`
- `created_by`에 현재 유저 ID 저장

**수정:** `PATCH /api/v1/sites/:id`
- 부분 업데이트 가능

**삭제:** `DELETE /api/v1/sites/:id`
- 소프트 삭제: `is_deleted = true`

**상태값**: `PLANNING`, `ACTIVE`, `COMPLETED`, `ON_HOLD`
> 주의: `sites/page.tsx`는 `PAUSED`를 키로 사용하고, `sites/[id]/page.tsx`는 `ON_HOLD`를 키로 사용 — 불일치 존재 (9절 참고)

**작업자 배정:** `POST /api/v1/sites/:id/workers`
- Body: `{ worker_id, daily_wage_override? }`
- `SiteWorker` 레코드 생성 (현장별 일당 오버라이드 가능)

**작업자 해제:** `DELETE /api/v1/sites/:id/workers/:workerId`
- 소프트 삭제: `SiteWorker.is_active = false`

**현장 작업자 목록:** `GET /api/v1/sites/:id/workers`
- 활성 `SiteWorker` 레코드 + Worker 데이터 포함 반환

---

### 3.3 작업자 (Workers)

**목록 조회:** `GET /api/v1/workers`
- 테넌트 전체 작업자 (선택 필터: `?trade_type=...`)

**생성:** `POST /api/v1/workers`
- 필드: `name`, `phone`, `trade_type`, `daily_wage`, `bank_name`, `bank_account`

**수정:** `PATCH /api/v1/workers/:id`
- 부분 업데이트 가능

**삭제:** `DELETE /api/v1/workers/:id`
- 소프트 삭제: `is_active = false`
- **UI 버튼 없음 — 백엔드만 구현됨**

**상세 조회:** `GET /api/v1/workers/:id`
- 작업자 정보 + 활성 `site_workers`(현장 배정 목록) 포함 반환

**작업자별 출근 기록:** `GET /api/v1/attendance?worker_id=:id&from=:date&to=:date`
- 작업자 상세 페이지 출근 이력 조회에 사용
- `site` 데이터 포함 반환

---

### 3.4 출근 (Attendance)

#### 출근 코드

**목록:** `GET /api/v1/attendance-rules`

**생성:** `POST /api/v1/attendance-rules`
- 필드: `code`, `label`, `weight`
- 테넌트 내 `code` 유일 (유니크 제약)

**수정:** `PATCH /api/v1/attendance-rules/:id`
- 필드: `label`, `weight`

#### 출근 기록

**일괄 저장/수정:** `POST /api/v1/attendance/bulk`
- Body: `{ site_id, work_date, records: [{ worker_id, attendance_code }] }`
- 처리 흐름:
  1. `AttendanceCodeRule` 조회 → 가중치 확인
  2. `(site_id, worker_id, work_date)` 기준 upsert — 같은 날 중복 입력 시 업데이트
  3. 저장 시점의 가중치를 `weight`에 스냅샷 저장 (이후 코드 수정해도 과거 기록 불변)

**기록 조회:** `GET /api/v1/attendance`
- 파라미터: `site_id?`, `worker_id?`, `from?`, `to?`

**가중치 수정:** `PATCH /api/v1/attendance/:id`
- `weight` 직접 수정 가능 (스냅샷 덮어쓰기)

---

### 3.5 급여 (Payroll)

#### 기간 관리

**목록:** `GET /api/v1/payroll/periods`

**생성:** `POST /api/v1/payroll/periods`
- 필드: `period_start`, `period_end`
- 초기 상태: `DRAFT`

**삭제:** `DELETE /api/v1/payroll/periods/:id`
- 상태가 `DRAFT` 또는 `CALCULATED`일 때만 가능

#### 계산 로직 (핵심 비즈니스 로직)

**미리보기:** `GET /api/v1/payroll/periods/:id/preview`
**생성(확정용):** `POST /api/v1/payroll/periods/:id/generate`

두 엔드포인트 모두 동일한 계산 수행:

1. 기간 내 테넌트의 모든 `AttendanceRecord` 조회
2. 작업자별 그룹화
3. 같은 날 여러 현장 출근 시 → **가중치 최댓값(MAX)만 사용**
4. 일별 가중치 합산 → `weight_sum`
5. 적용 일당 결정:
   - `SiteWorker.daily_wage_override` 확인
   - 오버라이드 있으면 해당 값 사용, 없으면 `Worker.daily_wage` 사용
6. `supply_amount = weight_sum × 적용_일당`
7. `tax_amount = supply_amount × 0.033` (소득세 3.3%)
8. `net_payment = supply_amount - tax_amount`

generate 호출 시 `PayrollItem` 레코드 저장, 기간 상태 → `CALCULATED`

**확정:** `POST /api/v1/payroll/periods/:id/confirm`
- 상태 → `CONFIRMED` (이후 항목 수정 불가)

**항목 일당 수정:** `PATCH /api/v1/payroll/periods/:id/items/:itemId`
- 특정 항목의 `daily_wage` 수정 → 해당 항목 금액 재계산 → 기간 합계 업데이트
- 상태가 `CALCULATED`일 때만 가능

#### 상태 흐름

```
DRAFT → CALCULATED (generate 호출) → CONFIRMED
                                    ↑
                              (이후 롤백 불가)
```

---

### 3.6 자재 (Materials)

#### 자재 항목

**목록:** `GET /api/v1/materials`
- 파라미터: `site_id?`, `from?`, `to?`
- `supplier`, `site` 데이터 포함 반환

**생성:** `POST /api/v1/materials`
- 필드: `site_id`, `supplier_id?`, `material_name`, `unit`, `quantity`, `unit_price`, `entry_date`, `note`
- 백엔드 자동 계산:
  - `supply_amount = quantity × unit_price`
  - `total_amount = supply_amount × 1.1` (부가세 10%)

**삭제:** `DELETE /api/v1/materials/:id`

**수정 엔드포인트 없음** — 삭제 후 재입력만 가능

#### 공급업체

**목록:** `GET /api/v1/materials/suppliers`

**생성:** `POST /api/v1/materials/suppliers`
- 필드: `name`, `contact_name?`, `phone?`, `business_number?`

**수정:** `PATCH /api/v1/materials/suppliers/:id`

**삭제:** `DELETE /api/v1/materials/suppliers/:id`

**공급업체별 자재 조회:** `GET /api/v1/materials?supplier_id=:id&from=:date&to=:date`
- 프론트엔드에서 현장별로 그룹화하여 표시

---

### 3.7 대시보드

전용 백엔드 엔드포인트 없음. 다음 API를 복합 사용:
- `GET /api/v1/sites` → 진행 중 현장 수, 준공 임박 현장
- `GET /api/v1/materials?from=&to=` → 기간별 총 자재비
- `GET /api/v1/payroll/periods` → 기간 겹침 필터 후 총 노무비 계산 (프론트엔드 연산)

---

## 4. 코드 파일 매핑

### 인증 (Auth)

| 파일 | 역할 |
|---|---|
| `api/src/modules/auth/auth.controller.ts` | 라우트: POST /register, POST /login, GET /me, PATCH /me |
| `api/src/modules/auth/auth.service.ts` | 회원가입, 로그인, JWT 발급, 프로필 수정 |
| `api/src/modules/auth/strategies/jwt.strategy.ts` | JWT 검증, 유저 주입 |
| `api/src/modules/auth/dto/login.dto.ts` | `{ email, password }` |
| `api/src/modules/auth/dto/register.dto.ts` | `{ companyName, userName, email, password }` |
| `api/src/modules/auth/dto/update-profile.dto.ts` | `{ name?, email?, currentPassword?, newPassword? }` |
| `api/src/common/decorators/current-user.decorator.ts` | `@CurrentUser()` — JWT에서 유저 추출 |
| `api/src/common/guards/jwt-auth.guard.ts` | JWT 검증 전역 가드 |
| `api/src/common/guards/roles.guard.ts` | 역할 기반 접근 제어 (현재 미사용) |
| `web/hooks/useAuth.ts` | login, register, updateProfile, logout 뮤테이션 |
| `web/app/(auth)/login/page.tsx` | 로그인 UI |
| `web/app/(auth)/register/page.tsx` | 회원가입 UI |
| `web/app/(dashboard)/layout.tsx` | 토큰 확인, 인증 리다이렉트 |
| `web/lib/api.ts` | Axios 인터셉터 (토큰 첨부, 401 처리) |

### 현장 (Sites)

| 파일 | 역할 |
|---|---|
| `api/src/modules/sites/sites.controller.ts` | CRUD 라우트 + 작업자 배정 라우트 |
| `api/src/modules/sites/sites.service.ts` | 비즈니스 로직: CRUD, 배정, 해제 |
| `api/src/modules/sites/dto/create-site.dto.ts` | 생성 필드 |
| `api/src/modules/sites/dto/update-site.dto.ts` | 부분 수정 |
| `api/src/modules/sites/dto/assign-worker.dto.ts` | `{ worker_id, daily_wage_override? }` |
| `web/hooks/useSites.ts` | `useSites()`, `useSiteDetail()` |
| `web/app/(dashboard)/sites/page.tsx` | 목록 + CRUD 폼 UI |
| `web/app/(dashboard)/sites/[id]/page.tsx` | 상세 + 작업자 배정 + 자재비 탭 |

### 작업자 (Workers)

| 파일 | 역할 |
|---|---|
| `api/src/modules/workers/workers.controller.ts` | CRUD 라우트 |
| `api/src/modules/workers/workers.service.ts` | 비즈니스 로직: CRUD, 소프트 삭제 |
| `api/src/modules/workers/dto/create-worker.dto.ts` | 생성 필드 |
| `api/src/modules/workers/dto/update-worker.dto.ts` | 부분 수정 |
| `web/hooks/useWorkers.ts` | `useWorkers()`, `useWorkerDetail()` |
| `web/app/(dashboard)/workers/page.tsx` | 목록 + CRUD 폼 UI |
| `web/app/(dashboard)/workers/[id]/page.tsx` | 상세 + 배정 현장 + 출근 이력 |

### 출근 (Attendance)

| 파일 | 역할 |
|---|---|
| `api/src/modules/attendance/attendance.controller.ts` | 코드 CRUD + 기록 조회/일괄저장/수정 |
| `api/src/modules/attendance/attendance.service.ts` | Upsert 로직, 가중치 스냅샷 |
| `api/src/modules/attendance/dto/create-rule.dto.ts` | `{ code, label, weight }` |
| `api/src/modules/attendance/dto/update-rule.dto.ts` | `{ label?, weight? }` |
| `api/src/modules/attendance/dto/bulk-attendance.dto.ts` | `{ site_id, work_date, records[] }` |
| `web/hooks/useAttendance.ts` | `useAttendanceCodes()`, `useAttendanceRecords()`, `useBulkAttendance()`, `useSiteWorkers()` |
| `web/app/(dashboard)/attendance/page.tsx` | 3탭 UI: 출근 입력, 기록 조회, 코드 관리 |

### 급여 (Payroll)

| 파일 | 역할 |
|---|---|
| `api/src/modules/payroll/payroll.controller.ts` | 기간 CRUD + generate/preview/confirm/항목수정 |
| `api/src/modules/payroll/payroll.service.ts` | 핵심 계산: 가중치 집계, 최댓값 룰, 세금 계산 |
| `api/src/modules/payroll/dto/create-period.dto.ts` | `{ period_start, period_end }` |
| `web/hooks/usePayroll.ts` | `usePayrollPeriods()`, `usePayrollDetail()` |
| `web/app/(dashboard)/payroll/page.tsx` | 기간 목록 + 생성/삭제 |
| `web/app/(dashboard)/payroll/[id]/page.tsx` | 상세: 요약 + 항목 테이블 + 확정/생성 |

### 자재 (Materials)

| 파일 | 역할 |
|---|---|
| `api/src/modules/materials/materials.controller.ts` | 자재 CRUD + 공급업체 CRUD |
| `api/src/modules/materials/materials.service.ts` | 공급가/합계 금액 계산 |
| `api/src/modules/materials/dto/create-material.dto.ts` | 자재 항목 필드 |
| `api/src/modules/materials/dto/create-supplier.dto.ts` | 공급업체 필드 |
| `web/hooks/useMaterials.ts` | `useMaterials()`, `useAllMaterials()`, `useSupplierMaterials()` |
| `web/hooks/useSuppliers.ts` | `useSuppliers()` |
| `web/app/(dashboard)/materials/page.tsx` | 3탭 UI: 자재비, 공급업체, 업체별 비용 |
| `web/app/(dashboard)/materials/suppliers/[id]/page.tsx` | 공급업체 상세 + 현장별 자재 그룹 |

### 공통 / 인프라

| 파일 | 역할 |
|---|---|
| `web/types/index.ts` | 전체 공통 TypeScript 인터페이스 |
| `web/lib/api.ts` | JWT 인터셉터 포함 Axios 인스턴스 |
| `web/lib/utils.ts` | `formatNumber()` 등 유틸리티 함수 |
| `web/lib/providers.tsx` | React Query + 테마 Provider 래퍼 |
| `web/components/Sidebar.tsx` | 네비게이션, 로그아웃, 테마 토글 |
| `web/components/SearchableSelect.tsx` | 재사용 가능한 자동완성 드롭다운 |
| `web/components/ThemeProvider.tsx` | 다크/라이트 테마 컨텍스트 + localStorage |
| `web/components/ThemeToggle.tsx` | 테마 토글 버튼 |
| `api/src/prisma/prisma.service.ts` | Prisma 클라이언트 싱글톤 |
| `api/src/prisma/prisma.module.ts` | 전역 Prisma 모듈 |

---

## 5. 기능-API-코드 교차 참조표

| 사용자 동작 | 프론트엔드 파일 | 훅 | API 엔드포인트 | 백엔드 서비스 메서드 |
|---|---|---|---|---|
| 회원가입 | `(auth)/register/page.tsx` | `useAuth.register` | POST `/auth/register` | `AuthService.register` |
| 로그인 | `(auth)/login/page.tsx` | `useAuth.login` | POST `/auth/login` | `AuthService.login` |
| 프로필 수정 | (설정 페이지 예정) | `useAuth.updateProfile` | PATCH `/auth/me` | `AuthService.updateMe` |
| 현장 목록 조회 | `sites/page.tsx` | `useSites()` | GET `/sites` | `SitesService.findAll` |
| 현장 생성 | `sites/page.tsx` | `useSites().create` | POST `/sites` | `SitesService.create` |
| 현장 수정 | `sites/page.tsx` | `useSites().update` | PATCH `/sites/:id` | `SitesService.update` |
| 현장 삭제 | `sites/page.tsx` | `useSites().remove` | DELETE `/sites/:id` | `SitesService.remove` |
| 현장 상세 조회 | `sites/[id]/page.tsx` | `useSiteDetail(id)` | GET `/sites/:id` | `SitesService.findOne` |
| 작업자 배정 | `sites/[id]/page.tsx` | `useSiteDetail().assign` | POST `/sites/:id/workers` | `SitesService.assignWorker` |
| 작업자 해제 | `sites/[id]/page.tsx` | `useSiteDetail().removeWorker` | DELETE `/sites/:id/workers/:wId` | `SitesService.removeWorker` |
| 현장 상태 변경 | `sites/[id]/page.tsx` | `useSiteDetail().changeStatus` | PATCH `/sites/:id` | `SitesService.update` |
| 작업자 목록 조회 | `workers/page.tsx` | `useWorkers()` | GET `/workers` | `WorkersService.findAll` |
| 작업자 생성 | `workers/page.tsx` | `useWorkers().create` | POST `/workers` | `WorkersService.create` |
| 작업자 수정 | `workers/page.tsx` | `useWorkers().update` | PATCH `/workers/:id` | `WorkersService.update` |
| 작업자 상세 조회 | `workers/[id]/page.tsx` | `useWorkerDetail(id,from,to)` | GET `/workers/:id` | `WorkersService.findOne` |
| 작업자 출근 이력 | `workers/[id]/page.tsx` | `useWorkerDetail()` | GET `/attendance?worker_id=:id` | `AttendanceService.getRecords` |
| 출근 가중치 수정 | `workers/[id]/page.tsx` | `useWorkerDetail().updateWeight` | PATCH `/attendance/:id` | `AttendanceService.updateRecord` |
| 출근 코드 목록 | `attendance/page.tsx` | `useAttendanceCodes()` | GET `/attendance-rules` | `AttendanceService.getRules` |
| 출근 코드 생성 | `attendance/page.tsx` | `useAttendanceCodes().createCode` | POST `/attendance-rules` | `AttendanceService.createRule` |
| 출근 코드 수정 | `attendance/page.tsx` | `useAttendanceCodes().updateCode` | PATCH `/attendance-rules/:id` | `AttendanceService.updateRule` |
| 출근 일괄 저장 | `attendance/page.tsx` | `useBulkAttendance().bulk` | POST `/attendance/bulk` | `AttendanceService.bulkCreate` |
| 출근 기록 조회 | `attendance/page.tsx` | `useAttendanceRecords()` | GET `/attendance` | `AttendanceService.getRecords` |
| 급여 기간 목록 | `payroll/page.tsx` | `usePayrollPeriods()` | GET `/payroll/periods` | `PayrollService.findAll` |
| 급여 기간 생성 | `payroll/page.tsx` | `usePayrollPeriods().create` | POST `/payroll/periods` | `PayrollService.create` |
| 급여 기간 삭제 | `payroll/page.tsx` | `usePayrollPeriods().remove` | DELETE `/payroll/periods/:id` | `PayrollService.deletePeriod` |
| 급여 미리보기 | `payroll/[id]/page.tsx` | `usePayrollDetail()` (쿼리) | GET `/payroll/periods/:id/preview` | `PayrollService.preview` |
| 급여 생성 | `payroll/[id]/page.tsx` | `usePayrollDetail().generate` | POST `/payroll/periods/:id/generate` | `PayrollService.generate` |
| 급여 항목 수정 | `payroll/[id]/page.tsx` | `usePayrollDetail().updateItem` | PATCH `/payroll/periods/:id/items/:itemId` | `PayrollService.updateItem` |
| 급여 확정 | `payroll/[id]/page.tsx` | `usePayrollDetail().confirm` | POST `/payroll/periods/:id/confirm` | `PayrollService.confirm` |
| 자재 목록 조회 | `materials/page.tsx` | `useMaterials()` | GET `/materials` | `MaterialsService.findAll` |
| 자재 항목 생성 | `materials/page.tsx` | `useMaterials().create` | POST `/materials` | `MaterialsService.create` |
| 자재 항목 삭제 | `materials/page.tsx` | `useMaterials().remove` | DELETE `/materials/:id` | `MaterialsService.remove` |
| 공급업체 목록 | `materials/page.tsx` | `useSuppliers()` | GET `/materials/suppliers` | `MaterialsService.findAllSuppliers` |
| 공급업체 생성 | `materials/page.tsx` | `useSuppliers().create` | POST `/materials/suppliers` | `MaterialsService.createSupplier` |
| 공급업체 수정 | `materials/page.tsx` | `useSuppliers().update` | PATCH `/materials/suppliers/:id` | `MaterialsService.updateSupplier` |
| 공급업체 삭제 | `materials/page.tsx` | `useSuppliers().remove` | DELETE `/materials/suppliers/:id` | `MaterialsService.removeSupplier` |
| 공급업체 상세 | `materials/suppliers/[id]/page.tsx` | `useSupplierMaterials()` | GET `/materials?supplier_id=:id` | `MaterialsService.findAll` |

---

## 6. 도메인 / 데이터베이스 매핑

### Prisma 스키마 요약

```
Tenant
  id, name, slug, created_at, updated_at

User
  id, tenant_id → Tenant
  name, email, password_hash
  role: OWNER | ADMIN | MANAGER | VIEWER
  created_at, updated_at

Site
  id, tenant_id → Tenant
  name, address
  status: PLANNING | ACTIVE | PAUSED | COMPLETED
  start_date, end_date, contract_amount
  is_deleted (소프트 삭제)
  created_by → User
  created_at, updated_at

Worker
  id, tenant_id → Tenant
  name, phone, trade_type
  daily_wage (Decimal)
  bank_name, bank_account
  is_active (소프트 삭제)
  created_at, updated_at

SiteWorker  (M:N 조인 테이블)
  id, tenant_id → Tenant
  site_id → Site
  worker_id → Worker
  daily_wage_override? (Decimal)
  is_active (소프트 삭제)
  created_at, updated_at

AttendanceCodeRule
  id, tenant_id → Tenant
  code (예: "D"), label, weight (Decimal)
  유니크 제약: (tenant_id, code)
  created_at, updated_at

AttendanceRecord
  id, tenant_id → Tenant
  site_id → Site
  worker_id → Worker
  work_date (DateTime)
  attendance_code (String, 스냅샷)
  weight (Decimal, 저장 시점 스냅샷)
  note?
  유니크 제약: (site_id, worker_id, work_date) — upsert 기반
  created_at, updated_at

PayrollPeriod
  id, tenant_id → Tenant
  period_start, period_end (DateTime)
  status: DRAFT | CALCULATED | CONFIRMED | PAID
  total_supply, total_tax, total_net (Decimal, nullable)
  created_at, updated_at

PayrollItem
  id, tenant_id → Tenant
  period_id → PayrollPeriod
  worker_id → Worker
  weight_sum (Decimal)
  daily_wage (Decimal)
  supply_amount, tax_amount, net_payment (Decimal)
  weight_detail (Json) ← 일별 가중치 상세 내역
  created_at, updated_at

Supplier
  id, tenant_id → Tenant
  name, contact_name?, phone?, business_number?
  created_at, updated_at

MaterialEntry
  id, tenant_id → Tenant
  site_id → Site
  supplier_id? → Supplier
  material_name, unit?, quantity?, unit_price?
  supply_amount, total_amount (Decimal)
  entry_date
  note?
  created_at, updated_at
```

### 스키마에 내장된 핵심 비즈니스 규칙

| 규칙 | 구현 방식 |
|---|---|
| 멀티테넌시 | 모든 비즈니스 테이블에 `tenant_id` 포함 |
| 소프트 삭제 | `is_deleted` (Site), `is_active` (Worker, SiteWorker) |
| 출근 중복 방지 | `(site_id, worker_id, work_date)` 유니크 제약 → upsert |
| 가중치 스냅샷 | `weight`는 저장 시점에 고정, 이후 코드 수정 불영향 |
| 코드 유일성 | `(tenant_id, code)` 유니크 제약 |
| 부가세 10% | `total_amount = supply_amount × 1.1` (서비스에서 계산) |
| 소득세 3.3% | `tax_amount = supply_amount × 0.033` (급여 서비스에서 계산) |

---

## 7. 의존성 및 데이터 흐름

### 프론트엔드 데이터 흐름

```
페이지 컴포넌트 (UI 상태만 담당)
  └── 커스텀 훅 (데이터 + 뮤테이션)
        └── React Query
              └── Axios (lib/api.ts)
                    └── NestJS API
                          └── PrismaService
                                └── PostgreSQL
```

**훅 패턴 원칙:**
- 훅이 담당: `queryKey`, `queryFn`, 뮤테이션 성공 시 `invalidateQueries`
- 페이지가 담당: 폼 상태, 모달 상태, UI 리셋 (`mutate(data, { onSuccess: () => { ... } })` 패턴)

**쿼리 무효화(invalidation) 연쇄:**

| 뮤테이션 | 무효화 대상 |
|---|---|
| 현장 생성/수정/삭제 | `['sites']` |
| 작업자 배정/해제 | `['site', id]` |
| 작업자 생성/수정/삭제 | `['workers']` |
| 출근 일괄 저장 | `['attendance-records']` |
| 출근 가중치 수정 | `['attendance', workerId]` |
| 급여 기간 생성/삭제 | `['payroll-periods']` |
| 급여 생성/확정 | `['payroll-period', id]` |
| 급여 항목 수정 | `['payroll-period', id]` |
| 자재 생성/삭제 | `['materials', siteId]` |
| 공급업체 생성/수정/삭제 | `['suppliers']` |

### 백엔드 모듈 의존 관계

```
AppModule
  ├── PrismaModule (전역)
  ├── AuthModule
  │     └── PrismaService (Tenant + User + 기본 출근코드 생성)
  ├── SitesModule
  │     └── PrismaService
  ├── WorkersModule
  │     └── PrismaService
  ├── AttendanceModule
  │     └── PrismaService
  ├── PayrollModule
  │     └── PrismaService (AttendanceRecord + SiteWorker + Worker 조회)
  └── MaterialsModule
        └── PrismaService
```

**모듈 간 서비스 직접 주입 없음** — 모든 모듈이 Prisma를 통해 독립적으로 데이터 조회.

### 급여 계산 데이터 의존성

```
PayrollService.calculate()
  ├── AttendanceRecord (기간 내 출근 기록)
  ├── Worker (기본 일당)
  └── SiteWorker (현장별 일당 오버라이드)
```

핵심 규칙: **같은 작업자가 같은 날 여러 현장 출근 시 → 가중치 최댓값(MAX)만 사용**

---

## 8. 유지보수 가이드

### 새 기능 모듈 추가 절차

**백엔드:**
1. `api/src/modules/<기능명>/` 디렉토리 생성:
   - `<기능>.module.ts` — PrismaModule 임포트, 컨트롤러/서비스 선언
   - `<기능>.controller.ts` — 얇게 유지, 서비스에 위임
   - `<기능>.service.ts` — 비즈니스 로직, 300줄 이하 유지 (CLAUDE.md 기준)
   - `dto/` — 요청 유효성 검사 클래스
2. `api/src/app.module.ts`에 모듈 등록
3. `api/prisma/schema.prisma`에 Prisma 모델 추가 (`tenant_id`, `created_at`, `updated_at` 필수)
4. `npx prisma migrate dev` 실행

**프론트엔드:**
1. `web/hooks/use<기능>.ts` 생성 — useQuery/useMutation 전담
2. `web/app/(dashboard)/<기능>/page.tsx` 생성 — UI만, 훅 사용
3. `web/components/Sidebar.tsx` 네비게이션에 추가
4. `web/types/index.ts`에 TypeScript 인터페이스 추가

### 세율 변경 시

| 세금 항목 | 위치 |
|---|---|
| 자재 부가세 (10%) | `api/src/modules/materials/materials.service.ts` |
| 급여 소득세 (3.3%) | `api/src/modules/payroll/payroll.service.ts` |

두 값 모두 하드코딩 상수. 설정 UI 없음.

### 출근 기본 코드 변경 시

기본 코드(D, A, F, N)는 `AuthService.register()` 내 테넌트 가입 시 자동 생성. 변경하려면 해당 메서드 수정. 기존 테넌트의 코드는 영향 없음.

### 급여 계산 오류 디버깅

`PayrollItem.weight_detail` (JSON 필드)에 일별 가중치 상세 내역 저장. `weight_sum` 이상 시 이 필드로 추적 가능.

### React Query 캐시 키 참조표

| 도메인 | 쿼리 키 |
|---|---|
| 현장 목록 | `['sites']` |
| 현장 상세 | `['site', id]` |
| 작업자 목록 | `['workers']` |
| 작업자 상세 | `['worker', id]` |
| 현장 작업자 | `['site-workers', siteId]` |
| 출근 코드 | `['attendance-codes']` |
| 출근 기록 | `['attendance-records', siteId, date]` |
| 작업자 출근 | `['attendance', workerId]` |
| 급여 기간 목록 | `['payroll-periods']` |
| 급여 기간 상세 | `['payroll-period', id]` |
| 자재 (현장 기준) | `['materials', siteId]` |
| 자재 전체 | `['all-materials', from, to]` |
| 업체별 자재 | `['supplier-materials', supplierId, from, to]` |
| 공급업체 | `['suppliers']` |
| 대시보드 자재비 | `['materials-summary', from, to]` |
| 대시보드 급여 | `['payrolls']` |

---

## 9. 위험 요소 및 관찰 사항

### 우선순위 높음

**페이지네이션 없음**
모든 목록 조회가 전체 데이터를 풀 fetch. 테넌트 데이터가 늘어날수록 `GET /sites`, `GET /workers`, `GET /materials` 모두 성능 문제 발생. 전 페이지에 영향.

**급여 임금 적용 로직 모호**
같은 날 여러 현장에 출근한 작업자가 현장마다 다른 일당 오버라이드를 가질 경우, MAX 가중치 적용 시 어느 현장의 임금을 사용하는지 불명확. 실제 운영 전 `PayrollService.calculate()` 코드 반드시 검증 필요.

**가중치 스냅샷 발산**
출근 기록은 저장 시점 가중치를 스냅샷으로 저장. 관리자가 이후 `AttendanceCodeRule`의 weight를 바꿔도 과거 기록에 영향 없음. 의도된 설계이나, 이를 모르는 사용자가 "왜 소급적용이 안 되냐"고 혼동할 수 있음.

**자재 항목 수정 불가**
생성 + 삭제만 가능. 수량/단가를 잘못 입력하면 삭제 후 재입력해야 함.

### 우선순위 중간

**상태값 불일치: `PAUSED` vs `ON_HOLD`**
`sites/page.tsx`는 `STATUS_LABEL = { PAUSED: '보류' }` 사용, `sites/[id]/page.tsx`는 `ON_HOLD: '보류'` 사용. DB에 실제로 어떤 값이 저장되는지 확인 후 두 파일 통일 필요.

**역할 기반 권한 미구현 (프론트)**
`RolesGuard`, `@Roles()` 데코레이터가 백엔드에 존재하나 실제 라우트에 적용되지 않음. 프론트엔드에도 역할별 UI 분기 없음. 로그인한 모든 사용자가 동일한 화면을 봄.

**작업자 삭제 UI 없음**
`DELETE /workers/:id`는 백엔드 구현 완료 (소프트 삭제). 프론트엔드 삭제 버튼 없어 UI로 작업자 제거 불가.

**뮤테이션 실패 시 에러 피드백 없음**
API가 4xx/5xx를 반환해도 사용자에게 토스트/알림/인라인 에러 메시지가 표시되지 않음. 사용자는 저장이 실패했는지 알 수 없음.

### 우선순위 낮음

**대시보드 노무비 필터는 프론트 연산**
급여 기간의 날짜 겹침 필터(`ps <= toDate && pe >= fromDate`)를 백엔드 없이 전체 기간 목록을 받아 프론트에서 계산. 기간이 많아지면 비효율.

**`settings/page.tsx` 미완성**
사이드바 네비게이션에 설정 메뉴가 있으나 실제 기능 없음.

**다크 모드 미완성**
`ThemeProvider`와 CSS 변수는 구성되어 있으나 일부 컴포넌트가 `text-gray-900`, `bg-white` 등 하드코딩 Tailwind 클래스를 사용해 테마를 무시함. 완전한 다크 모드 지원을 위해 전체 컴포넌트 점검 필요.

**테스트 없음**
백엔드 서비스, 프론트엔드 훅 모두 단위/통합 테스트 없음. 급여 계산, 출근 upsert 등 핵심 비즈니스 로직이 무검증 상태.
