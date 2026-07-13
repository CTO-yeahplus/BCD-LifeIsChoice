// S3.4.2: 최초발견자 이벤트 리허설 — 오프라인 시뮬레이션 코어
//
// 목적: 실 Supabase DB 없이(S0.1.1 미보유) record_ending_discovery() SQL 함수와
// ending_hints 은닉 규칙의 "계약(contract)"을 JS로 동형 재현해 동시성·경계조건을
// 검증한다. supabase/migrations/20260713020000_hidden_ending_discovery.sql의
// 로직과 1:1 대응되도록 유지 — SQL을 수정하면 이 파일도 함께 갱신할 것.

/**
 * 엔딩 발견 순번을 원자적으로 발급하는 in-memory 저장소.
 * SQL의 `UPDATE ending_discovery_counters ... RETURNING` 행잠금을,
 * async 함수 내부에서 await 없이 동기적으로 카운터를 증가시켜 흉내낸다.
 * (Node는 단일 스레드이므로 동기 구간에는 실제 레이스가 없다 — 아래 concurrentDiscover에서
 *  "여러 요청이 거의 동시에 도착"하는 상황을 인위적 인터리빙으로 재현한다.)
 */
export class EndingDiscoveryStore {
  constructor() {
    /** @type {Map<string, number>} ending_id -> next_rank */
    this.counters = new Map();
    /** @type {Map<string, Map<string, number>>} ending_id -> player_id -> discovery_rank */
    this.discoveries = new Map();
    this.events = [];
  }

  /**
   * record_ending_discovery(p_ending_id, p_player_id)의 JS 동형.
   * @returns {{discovery_rank: number, is_first_discoverer: boolean, already_recorded: boolean}}
   */
  recordDiscovery(endingId, playerId) {
    if (!this.discoveries.has(endingId)) this.discoveries.set(endingId, new Map());
    const playersForEnding = this.discoveries.get(endingId);

    if (playersForEnding.has(playerId)) {
      const rank = playersForEnding.get(playerId);
      return { discovery_rank: rank, is_first_discoverer: rank === 1, already_recorded: true };
    }

    const nextRank = this.counters.get(endingId) ?? 1;
    this.counters.set(endingId, nextRank + 1);
    playersForEnding.set(playerId, nextRank);

    const isFirst = nextRank === 1;
    if (isFirst) {
      this.events.push({
        type: "first_discoverer",
        ending_id: endingId,
        player_id: playerId,
        discovered_at: new Date().toISOString(),
      });
    }
    return { discovery_rank: nextRank, is_first_discoverer: isFirst, already_recorded: false };
  }

  /** 동시 요청 시뮬레이션: N개의 discover 호출을 임의 순서로 인터리빙하여 실행. */
  async concurrentDiscover(endingId, playerIds) {
    // Promise.all + 각기 다른 지연을 주어 실행 순서를 뒤섞는다(진짜 병렬 X, 순서 비결정 재현).
    const shuffled = [...playerIds].sort(() => Math.random() - 0.5);
    const tasks = shuffled.map(
      (playerId) =>
        new Promise((resolve) => {
          const delay = Math.floor(Math.random() * 5);
          setTimeout(() => resolve(this.recordDiscovery(endingId, playerId)), delay);
        }),
    );
    return Promise.all(tasks);
  }
}

/**
 * ending_hints 은닉 규칙의 JS 동형.
 * SQL 제약: reveal_after_attempts IS NOT NULL OR reveal_flag_id IS NOT NULL (둘 중 하나는 필수)
 *
 * @param {{reveal_after_attempts?: number, reveal_flag_id?: string}} hint
 * @param {{attempts: number, flags: Set<string>}} playerState
 * @returns {boolean} 힌트를 노출해도 되는지
 */
export function isHintRevealed(hint, playerState) {
  if (hint.reveal_after_attempts == null && hint.reveal_flag_id == null) {
    throw new Error("invalid hint: reveal_after_attempts 또는 reveal_flag_id 중 하나는 필수");
  }
  const attemptsOk =
    hint.reveal_after_attempts == null || playerState.attempts >= hint.reveal_after_attempts;
  const flagOk = hint.reveal_flag_id == null || playerState.flags.has(hint.reveal_flag_id);

  // 두 조건이 모두 설정된 경우 SQL 스키마상 "필수는 하나"이지만, 운영상 둘 다 걸 수도 있으므로
  // 설정된 조건은 전부 AND로 만족해야 노출(더 보수적 = 스포일러 방지 우선).
  return attemptsOk && flagOk;
}
