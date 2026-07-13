import 'flavor.dart';

/// 환경별 설정값. 빌드 시 `--dart-define`으로 주입한다(시크릿은 소스에 하드코딩 금지).
///
/// 예:
/// ```
/// flutter run --flavor dev --target lib/main_dev.dart \
///   --dart-define=SUPABASE_URL=$SUPABASE_URL_DEV \
///   --dart-define=SUPABASE_ANON_KEY=$SUPABASE_ANON_KEY_DEV
/// ```
/// 키 네이밍은 저장소 루트 `.env.example`(SUPABASE_URL_DEV/STAGING/PROD 등)과 1:1 대응한다.
/// CI(S0.1.3)에서는 GitHub Actions repository secrets 값을 동일한 방식으로 주입한다.
class EnvConfig {
  const EnvConfig({
    required this.flavor,
    required this.supabaseUrl,
    required this.supabaseAnonKey,
  });

  final Flavor flavor;
  final String supabaseUrl;
  final String supabaseAnonKey;

  /// `--dart-define`으로 넘어온 컴파일 타임 상수를 읽어 구성한다.
  factory EnvConfig.fromDartDefine(Flavor flavor) {
    const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
    const supabaseAnonKey = String.fromEnvironment('SUPABASE_ANON_KEY');
    return EnvConfig(
      flavor: flavor,
      supabaseUrl: supabaseUrl,
      supabaseAnonKey: supabaseAnonKey,
    );
  }

  bool get isConfigured => supabaseUrl.isNotEmpty && supabaseAnonKey.isNotEmpty;

  @override
  String toString() =>
      'EnvConfig(flavor: ${flavor.name}, supabaseUrl: $supabaseUrl, '
      'configured: $isConfigured)';
}
