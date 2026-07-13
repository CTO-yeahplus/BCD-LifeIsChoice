# Supabase 3환경 + 시크릿 관리 (S0.1.1)

## 목표 (DoD)
- dev / staging / prod 3개 Supabase 프로젝트에 앱이 접속 성공
- 시크릿은 Secret Manager(GitHub Actions repository secrets)로 관리, 저장소에 평문 커밋 금지

## 현재 상태
- ⛔ **BLOCKED**: 실제 Supabase 프로젝트 3개(dev/staging/prod)가 아직 생성되지 않음 — 사람이 Supabase 계정으로 생성 필요.
- 자율 구현 완료분: 로컬 CLI 설정(`supabase/config.toml`), 베이스라인 마이그레이션(`supabase/migrations/20260713000000_init_extensions.sql`), 헬스체크 Edge Function(`supabase/functions/health/`), 3환경 연결 검증 스크립트(`scripts/check_env.sh`), 시크릿 네이밍 규약(`.env.example`).

## 사람이 해야 할 일 (외부 자격증명 필요)
1. https://supabase.com 에서 프로젝트 3개 생성: `bcd-dev`, `bcd-staging`, `bcd-prod`.
2. 각 프로젝트의 Project URL / anon key / service role key를 확보.
3. 로컬 검증용: 저장소 루트에 `.env` 생성(커밋 금지, `.gitignore`에 이미 포함) 후 아래 값 채움:
   ```
   SUPABASE_URL_DEV=...
   SUPABASE_ANON_KEY_DEV=...
   SUPABASE_SERVICE_ROLE_KEY_DEV=...
   SUPABASE_URL_STAGING=...
   SUPABASE_ANON_KEY_STAGING=...
   SUPABASE_SERVICE_ROLE_KEY_STAGING=...
   SUPABASE_URL_PROD=...
   SUPABASE_ANON_KEY_PROD=...
   SUPABASE_SERVICE_ROLE_KEY_PROD=...
   ```
4. `./scripts/check_env.sh` 실행해 3환경 모두 `OK`인지 확인.
5. GitHub 저장소 Settings → Secrets and variables → Actions 에 동일 키 이름으로 등록(S0.1.3 CI/CD에서 마이그레이션 자동적용 시 사용).

## 시크릿 관리 방식 (Secret Manager)
- **로컬 개발**: `.env` (gitignore 처리됨, 절대 커밋 금지).
- **CI/CD**: GitHub Actions repository secrets — `SUPABASE_URL_DEV` 등 `.env.example`과 동일한 키 이름 사용. 워크플로에서 `secrets.SUPABASE_URL_DEV` 형태로 주입 (S0.1.3에서 워크플로 구현).
- **Edge Functions**: Supabase 프로젝트별 Function secrets(`supabase secrets set`)로 별도 관리 — 프로젝트 생성 후 사람이 1회 설정.
- 서비스 role key는 서버/CI 전용이며 Flutter 클라이언트 번들에는 절대 포함하지 않는다(anon key + RLS만 사용).

## 마이그레이션 적용 방법 (프로젝트 생성 후)
```bash
supabase link --project-ref <dev-project-ref>
supabase db push
```
동일하게 staging/prod에 반복 적용(순서: dev 검증 → staging → prod).

## 완료 조건 재확인 체크리스트
- [ ] 3개 Supabase 프로젝트 생성
- [ ] `.env` 채움 + `scripts/check_env.sh` 3환경 모두 OK
- [ ] GitHub Actions secrets 등록
- [ ] `supabase db push`로 베이스라인 마이그레이션 3환경 적용
- [ ] 완료 시 `dev/backlog_state.json`의 `S0.1.1` status를 `done`으로 갱신하고 커밋 해시 기록
