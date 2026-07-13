# S0.3.1 — 이미지 API 후보 실배선 + character reference 검증

GDD §6.2 "캐릭터 앵커" 전략(캐릭터별 정면·측면·표정6종 레퍼런스 시트를 1회 확정 → 이후 모든 컷은 이 앵커를 참조 생성)을
실제 API로 검증하기 위한 PoC 하네스. S0.3.2(앵커→변형 컷 파이프라인), S0.3.4(블라인드 일관성 테스트 ≥90% Go/No-Go)의
기반이 된다.

## 후보 3종 (2026-07 조사 기준)

| Provider | 모델 | Character Reference 방식 | 참고 가격(1장) |
|---|---|---|---|
| OpenAI | `gpt-image-2` | `images.edit` + 레퍼런스 이미지 최대 16장(100MB/장). 벤더 가이드: 3~5장이 16장 혼합보다 결과 우수 | 1024x1024 medium ≈ $0.05 (토큰 과금, 변동) |
| Google | `gemini-3.1-flash-image` (Nano Banana 2) | `generateContent`에 inline_data로 레퍼런스 최대 14장, 파인튜닝 없이 최대 5인 동일성 유지 | 리셀러 기준 ≈ $0.04~ |
| Ideogram | `ideogram-v3`(4.0) | `character_reference_images` 파라미터 — 캐릭터 동일성 유지 전용 기능 | 기본 $0.03~0.10, reference 사용 시 $0.10~0.20 |

세 후보 모두 공식 벤더 API(써드파티 프록시 아님)를 기준으로 선정했다. Midjourney는 품질은 높으나 공식 API가 없어(비공식
프록시 의존) 실배선 대상에서 제외했다.

## 구조

```
art/image_poc/
├── src/
│   ├── types.js              # 공용 타입(JSDoc) — ShotType 8종, CharacterBrief, AnchorSheetResult
│   ├── prompts.js             # 샷별 프롬프트 조립 (외형 묘사 + 15금 정책 문구 포함)
│   ├── providers/
│   │   ├── openaiClient.js
│   │   ├── geminiClient.js
│   │   ├── ideogramClient.js
│   │   └── mockClient.js       # 키/네트워크 없이 오케스트레이션 검증용
│   └── runAnchorPoC.js         # CLI 러너
├── characters/sample_character.json
├── test/dryRun.test.js         # node --test, 실키 없이 전량 통과
└── package.json
```

## 실행

```bash
cd art/image_poc
npm test                    # 로컬 검증 (mock + blocked 에러 메시지 확인, 키 불필요)
npm run poc:dry-run         # mock 클라이언트로 8샷 파일 생성 확인
npm run poc:openai          # OPENAI_IMAGE_API_KEY 필요 (BCD/.env)
npm run poc:gemini          # GOOGLE_GEMINI_IMAGE_API_KEY 필요
npm run poc:ideogram        # IDEOGRAM_API_KEY 필요
npm run poc:all             # 3종 모두 실행 후 비교 요약 출력
```

`.env`에 키가 없으면 각 provider는 8샷 전부 `error: "TODO(BLOCKED): ..."`로 채워 반환한다(실호출 0건, 과금 없음).
키를 채우면 별도 코드 수정 없이 즉시 실호출 검증 가능.

## 현재 상태: blocked

- `OPENAI_IMAGE_API_KEY` / `GOOGLE_GEMINI_IMAGE_API_KEY` / `IDEOGRAM_API_KEY` 모두 미보유.
- 이번 실행 샌드박스 네트워크 allowlist가 `api.openai.com`, `generativelanguage.googleapis.com`, `api.ideogram.ai`를
  차단(`X-Proxy-Error: blocked-by-allowlist`)해, 설사 키가 있어도 이 샌드박스 안에서는 실호출 검증이 불가하다.
  실제 배포/CI 환경(GitHub Actions 등, S0.1.3)에서는 이 제약이 없을 가능성이 높음 — 키 확보 후 CI에서 1차 검증 권장.
- 로컬 검증은 mock 클라이언트로 오케스트레이션 로직(8샷 순회·파일명 규칙·에러 전파·JSON 요약)까지 완료(`npm test` 6/6 통과).

## 다음 단계 (S0.3.2 이후)

1. 사람: 3개 API 중 최소 2개 키 발급(무료/최소 크레딧으로 충분) 후 `.env`에 입력.
2. 키 확보 시 `npm run poc:all`로 동일 캐릭터에 대해 3사 앵커 시트 생성 → 육안/블라인드 비교.
3. S0.3.2에서 앵커 1장 기준 20컷 변형 생성 파이프라인으로 확장, S0.3.4에서 블라인드 테스트 하네스로 통과율 측정.
