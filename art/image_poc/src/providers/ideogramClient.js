// S0.3.1 — Ideogram 클라이언트 (character_reference_images 파라미터로 캐릭터 동일성 유지 전용 기능 보유).
// 참고(2026-07 조사): Ideogram 4.0, 웹/API 모두 character_reference_images 지원.
// 가격: 기본 이미지 $0.03~0.10/장, character reference 사용 시 +$0.05~0.11(약 2~3배) — 일관성 특화 기능이라 기준 후보로 채택.
import fs from "node:fs/promises";
import path from "node:path";
import { ANCHOR_SHOTS } from "../types.js";
import { buildPrompt } from "../prompts.js";

const ENDPOINT = "https://api.ideogram.ai/v1/ideogram-v3/generate";
const EST_COST_PER_IMAGE_USD_BASE = 0.06;
const EST_COST_PER_IMAGE_USD_WITH_REF = 0.15;

export class IdeogramImageClient {
  name = "ideogram-4.0";
  supportsCharacterReference = true; // character_reference_images 파라미터 — 캐릭터 동일성 특화 기능

  /**
   * @param {import("../types.js").CharacterBrief} character
   * @param {string} outDir
   * @returns {Promise<import("../types.js").AnchorSheetResult>}
   */
  async generateAnchorSheet(character, outDir) {
    const apiKey = process.env.IDEOGRAM_API_KEY;
    const shots = [];
    const usesRef = Boolean(character.referenceImagePath);
    const costPerImage = usesRef ? EST_COST_PER_IMAGE_USD_WITH_REF : EST_COST_PER_IMAGE_USD_BASE;

    for (const shot of ANCHOR_SHOTS) {
      const promptUsed = buildPrompt(character, shot);

      if (!apiKey) {
        // TODO(BLOCKED): IDEOGRAM_API_KEY 없음 — .env에 키 추가 후 `npm run poc:ideogram`으로 즉시 검증 가능.
        shots.push({ shot, provider: this.name, promptUsed, error: "TODO(BLOCKED): IDEOGRAM_API_KEY missing" });
        continue;
      }

      try {
        const form = new FormData();
        form.append("prompt", promptUsed);
        form.append("rendering_speed", "DEFAULT");
        if (usesRef) {
          const buf = await fs.readFile(character.referenceImagePath);
          form.append("character_reference_images", new Blob([buf]), "reference.png");
        }

        const res = await fetch(ENDPOINT, {
          method: "POST",
          headers: { "Api-Key": apiKey },
          body: form,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
        }
        const json = await res.json();
        const imageUrl = json?.data?.[0]?.url;
        if (!imageUrl) throw new Error("응답에 이미지 URL 없음");

        const imgRes = await fetch(imageUrl);
        const arrayBuf = await imgRes.arrayBuffer();

        await fs.mkdir(outDir, { recursive: true });
        const filePath = path.join(outDir, `${this.name}_${character.id}_${shot}.png`);
        await fs.writeFile(filePath, Buffer.from(arrayBuf));

        shots.push({ shot, provider: this.name, promptUsed, imagePath: filePath, costEstimateUsd: costPerImage });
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
