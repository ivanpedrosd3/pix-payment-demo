# Accessibility evaluation — WCAG 2.2 Level AA

**Date:** 2026-12-17 | **Status:** planned local automated and owner-reported manual checks passed; full conformance has not been independently established.

## Scope and method

Evaluate the complete locally served MOCK checkout, including connection, invalid access key, empty checkout, creating/pending payment, copyable non-payable QR, approved/expired/failed states, missed-notification reconciliation, pausing updates and disconnecting. No live financial transaction or third-party provider is in scope. Follow WCAG-EM: enumerate states, inspect code, test each applicable success criterion, repeat after remediation, and document evidence and exceptions. This is a first-party evaluation, not independent certification.

References: [WCAG 2.2 Recommendation](https://www.w3.org/TR/WCAG22/), [WAI evaluating accessibility](https://www.w3.org/WAI/test-evaluate/), [WCAG-EM](https://www.w3.org/WAI/test-evaluate/conformance/wcag-em/).

## Initial findings and changes

| Finding | Criteria | Remediation | Evidence |
| --- | --- | --- | --- |
| Small muted text had contrast ratios 3.49–4.41:1 in selected pairs | 1.4.3 | Darkened text; selected replacement pairs 5.83–6.29:1 | sRGB calculation and rendered Axe checks passed for scoped states |
| Focus color on white was 2.19:1; input outline border 1.64:1 | 1.4.11, 2.4.7 | Higher-contrast green focus outline and control border | Selected replacement ratios 6.44:1, 4.56:1 |
| Changes in payment state lacked persistent announcements | 4.1.3 | Persistent polite live status and error alert | Source review; owner reported VoiceOver status announcements passed |
| Login errors lacked field association and clear recovery instruction | 3.3.1, 3.3.3 | aria-invalid, description, recovery text and return focus | Source review and automated wrong-key check; owner reported error announcements passed |
| Focus could be lost after view changes or terminal approval | 2.4.3, 2.4.7 | Focus management on login, create, reset, disconnect and terminal state | Automated flow and owner-reported keyboard checks passed |
| History lacked list semantics; scroll box could need separate keyboard navigation | 1.3.1, 2.1.1 | Ordered list with time metadata, no nested scrolling | Source review |
| Small targets and pixel-only font sizes | 2.5.8, 1.4.4, 1.4.10 | Larger control targets; relative font units and reflow rules | Rendered Axe/reflow checks and owner-reported zoom passed |
| Automatic polling lacked pause control | 2.2.2 | Pause/resume control and explicit notice when poll budget ends | Automated flow and owner-reported keyboard checks passed |
| Mock provider formerly expired new charges after 15 minutes | 2.2.1 | Changed new MOCK orders to 24 hours and display expiry; >20-hour exception; manual expiration retained | 13 unit tests plus MySQL and browser regression passed in owner terminal |

No external provider or API input change. Both initial frontend changes and the subsequent MOCK expiry change passed the owner's full Docker suite and Axe regression. Existing locally created payments retain their originally stored expiry.

## Criterion inventory (preliminary)

**R** = reviewed/implementation present, human or rendered evidence still required; **P** = pending; **O** = open issue; **N/A** = preliminary no relevant content, confirm across all states. No R is a conformance claim. All A and AA criteria are considered below; criterion IDs refer to the normative Recommendation, labels are concise.

| Criterion | Initial status | Verification |
| --- | --- | --- |
| 1.1.1 Text alternatives | R | QR alt, equivalent adjacent token, decorative elements |
| 1.2.1 Audio/video-only prerecorded | N/A | No audio/video |
| 1.2.2 Captions prerecorded | N/A | No media |
| 1.2.3 Audio description/media alternative | N/A | No media |
| 1.2.4 Live captions | N/A | No media |
| 1.2.5 Audio description | N/A | No media |
| 1.3.1 Info and relationships | R | Labels, headings, list semantics; accessibility tree |
| 1.3.2 Meaningful sequence | R | DOM order, keyboard and VoiceOver |
| 1.3.3 Sensory characteristics | R | Text-based instructions, not location/color alone |
| 1.3.4 Orientation | P | Portrait and landscape |
| 1.3.5 Identify input purpose | R | Local demo key, quantity are not personal information fields; confirm applicability |
| 1.4.1 Use of color | R | Status text accompanies color |
| 1.4.2 Audio control | N/A | No automatic audio |
| 1.4.3 Minimum contrast | R | Axe zero violations in seven states; two decorative glyphs reviewed below; human visual review remaining |
| 1.4.4 Resize text | R | 200% root font test passed; owner confirmed 200% zoom without information loss |
| 1.4.5 Images of text | R | No text-only imagery; QR encodes token and equivalent text |
| 1.4.10 Reflow | R | 320/390/768/1160 CSS px no horizontal overflow; owner confirmed 400% zoom without information loss |
| 1.4.11 Non-text contrast | P | Borders, focus, control states |
| 1.4.12 Text spacing | R | Automated text-spacing override passed; human no-loss review remains |
| 1.4.13 Hover/focus content | N/A | No additional hover/focus popups |
| 2.1.1 Keyboard | P | All controls, copy, pause/resume, errors, reset and disconnect |
| 2.1.2 No keyboard trap | P | Tab/Shift+Tab throughout |
| 2.1.4 Character key shortcuts | N/A | No app-specific single-key shortcuts |
| 2.2.1 Timing adjustable | R | 24-hour new-order expiry verified in unit, MySQL and displayed in browser; >20-hour exception; prior local fixtures excluded |
| 2.2.2 Pause/stop/hide | R | Pause/resume and return to polling tested |
| 2.3.1 Three flashes threshold | N/A | No flashing or video |
| 2.4.1 Bypass blocks | R | Single short page, no repeated navigation block across pages; landmarks |
| 2.4.2 Page titled | R | HTML title identifies Pix demo |
| 2.4.3 Focus order | P | Verify logical order and transitions |
| 2.4.4 Link purpose | R | Descriptive controls, no ambiguous links |
| 2.4.5 Multiple ways | N/A | Single page/process, no set of navigable pages |
| 2.4.6 Headings/labels | R | Actual headings and named controls |
| 2.4.7 Focus visible | P | Verify visible focus on every enabled control |
| 2.4.11 Focus not obscured | P | Check all focused elements at narrow/zoomed widths |
| 2.5.1 Pointer gestures | R | Single-click native controls only |
| 2.5.2 Pointer cancellation | R | Native click activation; check no action on down alone |
| 2.5.3 Label in name | R | Visible button/field labels supply accessible names |
| 2.5.4 Motion actuation | N/A | No motion input |
| 2.5.7 Dragging movements | N/A | No drag actions |
| 2.5.8 Target size | P | Axe plus target-boundary measurement |
| 3.1.1 Language of page | R | lang=en |
| 3.1.2 Language of parts | R | English UI; currency and identifiers are tokens |
| 3.2.1 On focus | R | No automatic action on focus |
| 3.2.2 On input | R | Quantity updates total only; submit is explicit |
| 3.2.3 Consistent navigation | N/A | Single page/process |
| 3.2.4 Consistent identification | R | Same function labels across states |
| 3.2.6 Consistent help | N/A | No repeating help mechanism across pages |
| 3.3.1 Error identification | P | Wrong key and request failure feedback |
| 3.3.2 Labels/instructions | R | Input labels, help text, non-payable warning |
| 3.3.3 Error suggestion | P | Incorrect key recovery; other recoverable errors |
| 3.3.4 Error prevention | P | No real money/legal commitment; confirm whether stored user-controllable data triggers applicability; review/restart controls |
| 3.3.7 Redundant entry | R | No repeated entry in same process; reconnect is separate session |
| 3.3.8 Accessible authentication | P | No cognitive test; paste supported; test with assistive technology |
| 4.1.2 Name/role/value | P | Axe, accessibility tree, VoiceOver |
| 4.1.3 Status messages | P | Announcements on pending/terminal/error/copy/pause |

4.1.1 Parsing is removed in WCAG 2.2; semantic markup remains relevant to other criteria.

## Execution gates

1. Rerun dependency audit and isolated full Docker runtime checks.
2. Run owner-side isolated Chrome with axe-core on login/error/empty/pending/approved/expired/failed; check keyboard, reflow, resizing, text spacing and pause/resume. Review every incomplete rule manually; zero automated violations alone is insufficient.
3. Human evaluation: VoiceOver with Safari and Chrome where available; keyboard-only Tab/Shift+Tab; at 200%/400% zoom test all views; verify status announcements, copy, error recovery, focus, no obscured content and target sizes. Confirm each preliminary N/A and verify expiry. Consider a second browser and user evaluation. No official certificate or conformance claim until criteria reviewed and supported.
4. Retest fixes, complete criterion findings and publish scoped report. Add repeatable automated gate to CI with reviewed pinned tooling once local tests pass. Remote CI cannot be verified until publication is authorized.

## Manual checklist (Portuguese)

- Ative o VoiceOver com Command+F5 (ou atalho configurado). Comece no login: confirme anúncio do título, rótulo do campo, aviso de simulação e instruções.
- Digite uma chave fictícia incorreta. Confirme anúncio do erro, indicação do campo e orientação para recuperar a chave. Sem compartilhar a chave verdadeira, cole-a e conecte.
- Navegue por Tab e Shift+Tab pelo checkout inteiro. Confira foco visível, ordem coerente, ausência de bloqueios e controle de pausa/retomada.
- Crie um pagamento. Confirme anúncio do estado pendente, texto alternativo do QR, token copiável e aviso de que não é pagável. Aprove, expire e falhe em pedidos separados; confirme anúncio do resultado, sem depender da cor.
- Verifique todas as telas com zoom de 200% e 400% e janela estreita; não deve haver informação cortada, sobreposição nem rolagem horizontal para conteúdo comum. Teste orientação vertical e horizontal.
- Relate cada resultado como aprovado, falha ou não testado; não compartilhe a chave de acesso nem dados de outras abas. A etapa automatizada não substitui esta revisão.

## Owner-run automated evidence — 17 December 2026, 17:10 Bahia

Full isolated Docker run after initial frontend changes: 16 unit/HTTP tests, one combined MySQL integration, build, lint, syntax, mock reconciliation, exit 0 and zero npm audit findings. Axe-core 4.14.1: **zero detected violation nodes in all seven states**. Login and login-error had no incomplete rule; empty-checkout, pending, approved, expired and failed each had color-contrast marked incomplete. Those are not passes for contrast. Reflow at 320/390/768/1160 px, 200% root text resize, WCAG spacing override, pause/resume and keyboard approval with omitted notification succeeded. Shared lock released. Full WCAG AA remains unverified.

The next audit prints incomplete node selectors and computed colors without access keys, to support manual contrast review. New simulated charges now expire after 24 hours instead of 15 minutes, applying the WCAG 2.2.1 exception for limits longer than 20 hours (see [2.2.1](https://www.w3.org/TR/WCAG22/#timing-adjustable)). The explicit manual Expire action still works. Prior local sample orders retain stored deadlines and are not part of the fresh-checkout evaluation. An added unit test proves pending immediately before and expired at the 24-hour boundary; the MySQL test also asserts the stored duration. Lint, check, build and all 13 local unit tests passed. Rerun Docker/axe for this revision, then record human VoiceOver and zoom evidence before further statements.

## Second owner regression — 17 December 2026, 17:15 Bahia

The owner supplied the full terminal output. 17 unit/HTTP tests plus one combined MySQL integration test passed (18 total), including the new 24-hour expiry. Build, lint, syntax, full MOCK reconciliation and both npm audits passed. Playwright 1.66.0 / axe-core 4.14.1 scanned seven states; zero detected violations. Reflow, 200% resize, spacing and pause/resume passed; shared lock released.

### Color-contrast incomplete nodes: manual source/computed-color review

Every incomplete node was one of two non-interactive, meaningless decorative glyphs, explicitly aria-hidden and redundant to nearby visible semantic content.

| Selector | Computed foreground/background | Ratio | Decision |
| --- | --- | --- | --- |
| .product-icon | #286c5a / #e5f1ed | 5.36:1 | decorative; also exceeds 4.5:1 |
| .empty-icon | #79a996 / #ffffff | 2.65:1 | pure decoration (diamond above explicit No payment yet heading); 1.4.3 incidental exception; not information required to understand content or identify a UI control under 1.4.11 |

These are manually reviewed findings, not ignored violations. The retrieved styles have opacity 1. The next CI gate rejects any new incomplete node other than these exact decorative glyphs (including aria-hidden check), without suppressing the Axe rule. All other human checks remain required.

### Regression tooling prepared

The local owner-tested browser flow has been factored into qa/accessibility/flow.mjs, with pinned Playwright 1.66.0 and Axe 4.14.1 in a separate test-only lockfile, and a Linux CI entry point. GitHub Actions is configured to execute the flow on isolated Chromium and reject violations or unreviewed incomplete nodes. Syntax and lockfile reviewed; the refactored flow subsequently passed in the owner terminal; remote CI is not available before authorized publication. The owner can run the lock-aware local wrapper in browser-only mode to revalidate. This automated gate is not a complete WCAG conformance assessment.

### Local tooling installation correction

Owner browser-only rerun stopped before browser launch with npm EUSAGE (a temporary-directory package entry was inferred under --prefix). Changed the owner wrapper to enter the temporary QA directory before npm ci and npm audit; CI similarly uses the QA working-directory. Reproduced a successful offline clean installation from the unchanged separate lockfile using Node 26.5.0 / npm 11.17.0 (Playwright 1.66.0 and Axe 4.14.1). The subsequent owner rerun passed registry audit and browser flow. No application dependency or behavior changed.

### Locked-tooling regression confirmation

Owner supplied successful browser-only rerun: Playwright 1.66.0 / Axe 4.14.1, zero vulnerabilities in QA audit, seven states with zero violation nodes and zero unreviewed incomplete nodes; the same two decorated glyphs were explicitly matched by the review guard. Reflow at 320/390/768/1160 px, 200% root resize, text spacing, pause/resume and terminal states passed; shared lock released. Pinned separate toolchain and shared test flow now verified locally. GitHub-hosted Linux runner remains pending; see owner manual confirmation below.

## Owner-reported manual verification — 2026-12-17

The project owner confirmed all four requested manual checks in chat. This is owner-reported evidence, not an independently observed or recorded test session. Browser version and exact assistive technology configuration were not independently captured.

| Check | Reported result | Relevant criteria |
| --- | --- | --- |
| VoiceOver reads fields, buttons and error feedback | Passed | 1.3.1, 3.3.1, 3.3.2, 4.1.2 |
| Status transitions are announced | Passed | 4.1.3 |
| Keyboard interaction works | Passed | 2.1.1, 2.4.3, 2.4.7 (partial functional evidence) |
| 200% and 400% zoom do not truncate information | Passed | 1.4.4, 1.4.10 |

## Evaluation outcome and limits

The local release candidate passed all executed automated and reported manual checks. Automated evidence: 18 runtime tests and 7 audited UI states with 0 Axe violations and 0 unreviewed incomplete nodes; the two decorative results were reasoned and recorded. Manual evidence: the four checks above passed per owner. No known accessibility failures remained in the exercised flow. The criterion inventory is a traceability record and not a completed formal conformance claim: detailed per-state human tests (including landscape orientation, pointer cancellation, every focus/target boundary and non-text contrast, copy behavior and authentication), independent assistive technology/browser coverage and an external audit were not separately evidenced. No W3C certification, broad WCAG compliance guarantee or independent attestation is claimed. The scoped evaluation can accompany an authorized public source release with those limitations disclosed. Remote regression execution remains pending publication.
