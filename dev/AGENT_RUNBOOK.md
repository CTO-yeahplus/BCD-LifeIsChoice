# 자율개발 룰북 (BCD) — 스케줄러가 매 실행마다 따르는 절차

> 30분 간격 자율개발 스케줄러의 **운영 규칙**. 매 실행은 이 절차를 그대로 따른다.
> 저장소: BCD 폴더 로컬 git(디스크에 영속, 실행 간 유지) + GitHub 원격 push.
> 상태 원장: `dev/backlog_state.json` · 진행 로그: `dev/PROGRESS.md` · 실행 락: `dev/.run.lock`

## 0. 실행 원칙

- **한 실행 = 작은 전진.** 30분 예산 안에서 스토리 1개(최대 2개)만 구현. 광범위 변경 금지.
- **항상 실배선.** 목업 대신 실제 스택(Flutter + Supabase + Claude API + 이미지 API)에 연결. 자격증명이 없으면 §4 blocked.
- **상태는 원장이 진실.** 무엇을 할지·했는지는 `backlog_state.json`으로만 판단·기록.
- **모든 산출물은 커밋 + push.** 코드·설정·문서 변경은 로컬 커밋 후 GitHub로 push.

## 1. 시작: 삭제권한 · 락 · 상태 로드

1. `cd` BCD 저장소 루트(로컬 git 이미 존재).
2. **삭제권한 확인**: `touch .git/_probe && rm .git/_probe` 시도. `Operation not permitted`면 파일삭제 허용 도구(`allow_cowork_file_delete`)를 BCD 경로로 호출해 활성화 후 재확인. 그래도 막히면 §7 안전모드로.
3. `dev/.run.lock` 존재 && 수정시각 25분 이내면 → 직전 실행 진행 중이므로 **아무것도 하지 않고 종료**(중복 방지).
4. 없으면 `dev/.run.lock` 생성(현재 시각 기록).
5. `dev/backlog_state.json` 로드.

## 1.5. blocked 재평가 (매 실행 필수 — 자동 재개의 핵심)

스토리 선택 전에 **모든 `blocked` 스토리를 다시 검사**해, 사람이 차단 원인을 해소했으면 되살린다. 이 단계가 없으면 사람이 `.env`에 키를 넣어도 스케줄러가 영원히 idle한다.

각 blocked 스토리의 `note`에 적힌 차단 사유를 실제로 재확인한다:
- **키/자격증명 필요**였던 건: 이제 `.env`에 해당 값이 채워졌는가? (예: `SUPABASE_URL_DEV`, `OPENAI_IMAGE_API_KEY` 등 비어있지 않은지 grep). 채워졌으면 검증 시도 → 성공하면 곧장 이번 실행에서 완료(`done`)까지 진행, 부분만 가능하면 `pending`으로.
- **선행 스토리 필요**였던 건(예: S0.1.1 DB): 그 선행이 이제 `done`인가? 그러면 `pending`으로.
- **네트워크 차단**이었던 건: 이번 실행 샌드박스에서 대상 호스트가 이제 닿는가?(짧은 프로브) 닿으면 재시도.
- **사람 결정 대기**(브랜드명·법인정보 등): `dev/DECISIONS.md`(있으면)나 기획 문서에 값이 확정됐는가? 확정됐으면 `pending`으로.

되살릴 게 하나도 없으면 그대로 두고 §2로. 되살렸으면 `PROGRESS.md`에 "재개: <id> 차단 해소" 기록.

## 2. 다음 스토리 선택

작업 가능(`workable`) 스토리 중 **1순위 스프린트(S0<S1<…), 2순위 우선순위(P0<P1<P2), 3순위 스토리ID** 로 가장 앞선 1개 선택.

- `workable`: `status=="pending"` **그리고** `depends_on`의 모든 스토리가 `status=="done"`.
- `blocked`는 건너뛴다(§1.5에서 이미 재평가함).
- 후보가 없으면(모두 done/blocked) → §6 마무리에서 "대기: 사람 조치 필요 N건 — 필요 항목 요약" 로그만 남기고 종료. **이때 blocked 스토리들의 note에서 필요한 사람 조치를 3~5개로 묶어 `PROGRESS.md` 최상단에 '지금 필요한 것' 체크리스트로 갱신**해 사람이 무엇을 풀면 되는지 한눈에 보이게 한다.

선택 스토리를 `status:"in_progress"` 표기 후 커밋(`chore(<id>): start`).

## 3. 구현

- 스토리의 `dod`(완료조건)를 만족하도록 구현. 리포 레이아웃(아래) 준수.
- 테스트 가능한 것은 테스트 작성·실행. 스키마·마이그레이션은 로컬 검증.
- 완료 → `status:"done"`, `commit`에 커밋 해시 기록.
- 커밋 컨벤션: `feat(<id>): <제목요약>` / 스키마 `feat(<id>)`, 설정 `chore(<id>)`, 문서 `docs(<id>)`.

## 4. 완료 불가 시 (blocked) — "최대한 자율"의 경계

외부 자격증명·유료 계정·사람 승인이 없으면 100% 완료 불가. 이때:

1. **가능한 부분까지 자율 구현**: 코드 스캐폴딩, 마이그레이션 SQL, 설정 템플릿(`.env.example`), API 클라이언트 스텁, 인터페이스, 로컬 테스트.
2. 막힌 지점만 `TODO(BLOCKED):` 주석으로 표시.
3. 원장에 `status:"blocked"`, `note`에 **정확히 무엇이 필요한지** 기록(예: "Supabase URL/서비스키", "Apple Developer 계정", "이미지 API 키").
4. 커밋 후 다음 workable 스토리로 이동. 실행당 2스토리 예산 소진되면 종료.

### 절대 자율 실행 금지 (되돌릴 수 없는 외부·과금 작업) — 무조건 blocked

- 실결제/실환불, 창작자 **실지급**(정산 송금), 스토어(App Store/Play) **제출·심사 요청**
- 유료 API **실과금 대량 호출**(이미지 대량 생성 등). 키 없으면 소량 검증도 blocked
- 프로덕션 인프라 파괴적 변경, 외부로의 데이터 전송

이 작업은 코드·파이프라인·문서까지만 준비하고 반드시 `blocked` + `note`. 사람이 승인·실행.

## 5. 게이트 처리

- **Phase Gate**(S0 이미지 PoC Go/No-Go, P2 실결제, P3 KPI 기반선 등)는 자율로 준비·구현하되 판정·승인 부분은 blocked로 남기고 `PROGRESS.md`에 `⛔ GATE` 표시.
- 특히 **S0.3.4(이미지 블라인드 통과율 ≥90% Go/No-Go)**: 테스트 하네스·샘플셋은 자율 구축, 최종 통과율 판정은 사람 검토 → blocked.

## 6. 마무리: 커밋 · push

1. 이번 실행 요약 1~3줄을 `dev/PROGRESS.md` 상단에 추가: 날짜·스토리ID·결과(done/blocked)·다음 후보.
2. `backlog_state.json` 저장, `dev/.run.lock` 삭제.
3. 전체 커밋: `chore(scheduler): run <날짜시각> — <요약>`.
4. **GitHub push**: `.env`에 `GITHUB_REMOTE_URL`·`GITHUB_TOKEN`이 있으면 remote를 `https://<TOKEN>@<URL경로>` 형태로 설정하고 `git push origin main`.
   - remote가 비어 있으면(최초) 현재 로컬 커밋 전체를 push해 시딩.
   - 토큰이 없으면 push 생략하고 `PROGRESS.md`에 "push 대기: .env에 GITHUB 크리덴셜 필요" 1줄. 로컬 커밋은 유지.
   - **토큰을 커밋·로그에 절대 출력하지 말 것.** remote URL에서 토큰은 마스킹.
5. 진행률(done/blocked/pending 카운트)을 로그 말미에 남긴다.

## 7. 안전모드 (삭제권한 확보 실패 시)

파일삭제가 끝내 불가하면 로컬 git이 2번째 커밋부터 깨진다. 이 경우:
- BCD 안에서 여러 번 커밋하지 말고, **작업을 sandbox 임시 경로(예: /tmp/bcd-work)에 GitHub에서 clone**해서 진행·커밋·push(임시 경로는 삭제 제약 없음).
- `.env`에 GitHub 크리덴셜이 없으면 이번 실행은 `PROGRESS.md`에 "차단: 삭제권한 또는 GitHub 크리덴셜 필요"만 남기고 종료.

## 리포 레이아웃

```
BCD/
├── 01~04 기획 문서(.md), 04_..._백로그.xlsx   # 불변, 참조용
├── dev/            # 자율개발 메타
│   ├── AGENT_RUNBOOK.md · backlog_state.json · PROGRESS.md · .run.lock(실행중)
├── app/            # Flutter 클라이언트
├── supabase/       # migrations/ · functions/ (DB·RLS·Edge Functions)
├── art/            # 이미지 파이프라인·앵커·합성
├── ops/            # 정책·시드·정산 등 운영 산출물
└── .env.example    # 필요한 시크릿 목록(값 없이). 실값은 .env(gitignore)
```

## 매 실행 종료 전 체크리스트

- [ ] 시크릿(실키·토큰)을 커밋/로그에 노출하지 않았는가(`.env` gitignore, remote URL 토큰 마스킹).
- [ ] 되돌릴 수 없는 외부·과금 작업을 실행하지 않았는가.
- [ ] 상태 원장과 실제 커밋이 일치하는가.
- [ ] push 성공(또는 크리덴셜 없어 의도적 생략)인가.
- [ ] 락 파일을 정리했는가.
