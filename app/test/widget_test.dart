import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:bcd/app.dart';
import 'package:bcd/core/env/env_config.dart';
import 'package:bcd/core/env/env_provider.dart';
import 'package:bcd/core/env/flavor.dart';

void main() {
  testWidgets('HomeScreen shows current flavor label', (tester) async {
    const env = EnvConfig(
      flavor: Flavor.dev,
      supabaseUrl: '',
      supabaseAnonKey: '',
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [envConfigProvider.overrideWithValue(env)],
        child: const BcdApp(),
      ),
    );

    expect(find.text('BCD — Dev'), findsOneWidget);
    expect(find.textContaining('Supabase 미설정'), findsOneWidget);
  });
}
