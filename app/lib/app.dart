import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/env/env_provider.dart';
import 'features/home/presentation/home_screen.dart';
import 'l10n/app_localizations.dart';

class BcdApp extends ConsumerWidget {
  const BcdApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final env = ref.watch(envConfigProvider);

    return MaterialApp(
      title: env.flavor.label,
      debugShowCheckedModeBanner: env.flavor.name != 'prod',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF7C3AED)),
        useMaterial3: true,
      ),
      // MVP 출시 로케일은 한국어 단일(02_MVP_스펙정의.md §1). 로드맵(국내 → 일본 → 동남아/영어권)은
      // ops/LOCALIZATION_PLAN.md 참고 — 다음 로케일 추가 시 lib/l10n/app_*.arb만 늘리면 된다.
      locale: const Locale('ko'),
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      home: const HomeScreen(),
    );
  }
}
