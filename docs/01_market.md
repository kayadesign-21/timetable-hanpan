# 시간표 한판뜨기 시장조사 초안

2026-12-05 · v0.3

## 배경과 문제 정의

방학 시간표를 직접 정리하면서 학원마다 다른 개강일, 정규 수업과 특강, 장소별 색상, 변경된 일정을 여러 번 수정했던 경험에서 출발한다. 본인의 경험과 니즈를 바탕으로 한 사례다.

**[확정 · 제품 방향]** 학원과 학교 방과후 수업을 같은 주간 시간표에서 시각화한다. 방학을 첫 사용 상황으로 삼고, 학기와 자녀를 전환해 볼 수 있게 한다. 한 번 등록한 일정은 Google Calendar에 자동 반영하고 수업 시작 10분 전 알림을 설정한다.

| 우선순위 | 문제 가설 |
| --- | --- |
| 핵심 · 시각화 | 학원과 학교의 안내가 흩어져 있고 수업 기간이 달라 주차별 실제 수업과 겹치는 시간을 빠르게 파악하기 어렵다. |
| 보조 · 등록 | 안내 내용을 시간표에 옮긴 뒤 개인 캘린더에 다시 입력하는 작업이 생긴다. |
| 보조 · 변경 | 휴강·보강이나 시간 변경을 두 곳에 반영하는 과정에서 누락이나 중복이 생긴다. |

**[확정 · 초기 타깃]** 여러 학원 또는 학교 방과후 수업을 관리하는 초·중·고등학생 학부모. **[가설]** 방학 특강을 추가하거나 두 자녀 이상의 일정을 관리할 때 효용이 커진다.

## 경쟁 서비스와 대체 수단

2026-12-05 공개 스토어 설명 기준. ‘공개 확인’은 게시자가 명시한 기능이며, 설치와 동작 시험은 수행하지 않았다. ‘미확인’은 기능 유무를 판단할 근거가 부족한 항목이다.

| 서비스 | 공개 확인 | 미확인 |
| --- | --- | --- |
| 아이타임 | 자녀별 주간 시간표, 학원별 색, 겹침 확인, 휴강·보강, 학원비 결제일 알림과 가족 공유 | Google Calendar 자동 반영, 학교 방과후 유형, 수업 10분 전 알림. [App Store](https://apps.apple.com/kr/app/id6820351484) |
| 아이시간 | 자녀별 카드형 일정, 학원·학교별 방학 기간 설정, 방학 중 수업 알림 중지 | Google Calendar 자동 반영, 방과후 통합 주간 격자, 수업 10분 전 알림. [App Store](https://apps.apple.com/kr/app/id6762457101) |
| 골든갭 | 학교 시간표, 자녀별 캘린더, 보강·라이딩 관리. 유료 기능에 AI 시간표 스캔과 .ics 내보내기 명시 | Google Calendar 생성·변경·삭제 자동 반영, 학교 방과후 유형, 수업 10분 전 알림. [App Store](https://apps.apple.com/kr/app/id6759603617) · [Google Play](https://play.google.com/store/apps/details?id=com.sosisters.studay) |
| 타임스프레드 | 시간표, 앱 내 캘린더, 반복 일정, 색과 일정 알림 | 자녀·방학/학기별 관리, Google Calendar 자동 반영. [App Store](https://apps.apple.com/kr/app/id457130897) |
| ‘학원 시간표’ | 미확인. 이전 대화에 나온 명칭만으로 앱과 게시자를 특정하기 어렵다. | 사진·문자 입력과 캘린더 동기화 여부. |

메모·스프레드시트와 개인 캘린더를 함께 사용하는 방식도 비교 기준으로 삼는다. 공개 설명만으로 경쟁 서비스의 정확한 동작이나 시간표 한판뜨기의 우위를 확정할 수 없다.

## 차별화 가설과 확인 방법

| 가설 | 확인 방법 |
| --- | --- |
| H1. 자녀별 주간 격자에 개강·종강일을 반영하면 특정 주의 수업, 빈 시간과 충돌을 더 빨리 파악한다. | 같은 가상 시간표로 기존 방식과 시간표 한판뜨기에서 겹침·빈 시간 찾기 소요 시간과 정답 수를 비교한다. |
| H2. 문자에서 추출한 값을 확인하고 한 번 저장하면 정리와 이중 입력에 드는 작업이 줄어든다. | 익명화한 안내 문자로 필수값 추출 정확도, 수정한 필드 수, 등록 소요 시간을 기록한다. |
| H3. 휴강·보강과 변경을 자동 반영하면 캘린더의 누락·중복이 줄어든다. | 같은 변경 시나리오를 실행한 뒤 시간표와 캘린더를 대조한다. |

**[확정 · 조사 범위]** 인터뷰는 생략하고 약 5분 분량의 [학부모 설문](02_interview.md)을 추가한다. 설문은 게시했으며 응답 결과는 집계 후 반영한다. 공개 자료, 기획자의 경험, 익명화한 예시 데이터와 제품 동작 시험도 활용한다. 시장 규모, 수요, 지불 의사는 미검증이다.

[사용자 조사](02_interview.md) · [도메인 스토리](03_domain-story.md) · [PRD](04_prd.md)

## 경쟁 앱 대표 화면

개발사가 공식 스토어에 공개한 스크린샷이다.

| 앱 | 대표 화면 | 비교 관점 |
| --- | --- | --- |
| 타임스프레드 | [주간 시간표](https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/7a/16/80/7a168038-9fe1-0b26-a4c4-c287c3d030bf/6.5_@_IOS_5.png/314x680bb.webp) · [월간 캘린더](https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/31/89/89/318989e1-f3c9-2a79-9d9c-d82e67dc77e2/6.5_@_IOS_4.png/314x680bb.webp) | 요일·시간 축과 색상 블록. [App Store](https://apps.apple.com/kr/app/id457130897) |
| 아이시간 | [오늘 일정](https://play-lh.googleusercontent.com/ra6Jvlcd_SxdwEys0ql86Ebyn8rLS9aiC7WPgCS-kGDelZ6uxtBe9e3Dx1KLvLeZyYNwpvzVN8UwFiYPqYcDSTA=w1052-h592-rw) · [가족 공유](https://play-lh.googleusercontent.com/qaRpkNbeyGQPfPYLg228uZs03K24E4eIF8iPXsog5RHA4YS8oBG0cJiWsnCY8vXkQbe7-35wEMMyVoOz9cxm0oI=w1052-h592-rw) | 하루 일정 확인과 가족 공유. [Google Play](https://play.google.com/store/apps/details?id=com.ssj.finder&hl=ko) |
| 골든갭 | [자녀별 주간 시간표](https://play-lh.googleusercontent.com/mo1VcfaC-4UT1EaQOMqepAdvDNABbWO62lKPzX572AEX9jJ-9C12f6Tyw9WitbiKxX3ti8yGY9CH4qKhOXkaSg=w1052-h592-rw) · [다음 수업 안내](https://play-lh.googleusercontent.com/tr2WDhn10n7LgNE2lgGvhBSwSwjvbAa3qV5cJhj4sRtcCE8bDBPuaHAGc4dGg5bMXON-YsiRGfuLK-8QX8Js-g=w1052-h592-rw) | 자녀 전환과 학교·학원 일정 통합. [Google Play](https://play.google.com/store/apps/details?id=com.sosisters.studay&hl=ko) |
