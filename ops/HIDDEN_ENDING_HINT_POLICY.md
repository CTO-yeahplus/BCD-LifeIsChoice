# 히든 엔딩 힌트 은닉 + 최초발견자 이벤트 (S3.4.2)

> GDD §3.3(엔딩 등급·희귀도) · §6(커뮤니티) 대응. 상태 원장 ID: `S3.4.2`.

## 1. 목적

히든 엔딩(작품당 1~2종, 특정 플래그 조합으로만 도달)의 존재를 완전히 숨기지 않되 직접적인
스포일러 없이 "은닉된 힌트"로만 암시하고, 특정 엔딩에 최초로 도달한 플레이어를 식별해
커뮤니티 이벤트(보상·공지)로 연결한다.

## 2. 힌트 은닉 규칙

- 힌트는 `ending_hints` 테이블에 저장되며 **기본값은 비노출**이다.
- 노출 조건은 둘 중 하나 이상 설정:
  - `reveal_after_attempts`: 해당 작품을 N회 완주(엔딩 도달)한 플레이어에게 노출
  - `reveal_flag_id`: 특정 플래그를 보유한 플레이어에게만 노출(예: 특정 루트 완료자 전용 힌트)
- 두 조건이 모두 설정된 경우 **AND**로 판정(보수적 = 스포일러 방지 우선).
- 힌트 문구 작성 원칙: 엔딩 도달 조건(플래그 조합)을 직접 명시하지 않고, 분위기·뉘앙스로만
  암시한다(예: "그날 밤 선택을 후회하지 않을 자신이 있다면" 식). 실제 문구는 작가/기획 파트 담당.
- 발행된 작품(`works.status = 'published'`)의 힌트만 공개 읽기 가능(RLS).

## 3. 최초발견자 이벤트

1. 플레이어가 엔딩에 도달하면 클라이언트가 `ending-discovery` Edge Function을 호출.
2. 서버가 `ending_conditions`(플래그 조합) 대비 실제 자격을 검증(클라이언트 위조 방지).
3. `record_ending_discovery()` SQL 함수가 `ending_discovery_counters` 행을 잠그고 순번을
   원자적으로 발급 — 동시에 여러 명이 도달해도 **정확히 1명만** 순번 1(최초발견자)을 받는다.
4. 순번 1이면 `first_discoverer` 이벤트 발생 → 보상 지급·커뮤니티 채널 공지(디스코드/카페 등).
5. 동일 플레이어의 재도달은 `already_recorded=true`로 순번 재발급 없이 멱등 처리.

## 4. 리허설 결과 (오프라인 시뮬레이션)

실 Supabase 프로젝트 미보유(`S0.1.1` 미해결)로 실제 DB 검증은 불가하나, SQL 함수와 동형인
JS 로직(`ops/hidden_ending_rehearsal/rehearsal.mjs`)으로 `node --test`
(`ops/hidden_ending_rehearsal/rehearsal.test.mjs`) 12/12 통과 확인:

| 검증 항목 | 결과 |
|---|---|
| 단일 발견자 → 순번 1 · 최초발견자 이벤트 1건 | ✅ |
| 두 번째 발견자 → 순번 2 · 최초발견자 아님 | ✅ |
| 동일 플레이어 재발견 → 순번 재발급 없음(멱등) | ✅ |
| 엔딩별 독립 카운팅 | ✅ |
| 동시 요청 100명 → 순번 1~100 중복/누락 없음, 최초발견자 정확히 1명 | ✅ |
| 동시성 시뮬레이션 10회 반복 → 매번 최초발견자 1명 | ✅ |
| 힌트 노출 조건(시도횟수/플래그/AND 조합/스키마 위반) 6종 | ✅ |

## 5. 산출물

- `supabase/migrations/20260713020000_hidden_ending_discovery.sql` — `ending_hints`,
  `ending_discovery_counters`, `player_ending_discoveries`, `record_ending_discovery()`,
  `ending_discovery_public_stats` 뷰, RLS 정책. pglast 파싱 검증 완료(19 statements, PARSE_OK).
- `supabase/functions/ending-discovery/index.ts` — Edge Function 스텁(자격 검증 → RPC 호출 →
  최초발견자 이벤트 로그). `TODO(BLOCKED)` 표시 2곳(아래 §6 참고).
- `ops/hidden_ending_rehearsal/` — 오프라인 리허설 코어 + 테스트.

## 6. 남은 것 (blocked)

DoD가 "커뮤니티 UGC 발생 관측"이므로, 아래는 **실제 서비스 출시 후 실사용자 트래픽**이 있어야만
확인 가능하고 지금은 코드/문서 준비까지만 자율로 완료했다:

1. **실 DB 적용**: `S0.1.1`(Supabase 프로젝트) 미보유로 이번 마이그레이션도 미적용 상태.
2. **`player_flags` 조인 로직**: `S0.2.2`(플레이어 상태 스키마) 확정 전이라 Edge Function의
   자격 검증(`eligible` 계산)이 스텁(`TODO(BLOCKED)`)으로 남아 있음. 실제 대조 쿼리로 교체 필요.
3. **보상 지급·커뮤니티 알림 연동**: 재화 지급/디스코드·카페 공지 API 연동은 결제·알림
   인프라(추후 스토리) 필요 — Edge Function에 `TODO(BLOCKED)`로 표시.
4. **UGC 관측 자체**: "최초발견자 이벤트가 실제로 커뮤니티 반응(공유·댓글 등)을 만들어내는지"는
   정의상 라이브 서비스 + 실사용자 없이는 관측 불가능. 프로덕트 출시 후 커뮤니티 채널
   모니터링(수동 또는 소셜 리스닝 도구)으로 사람이 확인해야 하는 항목.

**필요한 것**: (1) Supabase 프로젝트, (2) `S0.2.2` 완료, (3) 재화·알림 인프라 확정,
(4) 프로덕트 출시 + 커뮤니티 채널 운영.
