// 기본 엔트리포인트. flavor 없이 `flutter run`을 실행한 경우를 위한 안전한 fallback으로
// dev 환경을 부트스트랩한다. 3환경 실행은 반드시 main_dev/main_staging/main_prod.dart +
// --flavor 플래그를 사용한다 (README 참고).
import 'bootstrap.dart';
import 'core/env/flavor.dart';

Future<void> main() async {
  await bootstrap(Flavor.dev);
}
