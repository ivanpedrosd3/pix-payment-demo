import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {runAccessibility} from './flow.mjs';

// This entry point is intended only for an ephemeral GitHub-hosted Linux runner.
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.platform,'linux');
assert.equal(process.env.PROVIDER_MODE,'MOCK');
assert.equal(process.env.DEMO_API_KEY,'ci-demo-key-fixture-only');
const axeSource=readFileSync(new URL('./node_modules/axe-core/axe.min.js',import.meta.url),'utf8');
if(!await runAccessibility({chromium,axeSource,origin:'http://127.0.0.1:3000',key:process.env.DEMO_API_KEY}))process.exitCode=1;
