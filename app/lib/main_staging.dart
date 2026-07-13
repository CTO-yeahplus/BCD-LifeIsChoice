import 'bootstrap.dart';
import 'core/env/flavor.dart';

Future<void> main() async {
  await bootstrap(Flavor.staging);
}
