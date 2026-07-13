import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'env_config.dart';
import 'flavor.dart';

/// main_{dev,staging,prod}.dart의 bootstrap()에서 override하여 주입한다.
/// 기본값은 dev/미설정 상태 — override 없이 앱을 띄우면 즉시 알아챌 수 있도록 한다.
final envConfigProvider = Provider<EnvConfig>((ref) {
  throw UnimplementedError(
    'envConfigProvider는 bootstrap()에서 ProviderScope(overrides: [...])로 반드시 주입해야 합니다.',
  );
});

final flavorProvider = Provider<Flavor>((ref) => ref.watch(envConfigProvider).flavor);
