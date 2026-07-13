// S0.3.1 — 로컬 검증용 Mock 클라이언트. 실 API 키/네트워크 없이 오케스트레이션 로직
// (샷 8종 순회, 파일명 규칙, 에러 전파, 결과 집계)을 검증하기 위한 스텁.
// 1x1 투명 PNG를 파일로 저장해 "실제 파일 I/O까지" 검증한다.
import fs from "node:fs/promises";
import path from "node:path";
import { ANCHOR_SHOTS } from "../types.js";
import { buildPrompt } from "../prompts.js";

// 1x1 투명 PNG (base64)
const TRANSPARENT_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

export class MockImageClient {
  name = "mock";
  supportsCharacterReference = true;

  /**
   * @param {import("../types.js").CharacterBrief} character
   * @param {string} outDir
   * @returns {Promise<import("../types.js").AnchorSheetResult>}
   */
  async generateAnchorSheet(character, outDir) {
    const shots = [];
    await fs.mkdir(outDir, { recursive: true });

    for (const shot of ANCHOR_SHOTS) {
      const promptUsed = buildPrompt(character, shot);
      const filePath = path.join(outDir, `${this.name}_${character.id}_${shot}.png`);
      await fs.writeFile(filePath, Buffer.from(TRANSPARENT_PNG_B64, "base64"));
      shots.push({ shot, provider: this.name, promptUsed, imagePath: filePath, costEstimateUsd: 0 });
    }

    return {
      provider: this.name,
      character: character.name,
      shots,
      totalCostEstimateUsd: 0,
      generatedAt: new Date().toISOString(),
      blocked: false,
    };
  }
}
