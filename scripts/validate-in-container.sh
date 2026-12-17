#!/bin/sh
set -eu
[ "${PROVIDER_MODE:-}" = MOCK ] && [ "${DB_NAME:-}" = pix_demo_test ] && [ "${DB_HOST:-}" = db ] || { echo 'Disposable MOCK database required'; exit 1; }
printf '\n=== G2: syntax, lint, frontend build and unit/HTTP tests ===\n'
npm run check
npm run lint
npm test
printf '\n=== G2: MySQL integration ===\n'
npm run test:integration
printf '\n=== G2: end-to-end reconciliation ===\n'
node src/server.js &
api_pid=$!
node src/worker.js &
worker_pid=$!
cleanup(){ kill "$api_pid" "$worker_pid" 2>/dev/null || true; wait "$api_pid" 2>/dev/null || true; wait "$worker_pid" 2>/dev/null || true; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
node --input-type=module - <<'JS'
import {setTimeout as sleep} from 'node:timers/promises';
for(let i=0;i<50;i++){try{const r=await fetch('http://127.0.0.1:3000/health/ready',{signal:AbortSignal.timeout(1000)});if(r.ok)process.exit(0);}catch{}await sleep(500);}
throw Error('Readiness timeout');
JS
npm run demo
printf '\nG2 Pix runtime checks passed. Audit and visual review remain separate gates.\n'
