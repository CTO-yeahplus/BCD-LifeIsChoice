import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'app.dart';
import 'core/env/env_config.dart';
import 'core/env/env_provider.dart';
import 'core/env/flavor.dart';

/// 3개 main_*.dart 엔트리포인트가 공유하는 부트스트랩.
/// Supabase 초기화(anon key만 사용, service role key는 클라이언트에 절대 포함하지 않음)
/// 후 EnvConfig를 Riverpod에 override로 주입하고 앱을 띄운다.
Future<void> bootstrap(Flavor flavor) async {
  WidgetsFlutterBinding.ensureInitialized();

  final env = EnvConfig.fromDartDefine(flavor);

  if (!env.isConfigured) {
    // TODO(BLOCKED): 3환경 Supabase 프로젝트(dev/staging/prod)가 아직 생성되지 않음(S0.1.1 blocked).
    // 사람이 dev/infra/SUPABASE_SETUP.md 절차대로 프로젝트 생성 후 --dart-define으로 URL/anon key 주입하면
    // 아래 Supabase.initialize가 정상 동작한다. 그 전까지는 콘솔 경고만 남기고 앱은 오프라인 상태로 기동한다.
    debugPrint(
      '[EnvConfig] SUPABASE_URL / SUPABASE_ANON_KEY가 비어 있습니다. '
      '(${flavor.name}) dev/infra/SUPABASE_SETUP.md 참고.',
    );
  } else {
    await Supabase.initialize(
      url: env.supabaseUrl,
      anonKey: env.supabaseAnonKey,
    );
  }

  runApp(
    ProviderScope(
      overrides: [
        envConfigProvider.overrideWithValue(env),
      ],
      child: const BcdApp(),
    ),
  );
}
