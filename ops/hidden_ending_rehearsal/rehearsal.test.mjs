// S3.4.2: 최초발견자 이벤트 리허설 테스트 (node --test)
// 실행: node --test ops/hidden_ending_rehearsal/rehearsal.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import { EndingDiscoveryStore, isHintRevealed } from "./rehearsal.mjs";

test("단일 발견자는 순번 1(최초발견자)을 받는다", () => {
  const store = new EndingDiscoveryStore();
  const result = store.recordDiscovery("ending-A", "player-1");
  assert.equal(result.discovery_rank, 1);
  assert.equal(result.is_first_discoverer, true);
  assert.equal(result.already_recorded, false);
  assert.equal(store.events.length, 1);
  assert.equal(store.events[0].type, "first_discoverer");
});

test("두 번째 발견자는 순번 2, 최초발견자 아님", () => {
  const store = new EndingDiscoveryStore();
  store.recordDiscovery("ending-A", "player-1");
  const second = store.recordDiscovery("ending-A", "player-2");
  assert.equal(second.discovery_rank, 2);
  assert.equal(second.is_first_discoverer, false);
});

test("동일 플레이어가 같은 엔딩을 재발견해도 순번은 재발급되지 않는다(멱등)", () => {
  const store = new EndingDiscoveryStore();
  const first = store.recordDiscovery("ending-A", "player-1");
  const repeat = store.recordDiscovery("ending-A", "player-1");
  assert.equal(repeat.discovery_rank, first.discovery_rank);
  assert.equal(repeat.already_recorded, true);
  // 이벤트도 재발급되지 않아야 함
  assert.equal(store.events.length, 1);
});

test("서로 다른 엔딩은 독립적으로 순번을 카운트한다", () => {
  const store = new EndingDiscoveryStore();
  const a = store.recordDiscovery("ending-A", "player-1");
  const b = store.recordDiscovery("ending-B", "player-1");
  assert.equal(a.discovery_rank, 1);
  assert.equal(b.discovery_rank, 1);
  assert.equal(store.events.length, 2);
});

test("동시 요청 100명 중 정확히 1명만 최초발견자, 순번은 1..100 중복/누락 없이 발급", async () => {
  const store = new EndingDiscoveryStore();
  const players = Array.from({ length: 100 }, (_, i) => `player-${i}`);
  const results = await store.concurrentDiscover("ending-C", players);

  const ranks = results.map((r) => r.discovery_rank).sort((a, b) => a - b);
  const expected = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.deepEqual(ranks, expected, "순번은 1..100 정확히 한 번씩 발급되어야 함");

  const firstDiscoverers = results.filter((r) => r.is_first_discoverer);
  assert.equal(firstDiscoverers.length, 1, "최초발견자는 정확히 1명이어야 함");
  assert.equal(store.events.length, 1, "first_discoverer 이벤트도 정확히 1건이어야 함");
});

test("동시 요청 시뮬레이션을 10회 반복해도 매번 최초발견자는 1명뿐", async () => {
  for (let trial = 0; trial < 10; trial++) {
    const store = new EndingDiscoveryStore();
    const players = Array.from({ length: 20 }, (_, i) => `p${trial}-${i}`);
    const results = await store.concurrentDiscover("ending-D", players);
    const firstCount = results.filter((r) => r.is_first_discoverer).length;
    assert.equal(firstCount, 1, `trial ${trial}: 최초발견자는 1명이어야 함`);
  }
});

// --- 힌트 은닉 규칙 ---

test("시도횟수 조건 미달 시 힌트 비노출", () => {
  const hint = { reveal_after_attempts: 3 };
  const state = { attempts: 2, flags: new Set() };
  assert.equal(isHintRevealed(hint, state), false);
});

test("시도횟수 조건 충족 시 힌트 노출", () => {
  const hint = { reveal_after_attempts: 3 };
  const state = { attempts: 3, flags: new Set() };
  assert.equal(isHintRevealed(hint, state), true);
});

test("플래그 조건 미충족 시 힌트 비노출", () => {
  const hint = { reveal_flag_id: "flag-secret" };
  const state = { attempts: 99, flags: new Set(["flag-other"]) };
  assert.equal(isHintRevealed(hint, state), false);
});

test("플래그 조건 충족 시 힌트 노출", () => {
  const hint = { reveal_flag_id: "flag-secret" };
  const state = { attempts: 0, flags: new Set(["flag-secret"]) };
  assert.equal(isHintRevealed(hint, state), true);
});

test("두 조건이 모두 설정되면 둘 다 충족해야 노출(보수적 AND)", () => {
  const hint = { reveal_after_attempts: 2, reveal_flag_id: "flag-secret" };
  assert.equal(isHintRevealed(hint, { attempts: 5, flags: new Set() }), false);
  assert.equal(isHintRevealed(hint, { attempts: 0, flags: new Set(["flag-secret"]) }), false);
  assert.equal(isHintRevealed(hint, { attempts: 2, flags: new Set(["flag-secret"]) }), true);
});

test("두 조건 모두 없으면 스키마 위반으로 에러", () => {
  assert.throws(() => isHintRevealed({}, { attempts: 0, flags: new Set() }));
});
