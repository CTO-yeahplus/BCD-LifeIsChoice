/// 3개 실행 환경(dev/staging/prod). CI·로컬 빌드 모두 이 값 기준으로 분기한다.
enum Flavor {
  dev,
  staging,
  prod;

  static Flavor fromString(String value) {
    switch (value.toLowerCase()) {
      case 'staging':
        return Flavor.staging;
      case 'prod':
      case 'production':
        return Flavor.prod;
      case 'dev':
      case 'development':
      default:
        return Flavor.dev;
    }
  }

  String get label {
    switch (this) {
      case Flavor.dev:
        return 'Dev';
      case Flavor.staging:
        return 'Staging';
      case Flavor.prod:
        return 'BCD';
    }
  }
}
