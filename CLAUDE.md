# CLAUDE.md

건설 현장 관리 멀티테넌트 SaaS 개발 규칙 및 아키텍처 가이드.

---

## 프로젝트 개요

건설 현장 관리용 멀티테넌트 SaaS. 현장 관리, 작업자 관리, 출근 관리, 급여 계산, 자재비 관리 기능 제공.

---

## 기술 스택

### 백엔드 (`api/`)
- NestJS + TypeScript
- Prisma ORM
- PostgreSQL
- JWT 인증 (쿠키 저장)
- 전역 ValidationPipe (whitelist, forbidNonWhitelisted, transform)
- API 접두사: `/api/v1`, 기본 포트: 3000

### 프론트엔드 (`web/`)
- Next.js 15 (App Router) + TypeScript
- TailwindCSS
- TanStack React Query v5
- Axios (인터셉터 적용, `web/lib/api.ts`)
- JWT 토큰은 쿠키로 관리, Axios 인터셉터에서 401 시 `/login` 리다이렉트

---

## 디렉토리 구조

```
construction-saas/
├── api/
│   ├── src/
│   │   ├── common/          # JwtAuthGuard, CurrentUser 데코레이터
│   │   ├── modules/         # sites, workers, attendance, payroll, materials, suppliers, users, tenants
│   │   └── prisma/          # PrismaService / PrismaModule
│   └── prisma/
│       └── schema.prisma
└── web/
    ├── app/
    │   ├── (auth)/          # 로그인, 회원가입
    │   └── (dashboard)/     # 인증 후 전체 페이지
    ├── components/          # SearchableSelect 등 공통 UI
    ├── hooks/               # useWorkers, useAttendance, useSites, usePayroll, useMaterials 등
    ├── lib/                 # api.ts, utils.ts, providers.tsx
    └── types/               # index.ts (공통 인터페이스)
```

---

## 아키텍처 규칙

### 백엔드
- 모듈별 구조: `controller`, `service`, `dto`, `module`
- 비즈니스 로직은 반드시 service에만 위치
- Controller는 thin하게 유지 (라우팅 + 권한 + 파라미터 추출만)
- 서비스 파일은 300줄 이하 권장
- 모든 쿼리에 `tenant_id` 필터링 필수

### 프론트엔드
- 페이지 컴포넌트는 `(dashboard)/` 하위에 위치
- 서버 상태(API 데이터)는 `hooks/` 에서 React Query로 관리
- 페이지는 훅에서 데이터를 받아 렌더링만 담당
- 공통 타입은 `web/types/index.ts` 에 정의

---

## 데이터베이스 규칙

- 컬럼명: `snake_case`
- 모든 테이블: `id`, `created_at`, `updated_at` 필수
- 모든 비즈니스 테이블: `tenant_id` 필수
- Prisma 마이그레이션 사용 (`npx prisma migrate dev`)
- 마이그레이션 전 API 서버 종료 필요 (Windows에서 DLL 잠금 이슈)

---

## 멀티테넌트 규칙

- 모든 비즈니스 테이블에 `tenant_id` 컬럼 존재
- 모든 서비스 메서드에서 `tenant_id` 로 데이터 격리
- `JwtPayload` 에서 `tenant_id` 와 `sub`(userId) 추출
- `@CurrentUser()` 데코레이터로 컨트롤러에서 사용자 정보 접근

---

## 구현된 주요 기능

| 기능 | 상태 |
|---|---|
| 인증 (회원가입/로그인/프로필 수정) | ✅ |
| 현장 CRUD + 상태 관리 | ✅ |
| 작업자 CRUD + 상세 페이지 | ✅ |
| 현장-작업자 배정 | ✅ |
| 출근 코드 설정 (가중치 포함) | ✅ |
| 출근 입력 (일괄 저장, upsert) | ✅ |
| 출근 입력 - 일용직 인라인 빠른 등록 | ✅ |
| 출근 입력 - 현장 최근 출근자 드롭다운 제안 | ✅ |
| 출근 기록 조회 | ✅ |
| 작업자 상세 - 투입현장 (배정+출근기록 통합) | ✅ |
| 급여 기간 생성/확정/삭제 (CONFIRMED 포함) | ✅ |
| 급여 항목 자동 계산 + 수동 오버라이드 | ✅ |
| 자재비 CRUD | ✅ |
| 공급업체 관리 | ✅ |

---

## 주요 모델 필드 특이사항

- `Worker.worker_type`: `"REGULAR"` | `"DAILY"` (기본값 `"DAILY"`)
- `AttendanceCodeRule`: 기본 코드 `D`(정일, weight=1.0) 우선 사용
- `PayrollPeriod.status`: `DRAFT` | `CONFIRMED` — CONFIRMED도 삭제 가능 (강화 경고 후)
- `AttendanceRecord`: `site_id + worker_id + work_date` 유니크 제약 → upsert 사용

---

## 코드 수정 원칙

1. 변경 전 반드시 파일 먼저 읽기
2. 요청된 것만 수정 (불필요한 리팩토링 금지)
3. 현재 아키텍처 유지
4. 보안 취약점 주의 (SQL injection, XSS 등)
5. Prisma 스키마 변경 시 마이그레이션 파일 생성 필수
