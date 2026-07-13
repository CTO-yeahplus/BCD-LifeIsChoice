-- S6.3.1: 시즌 이벤트·서브장르 확장 — 시즌/서브장르 데이터 모델
-- 참조: ops/SEASON_SUBGENRE_EXPANSION_PLAN.md §1(서브장르 4종 통제 어휘), §2(시즌 순환 캘린더), §4(스키마 설계)
-- 선행: 20260713010000_story_graph_schema.sql (works 테이블)
-- 의존 스토리: S0.1.1(blocked) — 실제 Supabase 프로젝트가 아직 없어 `supabase db push` 적용 검증은
-- 못했다(문법은 pglast로 파싱 검증만 완료). 프로젝트 생성 후 dev 환경에 적용해 검증할 것.

-- ---------------------------------------------------------------------------
-- works.subgenre_code — 시즌 배정의 기준이 되는 주 서브장르 (통제 어휘)
-- genre_tags(자유 태깅, 예: 로맨스/판타지 등 부가 태그)와는 별도로 유지한다.
-- ---------------------------------------------------------------------------
alter table public.works
  add column subgenre_code text
    check (subgenre_code in ('regression', 'possession', 'contract', 'childcare'));

comment on column public.works.subgenre_code is
  'S6.3.1: 로판 4대 서브장르 통제 어휘. regression=회귀물, possession=빙의물, contract=계약결혼물, childcare=육아물(빙의+육아). ops/SEASON_SUBGENRE_EXPANSION_PLAN.md §1 참조. NULL 허용(서브장르 미분류 작품 대응).';

create index works_subgenre_code_idx on public.works(subgenre_code);

-- ---------------------------------------------------------------------------
-- content_seasons — 시즌 이벤트 정의(주력 서브장르·기간·테마)
-- ---------------------------------------------------------------------------
create table public.content_seasons (
  id uuid primary key default gen_random_uuid(),
  season_code text not null unique, -- 예: 'S1', 'S2' (ops 문서 §2.2 캘린더의 시즌 번호)
  theme_name text not null, -- 예: '우리, 계약할까요?'
  primary_subgenre_code text not null
    check (primary_subgenre_code in ('regression', 'possession', 'contract', 'childcare')),
  starts_on date,
  ends_on date,
  status text not null default 'planned'
    check (status in ('planned', 'active', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint content_seasons_date_order check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

create trigger content_seasons_set_updated_at
  before update on public.content_seasons
  for each row execute function public.set_updated_at();

comment on table public.content_seasons is
  'S6.3.1: 8주 단위 시즌 이벤트. ops/SEASON_SUBGENRE_EXPANSION_PLAN.md §2.2의 12개월 순환 캘린더를 데이터로 표현. starts_on/ends_on은 실제 출시 계획 확정(S4.1.3 시드 계약 체결) 후 채운다.';

-- ---------------------------------------------------------------------------
-- season_work_assignments — 작품↔시즌 N:M (한 작품이 여러 시즌 프로모션에 재등장 가능)
-- ---------------------------------------------------------------------------
create table public.season_work_assignments (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.content_seasons(id) on delete cascade,
  work_id uuid not null references public.works(id) on delete cascade,
  role text not null default 'featured'
    check (role in ('featured', 'steady_seller', 'promo_discount')),
  assigned_at timestamptz not null default now(),
  unique (season_id, work_id, role)
);

create index season_work_assignments_season_id_idx on public.season_work_assignments(season_id);
create index season_work_assignments_work_id_idx on public.season_work_assignments(work_id);

comment on table public.season_work_assignments is
  'S6.3.1: 시즌별 라인업. role=featured(신작 주력)/steady_seller(기존 스테디셀러 유지)/promo_discount(할인 프로모션 대상).';

-- ---------------------------------------------------------------------------
-- 발행 콘텐츠 공개 읽기 정책과 동일한 원칙: 시즌 정보는 공개 데이터(마케팅/스토어 노출용)
-- ---------------------------------------------------------------------------
alter table public.content_seasons enable row level security;
alter table public.season_work_assignments enable row level security;

create policy content_seasons_public_read on public.content_seasons
  for select using (status in ('active', 'completed'));

create policy season_work_assignments_public_read on public.season_work_assignments
  for select using (
    exists (
      select 1 from public.content_seasons cs
      where cs.id = season_work_assignments.season_id
        and cs.status in ('active', 'completed')
    )
  );

-- TODO(BLOCKED): 창작자/운영자 쓰기 RLS 정책은 auth 체계 확정 스토리(S1.1.1, 미배정 관리자 role) 이후 추가.
-- 현재는 service role(Edge Function) 경유 쓰기만 가정.
