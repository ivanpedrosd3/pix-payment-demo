# Verification — local candidate

Initial implementation created on 2026-12-17 after owner approval of the technical specification. This candidate has not been published.

| Check | Result |
| --- | --- |
| Dependency installation and reproducible Docker build | Passed (owner terminal; npm ci --ignore-scripts) |
| Syntax and lint | Passed; 17 JavaScript files checked |
| React/Vite production build | Passed in Docker |
| Unit / fake-provider contract | 12 passed |
| HTTP tests | 4 passed |
| MySQL integration | 1 combined test passed: concurrency, durable mock provider, deduplication, reconciliation, expiry and uncertain recovery |
| End-to-end mock reconciliation | Passed: BRL 49.90, CREATED → CREATING → PENDING → APPROVED; no money transferred |
| Dependency vulnerability audit | Owner terminal reported zero findings at audit level low |
| QR generation | Passed: 3/3 fixture SVG matrices independently decoded with OpenCV 5.1.0 |
| Compose validation configuration | Passed; isolated runtime exited 0 |
| Dependency license metadata | 216 locked packages inventoried; frontend MIT notice preserved in public build; distribution scope documented |
| Visual checkout interaction | Passed: desktop screenshots and owner-run isolated Chrome keyboard/reconciliation checks at 320, 390, 768 and 1160 px |
| External Mercado Pago sandbox | Not authorized, not performed |
| GitHub Actions | Workflow prepared; not executed remotely |

## Validation evidence — 2026-12-17

Initial local execution passed lint, build and unit tests but HTTP and Docker were blocked by sandbox permissions and the registry was unavailable. The owner then ran the targeted remediation, audit and validation harness on the Mac.

Vite was updated from 8.2.2 to 8.4.4; the local lockfile confirms source-map-js 1.3.0 (previously 1.2.1). The supplied output reports zero vulnerabilities, 16 unit/HTTP tests and one MySQL integration test passed, zero failed or skipped, and exit code 0 for the isolated G2 runtime. This is evidence from the supplied terminal log, not an independent rerun. The log includes Docker raw-iptables warning and temporary MySQL initialization warnings; validation used a disposable isolated environment without published host ports.

PX-01–06, PX-08–19: related domain, HTTP, MySQL and worker/reconciliation automated checks passed. PX-07: strict non-payable QR generation and independent decoding passed. PX-20: built UI is served; visual/interaction/mobile layout review pending. PX-21: contract-only transport/signature fixture passed; no real provider calls. PX-22: audit, lint, build, syntax and isolated runtime passed. PX-23: optional external test not performed.

The pinned qrcode-terminal vendor matrix renders a demonstration SVG only, not a payment QR code.

## Next step

G2 complete in the mock-only scope. Publication and author license require explicit owner approval.

## Independent QR and dependency notices review

Three synthetic identifiers (all zeroes, repeating hexadecimal sequence, all Fs) were passed through the actual mockQr adapter. Its returned SVG path was parsed and rasterized using its module positions and quiet zone at 12 pixels per module; OpenCV QRCodeDetector independently decoded the exact DEMO-PIX:mock- token in all three cases. This verifies the emitted matrix, not a physical camera or actual payment. The lockfile inventory and frontend notice are documented in THIRD_PARTY_NOTICES.md. No browser or Docker access was available in the agent environment; desktop interaction was subsequently evidenced by owner screenshots.

## Desktop visual evidence — 2026-12-17

Owner supplied two screenshots showing authenticated localhost checkout in MOCK mode, a fictional BRL 49.90 order, visible non-payable QR and PENDING status, then Simulated approval with APPROVED in the same order event history and signed notification queued feedback. Desktop happy path passed. No real payment or external provider was used. Mobile viewport/keyboard checks were subsequently completed in the isolated Chrome run below. Screenshots include unrelated browser UI and are not included in the repository.

## Responsive and keyboard validation — 2026-12-17

Owner executed the separate local QA harness from the portfolio workspace. Output confirmed login using the keyboard, no horizontal document overflow at 390, 320, 768 and 1160 px with a pending QR, and keyboard approval without signed notification followed by reconciliation to APPROVED. Temporary Playwright dependencies reported zero audit findings; the shared browser lock was released. This is a focused Chrome smoke test, not a comprehensive WCAG or cross-browser certification. All planned G2 checks passed within the MOCK scope. No actual payment, external sandbox or public release was performed.

## Enhanced accessibility gate — 2026-12-17

The owner requested WCAG 2.2 AA evaluation after the baseline G2 passed. Frontend accessibility remediation implemented; local lint, syntax, 12 unit tests and build passed during remediation. Full runtime and browser audit must be rerun after changes. See ACCESSIBILITY_REPORT.md. No claim of full conformance or release yet.

## Accessibility regression evidence

Owner terminal confirmed the initial accessibility revision passed all 17 runtime tests, mock end-to-end, audit (zero), seven Axe 4.14.1 states (zero violations; color-contrast inconclusive in five), reflow/resize/spacing and pause/resume. Lock released. Subsequent new MOCK expiry changed to 24 hours under WCAG 2.2.1 exception; 13 local unit tests, lint, syntax and build passed. New full runtime and node-level Axe diagnostics pending. See ACCESSIBILITY_REPORT.md.

Second owner regression passed 18 runtime tests, zero audit findings and seven Axe scans with zero detected violations. The only incomplete results were manually reviewed decorative glyphs. Pinned separate accessibility CI tooling has been prepared; shared flow refactor and remote CI are not yet executed. Human VoiceOver and zoom evaluation remains.

Pinned/refactored accessibility check passed on owner Mac: zero audit findings, zero Axe violations and zero unreviewed incomplete nodes, lock released. Remote Actions and human accessibility review pending.

Owner confirmed VoiceOver field/control/error reading, payment status announcements, keyboard operation and 200%/400% zoom without information loss. Scoped accessibility assessment passed tested checks; evidence is owner-reported and full WCAG conformance is not asserted. See ACCESSIBILITY_REPORT.md for scope and remaining evidence gaps. Publication requires explicit approval.

## Release authorization — 2026-12-17

Owner explicitly authorized public source publication as ivanpedrosd3/pix-payment-demo under MIT. No actual provider credentials or real customer data are used. Local assessment results and accessibility limitations are recorded above; GitHub-hosted CI remains to be verified after push.
