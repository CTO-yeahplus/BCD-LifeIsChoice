import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/env/env_provider.dart';
import 'features/home/presentation/home_screen.dart';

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
      home: const HomeScreen(),
    );
  }
}
