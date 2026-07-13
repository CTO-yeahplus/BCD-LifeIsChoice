import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/env/env_provider.dart';
import '../../../l10n/app_localizations.dart';

/// 스캐폴딩 검증용 플레이스홀더. S0.2.x 스토리 그래프 스키마가 붙으면 실제 리더 화면으로 교체된다.
/// 문자열은 l10n(app/lib/l10n/*.arb)을 거치도록 배선해 향후 로케일 추가(ops/LOCALIZATION_PLAN.md)
/// 시 화면 코드를 다시 건드리지 않아도 되게 한다.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final env = ref.watch(envConfigProvider);
    final l10n = AppLocalizations.of(context)!;

    return Scaffold(
      appBar: AppBar(title: Text('${l10n.appTitle} — ${env.flavor.label}')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                l10n.homeEnvLabel(env.flavor.name),
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 8),
              Text(
                env.isConfigured
                    ? l10n.homeSupabaseConfigured(env.supabaseUrl)
                    : l10n.homeSupabaseNotConfigured,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
