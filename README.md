# timetable-hanpan (학원 시간표 한판뜨기)

학원에 방과후에 특강까지. 이번 주 시간표, 한판에 정리하자!

아이마다 다른 학원·방과후 시간표를 한 화면에서 보고, 수업을 넣으면 Google 캘린더에 10분 전 알림까지 자동으로 넣어 주는 MVP예요. 학사일정 사진을 올리면 학기·방학 기간도 한 번에 만들어 줘요.

- 서비스 화면: https://timetable-hanpan.vercel.app/

## 왜 만들었나요

아이들 학원마다 다른 개강일, 정규 수업과 특강, 바뀐 학원 위치 같은 일정을 여러 번 고쳤던 경험에서 출발했어요. 비슷한 서비스는 많지만 일정 입력이 번거롭고 시간 입력 화면이 불편했어요. 그래서 복잡한 기능은 빼고 "시간표를 빠르게 넣고, 한판에 보고, 알림 받기"에 집중했어요.

## 지금 되는 것

- Google로 로그인하고 자녀·기간(학기/방학)을 만들어요.
- 정규·특강·방과후 수업을 요일과 시간으로 넣고, 하루짜리(1회성) 일정도 넣어요.
- 자녀별 주간 시간표를 한 화면에서 봐요.
- Google 캘린더를 연결하면 수업마다 10분 전 알림이 있는 일정이 자동으로 생겨요.
- 학사일정 사진을 올리면 학기·방학 날짜를 읽어서 기간을 한 번에 만들어요(Google Gemini).

## 이렇게 써요

1. 저장소를 컴퓨터에 내려받아요.
2. 폴더에서 처음 한 번만 필요한 프로그램을 설치해요.

   ```bash
   npm install
   ```

3. 폴더에 `.env.local` 파일을 만들고 아래 값을 채워요.

   ```
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   GEMINI_API_KEY=
   ```
4. `supabase/migrations/`의 SQL을 이름 순서대로 Supabase SQL Editor에서 실행해요.
5. 개발 서버를 켜요.

   ```bash
   npm run dev
   ```

6. 브라우저에서 http://localhost:3000 을 열면 "Google로 로그인" 화면이 보여요.

## 폴더 안내

- `AGENTS.md` — Claude가 작업 전에 읽는 규칙이에요.
- `docs/` — 기획 문서예요.
  - [시장조사](docs/01_market.md) · [사용자 조사](docs/02_interview.md) · [도메인 스토리](docs/03_domain-story.md) · [PRD](docs/04_prd.md)
  - [결정사항](docs/decisions.md) — 만들면서 정한 것(D01~D21)
  - [슬라이스 목록](docs/slices.md) — 기능을 작은 단위로 나눈 작업 순서와 진행 상태
- `src/app/` — 화면이에요. `timetable/`이 주간 시간표, `children/`이 자녀·기간·학사일정 사진, `classes/`가 수업 추가예요.
- `src/app/actions/` — 저장·수정 같은 서버 동작이에요.
- `src/lib/` — 시간표 계산, 캘린더 반영, 사진 분석 코드예요.
- `supabase/migrations/` — 데이터베이스 표와 규칙(SQL)이에요.

## 주의

비밀 키(`.env.local`, API 키, 비밀번호)는 코드나 GitHub에 올리지 마세요. 배포(Vercel)에는 Settings → Environment Variables에 따로 넣어요.
