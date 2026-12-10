@AGENTS.md

# 학원 시간표 한판뜨기 · 작업 규칙

학부모가 아이들의 학원·방과후·특강 일정을 한 화면(주간/월간)에 정리하고, 아이와 공유하고, 아이에게 리마인드하는 반응형 웹앱의 MVP입니다.

## 먼저 읽을 문서

기능을 만들거나 바꾸기 전에 `docs/`의 기획 문서를 먼저 확인하고, 문서와 다르게 만들어야 하면 이유를 PR에 적습니다.

- `docs/01_market.md` 시장조사: 문제 정의, 경쟁 서비스, 차별화 가설
- `docs/02_interview.md` 사용자 조사: 학부모 설문과 응답 정리
- `docs/03_domain-story.md` 도메인 스토리: 수업 등록부터 변경·휴강·보강까지
- `docs/04_prd.md` MVP 요구사항: 핵심 기능, 화면 흐름, 데이터, 검수 기준 (기능 범위의 기준 문서)

## 기술 스택

- Next.js (App Router, TypeScript) + Tailwind CSS
- Supabase (로그인, 데이터 저장) · 클라이언트는 `lib/supabase/`, 테이블은 `supabase/migrations/`. 연결 상태는 `/status`에서 확인
- Vercel 배포: `main`에 합쳐지면 자동으로 배포됩니다 (timetable-hanpan.vercel.app)
- 로그인은 보호자 Google 로그인, Google 캘린더는 한 방향(앱 → Google) 연동이 초안 결정입니다 (PRD 참고)

## 폴더 구조

- `app/` 화면과 라우트 (App Router)
- `public/` 이미지 등 정적 파일
- `lib/supabase/` Supabase 클라이언트 (`client.ts` 브라우저용, `server.ts` 서버용, `proxy.ts` 세션 갱신)
- `proxy.ts` 요청마다 로그인 세션을 갱신합니다 (Next.js 16에서 middleware 대신 proxy)
- `supabase/migrations/` 데이터베이스 테이블 정의 SQL. 테이블을 바꿀 때는 새 파일을 추가합니다
- `.env.example` 필요한 환경 변수 목록
- `docs/` 기획 문서 (번호 순서 유지: 01, 02, 03, 04 …)
- `.claude/launch.json` Claude 미리보기용 개발 서버 설정 (`npm run dev`, 3000번 포트)
- 경로 별칭 `@/*`는 저장소 루트를 가리킵니다 (예: `@/app/...`)

## 작업 방식

- `main`에 바로 올리지 않습니다. 항상 새 브랜치에서 작업하고 PR을 엽니다.
- `main`에 합치면 바로 배포되므로, PR 합치기는 담당자(Soap)의 확인을 받은 뒤에만 합니다.
- PR을 열기 전에 `npm run lint`와 `npm run build`가 통과하는지 확인합니다.
- 비밀값(API 키, Supabase 키 등)은 커밋하지 않습니다. `.env.local`에 두고 Vercel 환경 변수로 설정합니다.
- 기능은 PRD의 MVP 범위 안에서만 만들고, 범위 밖 아이디어는 PR 설명이나 문서에 메모로 남깁니다.

## 소통

- 담당자는 개발자가 아닙니다. 설명·PR 설명·커밋 메시지는 한국어로, 쉽고 짧게 씁니다.
- 화면 문구는 한국어로 작성합니다.
