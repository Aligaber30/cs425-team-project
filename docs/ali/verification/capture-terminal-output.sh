#!/usr/bin/env bash
# Runs the commands whose results are shown in docs/ali/screenshots (unit tests, end-to-end tests and builds of both
# services, and the website build) and saves, for each one, the REAL output, the exit code, the date and the duration.
# render-terminal-shots.mjs then turns those files into images.
# Usage: bash capture-terminal-output.sh <folder for the captured files>
set -u
OUT="${1:?Usage: bash capture-terminal-output.sh <folder>}"
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
mkdir -p "$OUT"

run() { # name, folder (relative to the repository), command...
  local name="$1" dir="$2"
  shift 2
  local started when
  started=$(date +%s)
  when=$(date '+%Y-%m-%d %H:%M:%S')
  (cd "$ROOT/$dir" && FORCE_COLOR=0 NO_COLOR=1 "$@" >"$OUT/$name.out" 2>&1)
  local code=$?
  printf '%s\n%s\n%s\n%s\n' "$dir" "$*" "$code" "$when|$(($(date +%s) - started))" >"$OUT/$name.meta"
  echo "$name: exit $code"
}

run meals-unit services/meals-service npm test
run meals-e2e services/meals-service npm run test:e2e
run meals-build services/meals-service npm run build
run naps-unit services/naps-service npm test
run naps-e2e services/naps-service npm run test:e2e
run naps-build services/naps-service npm run build
run frontend-build frontend npm run build

# "Service running": the start-up lines and the last requests from the service's own log, and its health check.
# Set SERVICE_LOGS to the folder with meals-service.log and naps-service.log (the output of `node dist/main`).
if [ -n "${SERVICE_LOGS:-}" ]; then
  running() { # name, folder, port, log file
    local name="$1" dir="$2" port="$3" log="$4" when
    when=$(date '+%Y-%m-%d %H:%M:%S')
    {
      sed 's/\x1b\[[0-9;]*m//g' "$log" | head -n 22
      echo "..."
      sed 's/\x1b\[[0-9;]*m//g' "$log" | grep "Requests" | tail -n 8
      echo
      echo "PS> curl http://localhost:$port/health"
      curl -s "http://localhost:$port/health"
      echo
    } >"$OUT/$name.out"
    printf '%s\n%s\n%s\n%s\n' "$dir" "node dist/main" "0" "$when|0" >"$OUT/$name.meta"
    echo "$name: captured"
  }
  running meals-running services/meals-service 4005 "$SERVICE_LOGS/meals-service.log"
  running naps-running services/naps-service 4006 "$SERVICE_LOGS/naps-service.log"
fi
