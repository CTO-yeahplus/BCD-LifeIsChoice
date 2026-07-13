-- S0.1.1: 초기 베이스라인 — 확장(extension) 활성화
-- 3환경(dev/staging/prod) 모두 동일 마이그레이션을 적용해 스키마 드리프트를 방지한다.
-- 실제 스토리/플레이어 스키마는 S0.2.1 / S0.2.2 마이그레이션에서 추가된다.

create extension if not exists "uuid-ossp" with schema extensions;
create extension if not exists "pgcrypto" with schema extensions;

-- 마이그레이션 적용 이력 확인용 헬스체크 뷰 (scripts/check_env.sh, supabase/functions/health 에서 사용)
create or replace view public.health_check as
select
  now() as checked_at,
  current_database() as database,
  '20260713000000_init_extensions' as last_baseline_migration;

comment on view public.health_check is 'S0.1.1: 환경별 연결 확인용. 실제 스토리 데이터 스키마 아님.';
