#!/usr/bin/env bash
# Runs the PerfLens eval: both modes (batch scan, agent) x Haiku, Sonnet and Opus
# against examples/slow-app, then scores the six results.
#
# This makes six real, billed Anthropic API runs. See "Evaluation" in README.md
# for the measured cost. Needs PERF_LENS_ANTHROPIC_API_KEY, ANTHROPIC_API_KEY or `perf-lens config set-key`.
#
#   bash eval/run.sh [out-dir]          # default out-dir: eval/results/<timestamp>
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# Batch scan paths are relative to the cwd. The matcher strips examples/slow-app/ from them.
cd "$ROOT"
FIXTURE="$ROOT/examples/slow-app"
OUT="${1:-$ROOT/eval/results/$(date +%Y%m%d-%H%M%S)}"
MODELS=(claude-haiku-5-5 claude-sonnet-5-5 claude-opus-5-5)
PORT=4173

mkdir -p "$OUT"
(cd "$ROOT" && npm run build >/dev/null)
(cd "$FIXTURE" && npm ci && npm run build >/dev/null)

if curl -sf "http://localhost:$PORT" >/dev/null; then
  echo "Port $PORT is already in use. Stop that server first." >&2
  exit 1
fi
# exec makes $! the vite process itself, so the trap can stop it.
(cd "$FIXTURE" && exec node node_modules/vite/bin/vite.js preview --port "$PORT" --strictPort) \
  >"$OUT/preview.log" 2>&1 &
PREVIEW_PID=$!
trap 'kill "$PREVIEW_PID" 2>/dev/null || true' EXIT
up=false
for _ in $(seq 30); do
  if curl -sf "http://localhost:$PORT" >/dev/null; then up=true && break; fi
  sleep 1
done
if [ "$up" != true ]; then
  echo "The fixture server did not start. See $OUT/preview.log." >&2
  exit 1
fi

# One shared config. --model picks the model for each run. Ignore entries add to the defaults.
# public/ holds the planted vendor files. The problems point at index.html, which loads them.
cfg="$OUT/perflensrc.json"
cat >"$cfg" <<EOF
{
  "analysis": { "targetDir": "$FIXTURE", "ignore": ["**/public/**"] },
  "lighthouse": { "port": $PORT },
  "output": { "format": "json", "includeTimestamp": false }
}
EOF
for model in "${MODELS[@]}"; do
  for mode in scan agent; do
    flag=$([ "$mode" = agent ] && echo --agent || true)
    echo "== $mode / $model"
    # One failed run must not stop the rest. report.ts scores only the JSON files that exist.
    rm -f "$OUT/$mode-$model.json" # a failed run must not leave an older result behind
    node "$ROOT/dist/cli.js" scan -c "$cfg" --model "$model" --no-cache $flag \
      --output "$OUT/$mode-$model.json" | tee "$OUT/$mode-$model.log" ||
      echo "$mode / $model failed. See $OUT/$mode-$model.log." >&2
  done
done

shopt -s nullglob # a mode with no results adds no arguments
npx --prefix "$ROOT" tsx "$ROOT/eval/report.ts" "$FIXTURE/expected.json" "$OUT"/scan-*.json "$OUT"/agent-*.json \
  | tee "$OUT/results.md"
