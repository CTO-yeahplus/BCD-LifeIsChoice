# 자율개발 진행 로그 (BCD)

> 최신 실행이 맨 위. 각 실행은 `AGENT_RUNBOOK.md` 절차를 따른다.
> 상태 원장: `backlog_state.json` · 총 108 스토리 · 간격 30분.

## 진행률
- pending: 104 · in_progress: 0 · done: 0 · blocked: 4
- 현재 스프린트: S0 (파운데이션 & 이미지 PoC)

---

### 2026-07-13 02:54 UTC — 실행 #3: S0.3.1 착수 → blocked
- `S0.3.1`(이미지 API 후보 2~3종 실배선 + character ref 검증): 2026-07 시점 조사로 후보 확정 — OpenAI `gpt-image-2`(images.edit, 레퍼런스 최대 16장), Google `gemini-3.1-flash-image`(Nano Banana 2, 레퍼런스 최대 14장·최대 5인 동일성), Ideogram 4.0(`character_reference_images` 파라미터, 캐릭터 동일성 전용 기능). Midjourney는 공식 API 부재로 제외.
- 자율 구현 완료: `art/image_poc/`(공용 인터페이스 `types.js`, 프롬프트 빌더 `prompts.js`, 3개 provider 클라이언트, mock 클라이언트, CLI 러너 `runAnchorPoC.js`), `test/dryRun.test.js`(`node --test` 6/6 통과 — 8샷 순회·mock 파일생성·blocked 에러 메시지·15금 정책 문구 포함 검증), `art/image_poc/README.md`, 루트 `.env.example`에 3개 키 추가, `.gitignore`에 PoC 산출물 제외 규칙 추가.
- 상태: `blocked`. 사유: (1) 3개 API 키 전부 미보유, (2) 이번 실행 샌드박스가 `api.openai.com`/`generativelanguage.googleapis.com`/`api.ideogram.ai`를 네트워크 allowlist로 차단(`blocked-by-allowlist`) — 키가 있어도 이 샌드박스에서는 실호출 검증 불가. CI(S0.1.3)나 사람 로컬 환경에서는 제약이 없을 가능성 높음.
- 다음 후보: 나머지 workable 없음(`S0.1.3`/`S0.2.2`/`S0.4.1`/`S0.3.2`는 모두 blocked 스토리에 의존해 상속 대기). 사람이 Supabase 프로젝트 생성(S0.1.1) 또는 이미지 API 키(S0.3.1) 중 하나만 풀어도 다음 실행이 실질 진전 가능.
- ⏳ push 대기: `.env`에 GitHub 크리덴셜 미설정. 로컬 커밋만 유지.

---

### 2026-07-13 02:40 UTC — 실행 #2: S0.1.2, S0.2.1 착수 → 둘 다 blocked
- `S0.1.2`(Flutter 모노레포+flavor+Riverpod): 샌드박스 네트워크가 github.com만 허용해(pub.dev·storage.googleapis.com·dl.google.com 차단) Flutter SDK 자체를 못 받아 `flutter create`/`pub get`/`run` 실행·검증 불가. `app/lib` 전체(3-flavor 엔트리포인트, bootstrap, Riverpod env provider, --dart-define 기반 Supabase 배선), `test/widget_test.dart`, `pubspec.yaml`, Android 3-flavor Gradle 전체(build.gradle×2, settings.gradle, AndroidManifest, MainActivity.kt, styles/launch_background, gradle-wrapper.properties), iOS 3종 xcconfig, `app/README.md`(사람 작업 절차)는 자율 구현 완료.
- `S0.2.1`(스토리 그래프 스키마): `supabase/migrations/20260713010000_story_graph_schema.sql`(10테이블: works/characters/episodes/story_nodes/choices/story_edges/flags/flag_effects/endings/ending_conditions, GDD §3 전 항목 매핑 + 발행콘텐츠 공개읽기 RLS) + `supabase/STORY_GRAPH_ERD.md` 완성. `pglast`(libpg_query)로 전체 55문 구문 파싱 검증 완료(PARSE_OK). 단, 실제 DB 미보유(S0.1.1과 동일 블로커)로 적용(`supabase db push`) 자체는 미검증.
- 둘 다 상태: `blocked`. 공통 근본 원인: (1) S0.1.2는 샌드박스 네트워크 allowlist, (2) S0.2.1은 S0.1.1의 Supabase 프로젝트 미생성. 세부는 `backlog_state.json` note 참고.
- 다음 후보: `S0.1.3`(S0.1.1·S0.1.2 의존이라 여전히 blocked 상속) 대신 `S0.3.1`(이미지 API PoC) → `S0.4.1`(S0.1.1 의존, blocked 상속)도 skip 예상. 실질적 다음 workable: `S0.3.1`.
- ⏳ push 대기: `.env`에 GitHub 크리덴셜 미설정. 로컬 커밋만 유지.

### 2026-07-13 02:17 UTC — 실행 #1: S0.1.1 착수 → blocked
- `S0.1.1` (Supabase 3환경 + 시크릿 관리): 외부 Supabase 계정/프로젝트 필요로 100% 완료 불가. 가능한 부분 자율 구현:
  - `supabase/config.toml` (로컬 CLI 설정), `supabase/migrations/20260713000000_init_extensions.sql` (베이스라인 마이그레이션, extension + health_check 뷰)
  - `supabase/functions/health/index.ts` (환경별 연결확인 Edge Function, TODO(BLOCKED) 표시)
  - `scripts/check_env.sh` (3환경 REST 헬스체크 스크립트, 크리덴셜 없으면 SKIP·exit 0 — 검증 완료)
  - `dev/infra/SUPABASE_SETUP.md` (사람이 할 일 체크리스트 + 시크릿 관리 설계)
  - `.env.example`에 `SUPABASE_SERVICE_ROLE_KEY_STAGING/PROD` 키 보강
- 상태: `blocked`, note에 필요 크리덴셜 명시(위 참조).
- 다음 후보: `S0.1.2` Flutter 모노레포 스캐폴딩 → `S0.1.3` CI/CD → `S0.2.1` 스토리 그래프 스키마.
- ⏳ push 대기: `.env`에 GitHub 크리덴셜 미설정. 설정 전까지 로컬 커밋만 쌓임.

---

### 2026-07-13 — 스케줄러 세팅 (실행 전 초기 상태)
- BCD 로컬 git 저장소 초기화(main), `dev/` 메타 구성(룰북·상태원장·로그).
- 저장 방식: BCD 로컬 git(영속) + GitHub 원격 push. `.env`에 `GITHUB_REMOTE_URL`·`GITHUB_TOKEN` 넣으면 매 실행 자동 push, 없으면 로컬 커밋만.
- 다음 후보(선택 순서): `S0.1.1` Supabase 3환경 → `S0.1.2` Flutter 스캐폴딩 → `S0.1.3` CI/CD → `S0.2.1` 스토리 그래프 스키마 → `S0.2.2` 플레이어 상태 스키마.
- 30분 간격 자율개발 스케줄러 등록됨. 첫 실행부터 위 순서로 착수.
- ⏳ push 대기: `.env`에 GitHub 크리덴셜 미설정. 설정 전까지 로컬 커밋만 쌓임.
