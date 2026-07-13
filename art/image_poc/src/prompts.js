// S0.3.1 — 샷별 프롬프트 조립. GDD §6.2 "캐릭터 앵커" + §7 콘텐츠 정책(15금) 반영.
import { ANCHOR_SHOTS } from "./types.js";

/** @type {Record<string,string>} */
const SHOT_PROMPT_FRAGMENTS = {
  front: "정면을 바라보는 상반신 레퍼런스 포즈, 중립적 표정, 균일한 스튜디오 조명",
  side: "측면(프로필) 45도 각도 상반신, 중립적 표정, 동일 의상·헤어 유지",
  expr_neutral: "정면 클로즈업, 무표정/평온한 표정",
  expr_happy: "정면 클로즈업, 밝게 미소짓는 행복한 표정",
  expr_sad: "정면 클로즈업, 슬프고 눈물이 살짝 맺힌 표정",
  expr_angry: "정면 클로즈업, 분노·불만이 담긴 표정",
  expr_surprised: "정면 클로즈업, 놀라고 당황한 표정",
  expr_shy: "정면 클로즈업, 수줍고 볼이 붉어진 표정",
};

const STYLE_SUFFIX =
  "그림체: 한국 로맨스 판타지(로판) 웹툰 스타일, 채색 완료, 선명한 라인아트, 단색 스튜디오 배경. " +
  "동일 인물로 인식 가능해야 함(같은 얼굴 구조·헤어색·눈동자색·의상 유지). " +
  "콘텐츠 등급: 15세 이용가 — 노출·선정성 없음, 폭력 묘사 없음.";

/**
 * @param {import("./types.js").CharacterBrief} character
 * @param {import("./types.js").ShotType} shot
 * @returns {string}
 */
export function buildPrompt(character, shot) {
  const frag = SHOT_PROMPT_FRAGMENTS[shot];
  if (!frag) throw new Error(`unknown shot type: ${shot}`);
  return [
    `캐릭터: ${character.name}.`,
    `외형: ${character.appearanceDescription}.`,
    `${frag}.`,
    STYLE_SUFFIX,
  ].join(" ");
}

export { ANCHOR_SHOTS };
