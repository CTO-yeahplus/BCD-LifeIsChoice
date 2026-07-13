/**
 * S0.3.1 — 공용 타입/인터페이스 정의 (JSDoc, Node ESM, 빌드 스텝 없이 실행 가능).
 * 추후 CI/CD(S0.1.3)에서 TypeScript로 이관 시 이 파일을 기준으로 .ts 인터페이스를 생성하면 된다.
 *
 * @typedef {"front"|"side"|"expr_neutral"|"expr_happy"|"expr_sad"|"expr_angry"|"expr_surprised"|"expr_shy"} ShotType
 *
 * @typedef {Object} CharacterBrief
 * @property {string} id
 * @property {string} name
 * @property {string} appearanceDescription - 외형 묘사(헤어/눈동자/체형/복장 등, 스토리 바이블 캐릭터 시트와 1:1 대응 예정 — S0.4.4 참고)
 * @property {string=} referenceImagePath - 기존 확정 앵커 이미지(있으면 character-reference 모드로 호출)
 *
 * @typedef {Object} AnchorShotResult
 * @property {ShotType} shot
 * @property {string} provider
 * @property {string} promptUsed
 * @property {string=} imagePath - 로컬 저장 경로(성공 시)
 * @property {number=} costEstimateUsd
 * @property {string=} error - 실패/blocked 사유 (예: "TODO(BLOCKED): ...")
 *
 * @typedef {Object} AnchorSheetResult
 * @property {string} provider
 * @property {string} character
 * @property {AnchorShotResult[]} shots
 * @property {number} totalCostEstimateUsd
 * @property {string} generatedAt
 * @property {boolean} blocked - true면 8컷 중 1개 이상이 blocked(키 없음/네트워크 차단)
 */

/** 앵커 시트 구성: 정면·측면·표정6종 = 총 8컷 (GDD §6.2, DoD 정확히 반영) */
export const ANCHOR_SHOTS = [
  "front",
  "side",
  "expr_neutral",
  "expr_happy",
  "expr_sad",
  "expr_angry",
  "expr_surprised",
  "expr_shy",
];

export {};
