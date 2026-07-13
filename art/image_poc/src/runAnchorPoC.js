#!/usr/bin/env node
// S0.3.1 — 이미지 API 후보 실배선 PoC 러너.
// 사용법:
//   node src/runAnchorPoC.js --provider=mock|openai|gemini|ideogram|all [--character=path.json] [--out=dir]
//
// .env 값이 없으면 각 provider는 8샷 전부 error:"TODO(BLOCKED): ..." 로 채워 반환한다(실호출 없음).
// GitHub Actions(S0.1.3) 등 CI에서 키가 채워지면 동일 커맨드로 즉시 실호출 검증 가능.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OpenAIImageClient } from "./providers/openaiClient.js";
import { GeminiImageClient } from "./providers/geminiClient.js";
import { IdeogramImageClient } from "./providers/ideogramClient.js";
import { MockImageClient } from "./providers/mockClient.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function loadDotEnvIfPresent() {
  // 경량 .env 로더(외부 의존성 없이). BCD 루트의 .env를 읽는다(있으면).
  const envPath = path.resolve(ROOT, "../../.env");
  return fs
    .readFile(envPath, "utf-8")
    .then((text) => {
      for (const line of text.split("\n")) {
        const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
        if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
      }
    })
    .catch(() => {
      /* .env 없으면 조용히 스킵 — 모든 provider가 blocked로 표시됨 */
    });
}

function parseArgs(argv) {
  const args = { provider: "mock", character: null, out: null };
  for (const raw of argv) {
    const [k, v] = raw.replace(/^--/, "").split("=");
    if (k in args) args[k] = v;
  }
  return args;
}

const ALL_PROVIDERS = {
  mock: () => new MockImageClient(),
  openai: () => new OpenAIImageClient(),
  gemini: () => new GeminiImageClient(),
  ideogram: () => new IdeogramImageClient(),
};

async function main() {
  await loadDotEnvIfPresent();
  const args = parseArgs(process.argv.slice(2));

  const characterPath = args.character
    ? path.resolve(process.cwd(), args.character)
    : path.join(ROOT, "characters", "sample_character.json");
  const character = JSON.parse(await fs.readFile(characterPath, "utf-8"));

  const outDir = args.out ? path.resolve(process.cwd(), args.out) : path.join(ROOT, "output", character.id);

  const providerKeys = args.provider === "all" ? Object.keys(ALL_PROVIDERS).filter((p) => p !== "mock") : [args.provider];
  const unknown = providerKeys.filter((p) => !(p in ALL_PROVIDERS));
  if (unknown.length) {
    console.error(`알 수 없는 provider: ${unknown.join(", ")} (사용 가능: ${Object.keys(ALL_PROVIDERS).join(", ")})`);
    process.exit(1);
  }

  const results = [];
  for (const key of providerKeys) {
    const client = ALL_PROVIDERS[key]();
    const result = await client.generateAnchorSheet(character, outDir);
    results.push(result);
  }

  await fs.mkdir(outDir, { recursive: true });
  const summaryPath = path.join(outDir, `_summary_${Date.now()}.json`);
  await fs.writeFile(summaryPath, JSON.stringify(results, null, 2));

  console.log(`\n=== 앵커 시트 PoC 결과: ${character.name} ===`);
  for (const r of results) {
    const okCount = r.shots.filter((s) => !s.error).length;
    const status = r.blocked ? "⛔ BLOCKED" : "✅ OK";
    console.log(`- ${r.provider}: ${okCount}/${r.shots.length}컷 성공, 예상비용 $${r.totalCostEstimateUsd.toFixed(2)} [${status}]`);
    for (const s of r.shots.filter((s) => s.error)) {
      console.log(`    · ${s.shot}: ${s.error}`);
    }
  }
  console.log(`\n요약 저장: ${summaryPath}\n`);
}

main().catch((err) => {
  console.error("PoC 실행 실패:", err);
  process.exit(1);
});
