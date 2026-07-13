# BCD Flutter 앱 (S0.1.2)

3환경(dev/staging/prod) + Riverpod 스캐폴딩. 패키지: `co.yeahplus.bcd` (dev/staging는 `.dev`/`.staging` suffix).

## 상태 (2026-07-13 자율개발 실행)

이 스캐폴딩은 **샌드박스 네트워크 제약으로 `flutter create`/`flutter pub get`/`flutter run`을 한 번도 실행·검증하지 못한 상태**로 작성됐다.
자율개발 실행 환경은 `github.com`만 허용되어 있고 `pub.dev` · `storage.googleapis.com` · `dl.google.com`(Dart SDK/Gradle/pub 패키지 다운로드처)이
모두 차단되어 Flutter SDK 자체를 초기화할 수 없었다. 아래 "사람이 할 일"을 로컬(네트워크 제약 없는 개발 머신)에서 1회 수행하면 된다.

## 사람이 할 일 (로컬에서, 1회)

1. Flutter SDK(stable channel) 설치.
2. 이 디렉토리에서:
   ```bash
   cd app
   flutter create --org co.yeahplus --project-name bcd .
   ```
   이 명령은 `android/`·`ios/`에 **이미 커밋된 flavor 설정을 덮어쓰지 않는 파일들**(gradle wrapper jar, `local.properties`,
   `ic_launcher` 아이콘, `Runner.xcodeproj` 등 gitignore된 생성 파일)만 채워 넣는다. 만약 `android/app/build.gradle`이나
   `android/settings.gradle` 등을 덮어쓰겠다고 물으면 **덮어쓰지 말고 skip** (이미 3-flavor 설정이 들어있음).
3. `flutter pub get` — `pubspec.yaml`의 `flutter: generate: true`와 `l10n.yaml` 설정에 따라 이 시점에 자동으로
   `lib/l10n/app_localizations.dart`가 ARB(`lib/l10n/app_ko.arb`가 기준 로케일, `app_en.arb`는 로드맵용 스텁)에서
   생성된다. 생성 파일은 gitignore 대상이라 저장소에는 없다(S5.1.3 — `ops/LOCALIZATION_PLAN.md` 참고). 이 단계가
   실패하면 `flutter gen-l10n`을 수동으로 한 번 실행.
4. 3환경 실행 (Supabase 값은 `dev/infra/SUPABASE_SETUP.md` 참고, S0.1.1 완료 후):
   ```bash
   flutter run --flavor dev --target lib/main_dev.dart \
     --dart-define=SUPABASE_URL=$SUPABASE_URL_DEV \
     --dart-define=SUPABASE_ANON_KEY=$SUPABASE_ANON_KEY_DEV

   flutter run --flavor staging --target lib/main_staging.dart \
     --dart-define=SUPABASE_URL=$SUPABASE_URL_STAGING \
     --dart-define=SUPABASE_ANON_KEY=$SUPABASE_ANON_KEY_STAGING

   flutter run --flavor prod --target lib/main_prod.dart \
     --dart-define=SUPABASE_URL=$SUPABASE_URL_PROD \
     --dart-define=SUPABASE_ANON_KEY=$SUPABASE_ANON_KEY_PROD
   ```
   Supabase 값이 없어도 앱은 뜬다(오프라인 안내 문구만 표시) — 스캐폴딩 자체 검증은 이 상태로도 가능.
5. iOS는 `.xcconfig` 3종(`ios/Flutter/{Dev,Staging,Prod}.xcconfig`)만 준비되어 있다. Xcode에서 Runner 타깃을 3개 스킴(Dev/Staging/Prod)으로
   복제하고 각 Configuration에 해당 xcconfig를 연결하는 작업은 **Xcode GUI 조작이 필요해 자율 실행에서 생략**했다(`ios/Runner.xcodeproj`
   자체가 아직 생성 전이라 pbxproj를 안전하게 손으로 편집할 수 없음). Android는 Gradle productFlavors로 완전히 자동화되어 있다.
6. `flutter test` 로 `test/widget_test.dart` 스모크 테스트 실행 확인.

## 구조

```
lib/
  main_dev.dart / main_staging.dart / main_prod.dart   # flavor별 엔트리포인트
  bootstrap.dart                                        # 공통 부트스트랩(Supabase init + ProviderScope)
  app.dart                                               # MaterialApp 루트
  core/env/                                              # Flavor enum, EnvConfig(--dart-define 기반)
  features/home/presentation/home_screen.dart            # 스캐폴딩 검증용 placeholder 화면
  l10n/app_ko.arb, app_en.arb                            # 로컬라이징 원본(ARB). app_localizations.dart는 codegen
l10n.yaml                                                 # flutter gen-l10n 설정 (S5.1.3)
android/app/build.gradle                                 # flavorDimensions "env": dev/staging/prod
ios/Flutter/{Dev,Staging,Prod}.xcconfig                  # iOS flavor 설정 시작점(Xcode 스킴 연결은 사람 작업)
```

## 완료 조건(DoD) 대비 현황

- [x] flavor별 엔트리포인트 + Riverpod(`ProviderScope`) 배선
- [x] 환경변수(`--dart-define`) 기반 Supabase 연결 스캐폴딩, 3환경 키 네이밍이 루트 `.env.example`과 일치
- [x] Android 3-flavor Gradle 설정(applicationId suffix, 앱 이름 리소스까지 자동 분기)
- [ ] **`flutter run --flavor dev` 빌드 성공 자체는 미검증** — 사람이 로컬에서 위 절차대로 1회 실행 필요
- [ ] iOS Xcode 스킴 3종 연결 — 사람이 Xcode에서 1회 작업 필요
- [x] (S5.1.3) l10n 파이프라인 배선(`flutter_localizations` + `intl` + `l10n.yaml` + ARB 2개) — `flutter pub get` codegen 자체는 미검증(동일한 네트워크 제약)
