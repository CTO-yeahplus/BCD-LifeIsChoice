-- S0.2.1: 스토리 그래프 스키마 (works/episodes/nodes/choices/edges/flags/endings)
-- GDD 03_GDD.md §3(스토리텔링 게임성) 요구사항을 데이터로 표현한다.
--   §3.1 선택 시스템 3계층(L1 무료/L2 프리미엄/L3 자유입력)      -> choices.tier
--   §3.2 관계·상태(호감도 게이지/평판 플래그) + 지연 발현(2~3회차 뒤) -> flags, flag_effects
--   §3.3 엔딩 등급(노멀/해피/히든)·희귀도·엔딩 도달 조건            -> endings, ending_conditions
--   §3.4 회차 구조(컷 25~40개, 분기점, 클리프행어)                 -> episodes, story_nodes
-- 선행: 20260713000000_init_extensions.sql (uuid-ossp/pgcrypto). 의존 스토리: S0.1.1(blocked) —
-- 이 마이그레이션은 실제 Supabase 프로젝트가 아직 없어 `supabase db push`로 적용 검증은 못했다
-- (문법은 자체 리뷰만 완료). 프로젝트 생성 후 dev 환경에 가장 먼저 적용해 검증할 것.

-- ---------------------------------------------------------------------------
-- 공통: updated_at 자동 갱신 트리거 함수
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- works — 작품
-- ---------------------------------------------------------------------------
create table public.works (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  synopsis text,
  genre_tags text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  creator_id uuid, -- TODO(BLOCKED): auth.users FK — 창작자 계정 체계(S1.x)가 생기면 not null + FK 추가
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger works_set_updated_at
  before update on public.works
  for each row execute function public.set_updated_at();

comment on table public.works is 'GDD §1~3: 작품(로판 그래픽 노벨) 단위. 회차·캐릭터·플래그·엔딩의 최상위 컨테이너.';

-- ---------------------------------------------------------------------------
-- characters — 등장인물(공략 대상 포함). GDD §3.2 호감도는 캐릭터별 게이지.
-- ---------------------------------------------------------------------------
create table public.characters (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  name text not null,
  role text not null default 'love_interest' check (role in ('protagonist', 'love_interest', 'supporting')),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index characters_work_id_idx on public.characters(work_id);

comment on table public.characters is 'GDD §3.2: MVP 기준 작품당 공략캐 2~3명. protagonist는 시점 인물(선택형이라 대사 없을 수 있음).';

-- ---------------------------------------------------------------------------
-- episodes — 회차
-- ---------------------------------------------------------------------------
create table public.episodes (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  episode_no int not null check (episode_no > 0),
  title text not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (work_id, episode_no)
);

create index episodes_work_id_idx on public.episodes(work_id);

comment on table public.episodes is 'GDD §3.4: 회차당 컷 25~40개 목표(운영 가이드, DB 제약은 아님). 반드시 클리프행어로 종료 권장.';

-- ---------------------------------------------------------------------------
-- story_nodes — 컷/씬 단위 노드 (그래프의 정점)
-- ---------------------------------------------------------------------------
create table public.story_nodes (
  id uuid primary key default gen_random_uuid(),
  episode_id uuid not null references public.episodes(id) on delete cascade,
  node_key text not null, -- 창작자 에디터용 사람이 읽는 키, 예: "1-03"
  cut_order int not null,
  node_type text not null default 'scene' check (node_type in ('scene', 'choice_point', 'ending')),
  speaker_character_id uuid references public.characters(id),
  dialogue text,
  image_ref text, -- art/ 파이프라인 산출물 참조 (S0.3.x 앵커·합성 결과물 경로/ID)
  is_cliffhanger boolean not null default false,
  created_at timestamptz not null default now(),
  unique (episode_id, node_key),
  unique (episode_id, cut_order)
);

create index story_nodes_episode_id_idx on public.story_nodes(episode_id);

comment on table public.story_nodes is 'GDD §3.4: 그래프 정점. node_type=ending인 노드는 endings 테이블과 1:1 연결.';

-- ---------------------------------------------------------------------------
-- choices — 선택지 (GDD §3.1 3계층)
-- ---------------------------------------------------------------------------
create table public.choices (
  id uuid primary key default gen_random_uuid(),
  node_id uuid not null references public.story_nodes(id) on delete cascade,
  tier text not null check (tier in ('L1_free', 'L2_premium', 'L3_freeform')),
  label text, -- L3(자유입력)는 고정 라벨 없이 placeholder 문구만 가질 수 있어 nullable
  coin_cost int not null default 0 check (coin_cost >= 0),
  sort_order int not null default 0,
  requires_subscription boolean not null default false, -- GDD §4.2: L3 무제한은 구독 전용(월1회 무료체험 예외는 애플리케이션 레이어에서 처리)
  created_at timestamptz not null default now(),
  check (tier <> 'L2_premium' or coin_cost > 0) -- GDD §4.1: 프리미엄 선택지는 코인 소비가 전제
);

create index choices_node_id_idx on public.choices(node_id);

comment on table public.choices is 'GDD §3.1: L1 무료/L2 프리미엄(코인)/L3 자유입력(구독). L2는 "생존"이 아니라 "심화"만 판다는 원칙은 콘텐츠 설계 레벨에서 강제.';

-- ---------------------------------------------------------------------------
-- story_edges — 그래프 간선 (노드 -> 노드 이동 경로)
-- ---------------------------------------------------------------------------
create table public.story_edges (
  id uuid primary key default gen_random_uuid(),
  from_node_id uuid not null references public.story_nodes(id) on delete cascade,
  to_node_id uuid not null references public.story_nodes(id) on delete cascade,
  choice_id uuid references public.choices(id) on delete cascade, -- null = 선택 없는 자동 순차 진행
  edge_type text not null default 'choice' check (edge_type in ('choice', 'auto')),
  created_at timestamptz not null default now(),
  check (from_node_id <> to_node_id),
  check (edge_type <> 'choice' or choice_id is not null),
  check (edge_type <> 'auto' or choice_id is null)
);

create index story_edges_from_node_id_idx on public.story_edges(from_node_id);
create index story_edges_to_node_id_idx on public.story_edges(to_node_id);
create index story_edges_choice_id_idx on public.story_edges(choice_id);

comment on table public.story_edges is 'GDD §3.3 "분기 지도"(내가 간 길/못 간 길)를 렌더링하는 원본 그래프 구조.';

-- ---------------------------------------------------------------------------
-- flags — 관계 게이지 / 평판 플래그 / 스토리 플래그 정의 (work 단위)
-- ---------------------------------------------------------------------------
create table public.flags (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  key text not null, -- 예: "affinity.male_lead", "reputation.court_trust", "flag.knows_secret"
  flag_type text not null check (flag_type in ('affinity_gauge', 'reputation', 'story_flag')),
  character_id uuid references public.characters(id), -- affinity_gauge 전용: 대상 공략캐
  label text not null,
  min_value int not null default 0,
  max_value int not null default 100,
  stage_thresholds jsonb not null default '[]'::jsonb, -- affinity_gauge 전용: [{"stage":"경계","min":0}, {"stage":"흥미","min":20}, ...] (GDD §3.2: 경계→흥미→신뢰→연모→헌신)
  created_at timestamptz not null default now(),
  unique (work_id, key),
  check (flag_type <> 'affinity_gauge' or character_id is not null)
);

create index flags_work_id_idx on public.flags(work_id);

comment on table public.flags is 'GDD §3.2: affinity_gauge(호감도, 캐릭터별 게이지)·reputation(평판/신분, 플래그 축)·story_flag(단순 boolean 사건 플래그) 3종.';

-- ---------------------------------------------------------------------------
-- flag_effects — 선택/노드가 플래그에 주는 효과 (즉시 또는 지연 발현)
-- ---------------------------------------------------------------------------
create table public.flag_effects (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  source_choice_id uuid references public.choices(id) on delete cascade,
  source_node_id uuid references public.story_nodes(id) on delete cascade,
  flag_id uuid not null references public.flags(id) on delete cascade,
  delta int not null default 0, -- affinity_gauge/reputation 증감폭
  set_story_flag boolean, -- flag_type=story_flag일 때 세팅할 값
  trigger_mode text not null default 'immediate' check (trigger_mode in ('immediate', 'deferred')),
  deferred_episode_offset int, -- GDD §3.2: "2~3회차 뒤" 같은 상대 오프셋
  deferred_target_episode_id uuid references public.episodes(id), -- 또는 특정 회차 직접 지정
  created_at timestamptz not null default now(),
  check (source_choice_id is not null or source_node_id is not null),
  check (trigger_mode <> 'deferred' or deferred_episode_offset is not null or deferred_target_episode_id is not null)
);

create index flag_effects_flag_id_idx on public.flag_effects(flag_id);
create index flag_effects_source_choice_id_idx on public.flag_effects(source_choice_id);
create index flag_effects_deferred_target_episode_id_idx on public.flag_effects(deferred_target_episode_id);

comment on table public.flag_effects is 'GDD §3.2 지연 발현 규칙(선택의 30% 이상 지연) + "선택 회고" 기능(엔딩 시 결정적 선택 3개 리플레이)의 원본 데이터.';

-- ---------------------------------------------------------------------------
-- endings — 엔딩 (GDD §3.3)
-- ---------------------------------------------------------------------------
create table public.endings (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  ending_node_id uuid not null references public.story_nodes(id),
  title text not null,
  grade text not null check (grade in ('normal', 'happy', 'hidden')), -- GDD §3.3: 노멀 2~3 / 해피(공략캐별 1) / 히든 1~2, 작품당 5~8종
  route_character_id uuid references public.characters(id), -- happy 엔딩은 공략캐 1:1
  rarity_display boolean not null default true, -- "이 엔딩에 도달한 독자 X%" 표기 여부
  created_at timestamptz not null default now(),
  unique (work_id, ending_node_id),
  check (grade <> 'happy' or route_character_id is not null)
);

create index endings_work_id_idx on public.endings(work_id);

comment on table public.endings is 'GDD §3.3: 엔딩 도달 시 "나의 그래픽 노벨 제본"·분기 지도·희귀도 표기의 기준 엔티티.';

-- ---------------------------------------------------------------------------
-- ending_conditions — 엔딩 도달 조건 (특정 플래그 조합, 주로 히든 엔딩)
-- ---------------------------------------------------------------------------
create table public.ending_conditions (
  id uuid primary key default gen_random_uuid(),
  ending_id uuid not null references public.endings(id) on delete cascade,
  flag_id uuid not null references public.flags(id) on delete cascade,
  operator text not null check (operator in ('gte', 'lte', 'eq', 'neq')),
  value_int int,
  value_bool boolean,
  created_at timestamptz not null default now(),
  check (value_int is not null or value_bool is not null)
);

create index ending_conditions_ending_id_idx on public.ending_conditions(ending_id);

comment on table public.ending_conditions is 'GDD §3.3: 히든 엔딩 = "특정 플래그 조합". 한 ending에 조건 row가 여러 개면 AND 결합.';

-- ---------------------------------------------------------------------------
-- RLS: 발행된 콘텐츠는 누구나 읽기 가능. 쓰기 정책은 창작자 인증 체계(추후 스토리) 확정 후 추가.
-- 서비스 role key(백엔드/Edge Function)는 RLS 우회이므로 콘텐츠 파이프라인은 그대로 동작.
-- ---------------------------------------------------------------------------
alter table public.works enable row level security;
alter table public.characters enable row level security;
alter table public.episodes enable row level security;
alter table public.story_nodes enable row level security;
alter table public.choices enable row level security;
alter table public.story_edges enable row level security;
alter table public.flags enable row level security;
alter table public.flag_effects enable row level security;
alter table public.endings enable row level security;
alter table public.ending_conditions enable row level security;

create policy "published works are publicly readable"
  on public.works for select
  using (status = 'published');

create policy "characters of published works are publicly readable"
  on public.characters for select
  using (exists (
    select 1 from public.works w
    where w.id = characters.work_id and w.status = 'published'
  ));

create policy "published episodes are publicly readable"
  on public.episodes for select
  using (status = 'published');

create policy "nodes of published episodes are publicly readable"
  on public.story_nodes for select
  using (exists (
    select 1 from public.episodes e
    where e.id = story_nodes.episode_id and e.status = 'published'
  ));

create policy "choices of published episodes are publicly readable"
  on public.choices for select
  using (exists (
    select 1 from public.story_nodes n
    join public.episodes e on e.id = n.episode_id
    where n.id = choices.node_id and e.status = 'published'
  ));

create policy "edges of published episodes are publicly readable"
  on public.story_edges for select
  using (exists (
    select 1 from public.story_nodes n
    join public.episodes e on e.id = n.episode_id
    where n.id = story_edges.from_node_id and e.status = 'published'
  ));

create policy "flags of published works are publicly readable"
  on public.flags for select
  using (exists (
    select 1 from public.works w
    where w.id = flags.work_id and w.status = 'published'
  ));

create policy "flag effects of published works are publicly readable"
  on public.flag_effects for select
  using (exists (
    select 1 from public.works w
    where w.id = flag_effects.work_id and w.status = 'published'
  ));

create policy "endings of published works are publicly readable"
  on public.endings for select
  using (exists (
    select 1 from public.works w
    where w.id = endings.work_id and w.status = 'published'
  ));

create policy "ending conditions of published works are publicly readable"
  on public.ending_conditions for select
  using (exists (
    select 1 from public.endings en
    join public.works w on w.id = en.work_id
    where en.id = ending_conditions.ending_id and w.status = 'published'
  ));

-- TODO(BLOCKED): 창작자 쓰기 정책(INSERT/UPDATE/DELETE)은 auth.users + creator role 체계가
-- 확정되는 스토리(S1.x, 백로그에 아직 미배정)에서 추가한다. 그 전까지 콘텐츠 적재는 service_role
-- (CI/시드 스크립트, Edge Function)로만 수행한다.
