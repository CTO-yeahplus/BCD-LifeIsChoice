// S0.3.1 — 로컬 검증(§3 "테스트 가능한 것은 테스트 작성·실행"). 실 API 키 없이 실행 가능.
// 1) mock 클라이언트로 8샷 오케스트레이션/파일 저장 검증
// 2) 실 provider(openai/gemini/ideogram) 클라이언트가 키 없을 때 8샷 전부 명확한 TODO(BLOCKED) 에러를 반환하는지 검증
//    (샌드박스 네트워크가 해당 API 도메인을 막고 있어 실호출 자체도 여기선 검증 불가 — 키+네트워크 확보 시 CI에서 재검증)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { MockImageClient } from "../src/providers/mockClient.js";
import { OpenAIImageClient } from "../src/providers/openaiClient.js";
import { GeminiImageClient } from "../src/providers/geminiClient.js";
import { IdeogramImageClient } from "../src/providers/ideogramClient.js";
import { ANCHOR_SHOTS } from "../src/types.js";

const sampleCharacter = {
  id: "test_char",
  name: "테스트 캐릭터",
  appearanceDescription: "검은 단발머리, 갈색 눈동자",
};

test("앵커 시트 샷 수는 정확히 8종(정면·측면·표정6)이어야 한다", () => {
  assert.equal(ANCHOR_SHOTS.length, 8);
  assert.deepEqual(ANCHOR_SHOTS.slice(0, 2), ["front", "side"]);
});

test("mock 클라이언트: 8개 파일이 실제로 생성되고 에러가 없어야 한다", async () => {
  const outDir = await fs.mkdtemp(path.join(os.tmpdir(), "bcd-anchor-poc-"));
  const client = new MockImageClient();
  const result = await client.generateAnchorSheet(sampleCharacter, outDir);

  assert.equal(result.shots.length, 8);
  assert.equal(result.blocked, false);
  for (const shot of result.shots) {
    assert.equal(shot.error, undefined);
    const stat = await fs.stat(shot.imagePath);
    assert.ok(stat.isFile(), `${shot.imagePath} 파일이 존재해야 함`);
  }
  await fs.rm(outDir, { recursive: true, force: true });
});

test("OpenAI 클라이언트: API 키 없으면 8샷 전부 TODO(BLOCKED) 에러를 반환해야 한다", async () => {
  delete process.env.OPENAI_IMAGE_API_KEY;
  const client = new OpenAIImageClient();
  const result = await client.generateAnchorSheet(sampleCharacter, "/tmp/unused");
  assert.equal(result.blocked, true);
  assert.equal(result.shots.length, 8);
  assert.ok(result.shots.every((s) => s.error?.startsWith("TODO(BLOCKED)")));
});

test("Gemini 클라이언트: API 키 없으면 8샷 전부 TODO(BLOCKED) 에러를 반환해야 한다", async () => {
  delete process.env.GOOGLE_GEMINI_IMAGE_API_KEY;
  const client = new GeminiImageClient();
  const result = await client.generateAnchorSheet(sampleCharacter, "/tmp/unused");
  assert.equal(result.blocked, true);
  assert.equal(result.shots.length, 8);
  assert.ok(result.shots.every((s) => s.error?.startsWith("TODO(BLOCKED)")));
});

test("Ideogram 클라이언트: API 키 없으면 8샷 전부 TODO(BLOCKED) 에러를 반환해야 한다", async () => {
  delete process.env.IDEOGRAM_API_KEY;
  const client = new IdeogramImageClient();
  const result = await client.generateAnchorSheet(sampleCharacter, "/tmp/unused");
  assert.equal(result.blocked, true);
  assert.equal(result.shots.length, 8);
  assert.ok(result.shots.every((s) => s.error?.startsWith("TODO(BLOCKED)")));
});

test("프롬프트에 15금 정책 문구와 캐릭터 외형 묘사가 포함되어야 한다", async () => {
  const { buildPrompt } = await import("../src/prompts.js");
  const p = buildPrompt(sampleCharacter, "front");
  assert.ok(p.includes(sampleCharacter.appearanceDescription));
  assert.ok(p.includes("15세 이용가"));
});
