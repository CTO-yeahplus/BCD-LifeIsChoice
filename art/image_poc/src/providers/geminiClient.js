// S0.3.1 — Google Gemini Nano Banana 2 클라이언트.
// 참고(2026-07 조사): 모델 gemini-3.1-flash-image(별칭 Nano Banana 2), 최대 14장 레퍼런스 이미지로
// 최대 5인 캐릭터 동일성 유지(파인튜닝 없이). generateContent 엔드포인트에 inline_data로 이미지 반환.
// 가격: Kie.ai 등 리셀러 기준 4K 이미지 $0.04~ 수준(변동 가능, 실제는 Google AI Studio 콘솔에서 재확인).
import fs from "node:fs/promises";
import path from "node:path";
import { ANCHOR_SHOTS } from "../types.js";
import { buildPrompt } from "../prompts.js";

const MODEL = "gemini-3.1-flash-image";
const ENDPOINT = (model, key) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
const EST_COST_PER_IMAGE_USD = 0.04;

export class GeminiImageClient {
  name = "google-gemini-nano-banana-2";
  supportsCharacterReference = true; // 최대 14장 레퍼런스, 최대 5인 subject consistency

  /**
   * @param {import("../types.js").CharacterBrief} character
   * @param {string} outDir
   * @returns {Promise<import("../types.js").AnchorSheetResult>}
   */
  async generateAnchorSheet(character, outDir) {
    const apiKey = process.env.GOOGLE_GEMINI_IMAGE_API_KEY;
    const shots = [];

    for (const shot of ANCHOR_SHOTS) {
      const promptUsed = buildPrompt(character, shot);

      if (!apiKey) {
        // TODO(BLOCKED): GOOGLE_GEMINI_IMAGE_API_KEY 없음 — .env에 키 추가 후 `npm run poc:gemini`로 즉시 검증 가능.
        shots.push({ shot, provider: this.name, promptUsed, error: "TODO(BLOCKED): GOOGLE_GEMINI_IMAGE_API_KEY missing" });
        continue;
      }

      try {
        const parts = [{ text: promptUsed }];
        if (character.referenceImagePath) {
          parts.push({
            inline_data: {
              mime_type: "image/png",
              data: await fs.readFile(character.referenceImagePath, "base64").catch(() => ""),
            },
          });
        }

        const res = await fetch(ENDPOINT(MODEL, apiKey), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts }] }),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
        }
        const json = await res.json();
        const inline = json?.candidates?.[0]?.content?.parts?.find((p) => p.inline_data || p.inlineData);
        const b64 = inline?.inline_data?.data ?? inline?.inlineData?.data;
        if (!b64) throw new Error("응답에 inline image data 없음");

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
