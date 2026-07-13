// S0.3.1 — OpenAI GPT Image 2 클라이언트.
// 참고(2026-07 조사): 모델 gpt-image-2, images.generate(텍스트→이미지) / images.edit(레퍼런스 이미지 최대 16장, 100MB/장).
// 3~5장 레퍼런스가 16장 혼합보다 결과가 좋다는 벤더 가이드 반영(과다 레퍼런스 지양).
// 가격: 이미지 출력 토큰 기준 과금, 1024x1024 medium 품질 ≈ $0.05/장(대략치, 실제는 콘솔에서 재확인).
import fs from "node:fs/promises";
import path from "node:path";
import { ANCHOR_SHOTS } from "../types.js";
import { buildPrompt } from "../prompts.js";

const MODEL = "gpt-image-2";
const ENDPOINT_GENERATE = "https://api.openai.com/v1/images/generate";
const ENDPOINT_EDIT = "https://api.openai.com/v1/images/edit";
const EST_COST_PER_IMAGE_USD = 0.05;

export class OpenAIImageClient {
  name = "openai-gpt-image-2";
  supportsCharacterReference = true; // images.edit + up to 16 reference images

  /**
   * @param {import("../types.js").CharacterBrief} character
   * @param {string} outDir
   * @returns {Promise<import("../types.js").AnchorSheetResult>}
   */
  async generateAnchorSheet(character, outDir) {
    const apiKey = process.env.OPENAI_IMAGE_API_KEY;
    const shots = [];

    for (const shot of ANCHOR_SHOTS) {
      const promptUsed = buildPrompt(character, shot);

      if (!apiKey) {
        // TODO(BLOCKED): OPENAI_IMAGE_API_KEY 없음 — .env에 키 추가 후 `npm run poc:openai`로 즉시 검증 가능.
        shots.push({ shot, provider: this.name, promptUsed, error: "TODO(BLOCKED): OPENAI_IMAGE_API_KEY missing" });
        continue;
      }

      try {
        const useEdit = Boolean(character.referenceImagePath);
        const endpoint = useEdit ? ENDPOINT_EDIT : ENDPOINT_GENERATE;
        const payload = useEdit
          ? { model: MODEL, prompt: promptUsed, size: "1024x1024", image: character.referenceImagePath }
          : { model: MODEL, prompt: promptUsed, size: "1024x1024" };

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
        }
        const json = await res.json();
        const b64 = json?.data?.[0]?.b64_json;
        if (!b64) throw new Error("응답에 b64_json 데이터 없음");

        await fs.mkdir(outDir, { recursive: true });
        const filePath = path.join(outDir, `${this.name}_${character.id}_${shot}.png`);
        await fs.writeFile(filePath, Buffer.from(b64, "base64"));

        shots.push({ shot, provider: this.name, promptUsed, imagePath: filePath, costEstimateUsd: EST_COST_PER_IMAGE_USD });
      } catch (err) {
        shots.push({ shot, provider: this.name, promptUsed, error: String(err?.message ?? err) });
      }
    }

    return {
      provider: this.name,
      character: character.name,
      shots,
      totalCostEstimateUsd: shots.reduce((sum, s) => sum + (s.costEstimateUsd ?? 0), 0),
      generatedAt: new Date().toISOString(),
      blocked: shots.some((s) => s.error),
    };
  }
}
