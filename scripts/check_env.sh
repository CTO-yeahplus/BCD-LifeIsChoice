#!/usr/bin/env bash
# S0.1.1: dev/staging/prod 3환경 Supabase 연결 확인 스크립트
#
# 사용법:
#   .env 파일에 SUPABASE_URL_DEV / SUPABASE_ANON_KEY_DEV (staging, prod도 동일 패턴)를 채운 뒤
#   ./scripts/check_env.sh
#
# 각 환경에 REST API로 health_check 뷰를 조회해 200 응답이 오는지 확인한다.
# 자격증명이 없으면 해당 환경은 SKIP으로 표시된다 (실패로 취급하지 않음 — CI에서도 안전하게 실행 가능).

set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ -f "$ROOT_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env"
  set +a
fi

check_env() {
  local name="$1"
  local url_var="$2"
  local key_var="$3"
  local url="${!url_var:-}"
  local key="${!key_var:-}"

  if [ -z "$url" ] || [ -z "$key" ]; then
    echo "[$name] SKIP — $url_var / $key_var 미설정"
    return 0
  fi

  local http_code
  http_code=$(curl -s -o /dev/null -w "%{http_code}" \
    -H "apikey: $key" \
    -H "Authorization: Bearer $key" \
    "$url/rest/v1/health_check?select=*&limit=1" || echo "000")

  if [ "$http_code" = "200" ]; then
    echo "[$name] OK ($url)"
  else
    echo "[$name] FAIL — HTTP $http_code ($url)"
    return 1
  fi
}

status=0
check_env "dev" SUPABASE_URL_DEV SUPABASE_ANON_KEY_DEV || status=1
check_env "staging" SUPABASE_URL_STAGING SUPABASE_ANON_KEY_STAGING || status=1
check_env "prod" SUPABASE_URL_PROD SUPABASE_ANON_KEY_PROD || status=1

exit $status
