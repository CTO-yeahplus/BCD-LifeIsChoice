-- S3.4.2: 히든 엔딩 힌트 은닉 + 최초발견자 이벤트 리허설
--
-- GDD 매핑:
--   §3.3 히든 엔딩(작품당 1~2, 특정 플래그 조합)은 스포일러 없이 "은닉된 힌트"로만 암시
--   §6 커뮤니티: 특정 엔딩 "최초 발견자" 식별 → 이벤트/보상/커뮤니티 공지
--
-- 의존: S0.2.1 story_graph_schema(20260713010000)의 endings / ending_conditions / flags 테이블.
-- 주의: S0.2.1이 아직 실 DB에 적용되지 않은 상태(S0.1.1 Supabase 프로젝트 미보유)이므로
--       본 마이그레이션도 동일하게 "적용 미검증"이다. 구문은 pglast로 파싱 검증만 완료.

-- ---------------------------------------------------------------------------
-- ending_hints — 히든 엔딩 힌트 은닉 규칙 (GDD §3.3: 스포일러 방지, 점진적 암시)
-- ---------------------------------------------------------------------------
create table public.ending_hints (
  id uuid primary key default gen_random_uuid(),
  ending_id uuid not null references public.endings(id) on delete cascade,
  hint_text text not null,                    -- 플레이어에게 노출될 은닉 힌트 문구(직접적 스포일러 금지)
  reveal_after_attempts int,                   -- 해당 작품 N회 완주 후 힌트 노출(NULL이면 시도횟수 조건 없음)
  reveal_flag_id uuid references public.flags(id), -- 특정 플래그 충족 시 힌트 노출(NULL이면 플래그 조건 없음)
  display_order int not null default 1,        -- 여러 힌트를 단계적으로 공개할 때 순서
  created_at timestamptz not null default now(),
  check (reveal_after_attempts is not null or reveal_flag_id is not null)
);

create index ending_hints_ending_id_idx on public.ending_hints(ending_id);

comment on table public.ending_hints is 'GDD §3.3: 히든 엔딩 힌트는 기본 은닉 상태. reveal_after_attempts(시도횟수) 또는 reveal_flag_id(플래그) 조건 충족 시에만 클라이언트에 노출.';

-- ---------------------------------------------------------------------------
-- ending_discovery_counters — 엔딩별 발견 순번 카운터 (최초발견자 판정용 원자적 증가)
-- ---------------------------------------------------------------------------
create table public.ending_discovery_counters (
  ending_id uuid primary key references public.endings(id) on delete cascade,
  next_rank int not null default 1,
  updated_at timestamptz not null default now()
);

comment on table public.ending_discovery_counters is '엔딩당 1행. record_ending_discovery()가 UPDATE ... RETURNING으로 행 잠금을 걸어 순번을 원자적으로 발급.';

-- ---------------------------------------------------------------------------
-- player_ending_discoveries — 플레이어별 엔딩 최초 도달 기록
-- ---------------------------------------------------------------------------
create table public.player_ending_discoveries (
  id uuid primary key default gen_random_uuid(),
  ending_id uuid not null references public.endings(id) on delete cascade,
  player_id uuid not null references auth.users(id) on delete cascade,
  discovery_rank int not null,                 -- 1 = 최초발견자
  discovered_at timestamptz not null default now(),
  unique (ending_id, player_id)                -- 동일 플레이어 중복 기록 방지(최초 1회만 순번 발급)
);

create index player_ending_discoveries_ending_id_idx on public.player_ending_discoveries(ending_id);
create index player_ending_discoveries_player_id_idx on public.player_ending_discoveries(player_id);
create unique index player_ending_discoveries_first_idx
  on public.player_ending_discoveries(ending_id)
  where discovery_rank = 1;                    -- 엔딩당 "최초발견자"는 정확히 1명

comment on table public.player_ending_discoveries is 'GDD §6: 엔딩별 발견 순번 기록. discovery_rank=1인 행이 "최초발견자 이벤트" 트리거 대상.';

-- ---------------------------------------------------------------------------
-- record_ending_discovery — 발견 기록 + 순번 원자적 발급 (SECURITY DEFINER, 서비스 role/Edge Function 전용)
-- ---------------------------------------------------------------------------
create or replace function public.record_ending_discovery(p_ending_id uuid, p_player_id uuid)
returns table (discovery_rank int, is_first_discoverer boolean, already_recorded boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rank int;
  v_existing int;
begin
  -- 이미 기록된 발견이면 기존 순번 반환(중복 순번 발급 방지)
  select p.discovery_rank into v_existing
  from public.player_ending_discoveries p
  where p.ending_id = p_ending_id and p.player_id = p_player_id;

  if v_existing is not null then
    return query select v_existing, (v_existing = 1), true;
    return;
  end if;

  -- 카운터 행 확보(없으면 생성)
  insert into public.ending_discovery_counters (ending_id)
  values (p_ending_id)
  on conflict (ending_id) do nothing;

  -- 행 잠금을 건 UPDATE로 순번을 원자적으로 발급 (동시 요청 직렬화)
  update public.ending_discovery_counters
  set next_rank = next_rank + 1, updated_at = now()
  where ending_id = p_ending_id
  returning next_rank - 1 into v_rank;

  insert into public.player_ending_discoveries (ending_id, player_id, discovery_rank)
  values (p_ending_id, p_player_id, v_rank);

  return query select v_rank, (v_rank = 1), false;
end;
$$;

comment on function public.record_ending_discovery is 'ending_discovery_counters 행 잠금(UPDATE)으로 동시 요청에서도 순번 중복/누락 없이 발급. rank=1이면 최초발견자 이벤트 트리거.';

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.ending_hints enable row level security;
alter table public.ending_discovery_counters enable row level security;
alter table public.player_ending_discoveries enable row level security;

-- 힌트는 발행된 작품에 한해 공개 읽기 허용(클라이언트가 reveal 조건은 별도 판정)
create policy "ending hints of published works are publicly readable"
  on public.ending_hints for select
  using (
    exists (
      select 1 from public.endings en
      join public.works w on w.id = en.work_id
      where en.id = ending_hints.ending_id and w.status = 'published'
    )
  );

-- 발견 순번 카운터는 집계 성격의 내부 데이터 — 클라이언트 직접 조회 금지(서비스 role만 접근)
-- (select 정책을 두지 않음으로써 기본 거부. 서비스 role key는 RLS 우회)

-- 플레이어는 본인 발견 기록만 조회 가능
create policy "players read own ending discoveries"
  on public.player_ending_discoveries for select
  using (auth.uid() = player_id);

-- 발견 기록의 INSERT/UPDATE는 클라이언트에서 직접 불가 — 반드시 record_ending_discovery()(서비스 role) 경유.
-- (insert 정책을 두지 않음으로써 기본 거부)

-- ---------------------------------------------------------------------------
-- ending_discovery_public_stats — 공개 가능한 집계 뷰(희귀도 표기용, 개인 식별 정보 제외)
-- GDD §3.3 "이 엔딩에 도달한 독자 X%" 표기와 연계
-- ---------------------------------------------------------------------------
create view public.ending_discovery_public_stats as
select
  ending_id,
  count(*) as total_discoveries,
  min(discovered_at) as first_discovered_at
from public.player_ending_discoveries
group by ending_id;

comment on view public.ending_discovery_public_stats is '개인 식별 정보(player_id) 없이 엔딩별 발견 총량만 노출. 희귀도(%) 계산은 애플리케이션 레이어에서 전체 플레이어 수 대비 산출.';
