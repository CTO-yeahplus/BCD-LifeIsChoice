import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/env/env_provider.dart';

/// 스캐폴딩 검증용 플레이스홀더. S0.2.x 스토리 그래프 스키마가 붙으면 실제 리더 화면으로 교체된다.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final env = ref.watch(envConfigProvider);

    return Scaffold(
      appBar: AppBar(title: Text('BCD — ${env.flavor.label}')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('환경: ${env.flavor.name}', style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 8),
              Text(
                env.isConfigured
                    ? 'Supabase 연결 설정됨: ${env.supabaseUrl}'
                    : 'Supabase 미설정 — dev/infra/SUPABASE_SETUP.md 참고',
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
