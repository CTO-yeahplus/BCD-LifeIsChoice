# 스토리 그래프 ERD (S0.2.1)

마이그레이션: `supabase/migrations/20260713010000_story_graph_schema.sql`
검증: 실제 DB 미보유(S0.1.1 blocked)로 `supabase db push` 적용은 못 함. 대신 `pglast`(libpg_query, Postgres 공식 파서 바인딩)로
전체 55개 SQL 문 구문 파싱 검증 완료(PARSE_OK) — dev 프로젝트 생성 즉시 적용 가능한 상태.

## 테이블 관계

```
works 1───* characters
works 1───* episodes 1───* story_nodes 1───* choices
story_nodes 1───* story_edges(from/to) *───1 story_nodes
choices 1───0..1 story_edges (choice_id, edge_type='choice')
works 1───* flags (characters 0..1 — affinity_gauge 전용)
choices/story_nodes 1───* flag_effects *───1 flags
works 1───* endings *───1 story_nodes(ending_node_id) *───0..1 characters(route_character_id)
endings 1───* ending_conditions *───1 flags
works *───0..1 subgenre_code (통제어휘: regression/possession/contract/childcare, S6.3.1)
content_seasons 1───* season_work_assignments *───1 works (S6.3.1, migration 20260713060000)
```

## GDD §3 요구사항 ↔ 스키마 매핑

| GDD 요구사항 | 스키마 |
|---|---|
| §3.1 선택 3계층(L1 무료/L2 코인/L3 자유입력·구독) | `choices.tier` + `coin_cost`(L2 check 제약) + `requires_subscription` |
| §3.1 L2는 "생존 아닌 심화"만 판다 | DB로 강제 불가 — 콘텐츠 가이드 영역. 제약은 `coin_cost > 0`만 보장 |
| §3.2 호감도 게이지(경계→흥미→신뢰→연모→헌신) | `flags.flag_type='affinity_gauge'` + `stage_thresholds`(jsonb) |
| §3.2 평판/신분 플래그 | `flags.flag_type='reputation'` |
| §3.2 지연 발현(2~3회차 뒤) | `flag_effects.trigger_mode='deferred'` + `deferred_episode_offset`/`deferred_target_episode_id` |
| §3.2 선택 회고(결정적 선택 3개) | `flag_effects.source_choice_id`로 역추적 — 별도 랭킹 로직은 애플리케이션 레이어(S1.x) |
| §3.3 엔딩 등급(노멀/해피/히든, 작품당 5~8종) | `endings.grade` + `route_character_id`(happy 전용) |
| §3.3 히든 엔딩 = 특정 플래그 조합 | `ending_conditions`(ending당 여러 row = AND) |
| §3.3 희귀도 표기("도달 독자 X%") | `endings.rarity_display` (실제 % 계산은 플레이어 상태 스키마 S0.2.2 + 집계 쿼리) |
| §3.3 분기 지도(간 길/못 간 길) | `story_edges` 전체 그래프 + 플레이어 진행 기록(S0.2.2) 교집합으로 렌더 |
| §3.4 회차당 컷 25~40, 클리프행어 종료 | `story_nodes.cut_order`(순서) + `is_cliffhanger` (개수 제약은 DB가 아닌 발행 전 검사기 S3.5 영역) |

## 다음 단계
- `S0.2.2` 플레이어 상태 스키마(세션/선택 이력/호감도 실측치/플래그 값/bound_novels)가 이 스키마의 `flags`/`choices`/`endings`를 참조.
- RLS는 읽기(발행 콘텐츠)만 구현됨. 창작자 쓰기 정책은 auth 체계 확정 스토리에서 추가 예정(마이그레이션 파일 내 `TODO(BLOCKED)` 참고).
