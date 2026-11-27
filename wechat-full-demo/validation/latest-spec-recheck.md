# Latest Market Business Spec Recheck

**Verdict: PASS. F1 is resolved; no incidental business-spec change was found in the reviewed app delta.**

## Scope

Focused, read-only recheck of `/Users/bytedance/game/wechat-full-demo/src/app.mjs` borrowing behavior and `/tmp/shici-full-work/tests/latest-market.test.mjs`, against frozen `/tmp/shici-full-work/source-v4/asset-demo/tools-home.mjs`. Inputs: `latest-spec-review.md` and `trial-priority-fix.md`. Other contracts retain the previous business review's PASS findings; comprehensive discovery was not repeated. This is the spec-review gate only, not the subsequent quality-review approval.

## Evidence

| Contract | Result | Evidence |
| --- | --- | --- |
| Current selection, unfinished purchases in receipt order, then starter | PASS | Frozen `tools-home.mjs:42-46` constructs that order. Current `app.mjs:560` uses `[selection, ...availableMaterials(ledger).filter(p => p.batchId !== 'starter'), STARTER]`. `availableMaterials` preserves the purchases array order without sorting (`app.mjs:53-55`). Current selection remains first, even when it is starter. |
| Eligibility unchanged | PASS | `app.mjs:561-565` still rejects completed batches and accepts missing saves or `collect`/`clean` only. Current selection uses the live repair model; other batches use their saved model. Only the candidate-list line changed since the previous reviewed snapshot. |
| Active piece unchanged | PASS | `app.mjs:567-568` still passes `saved?.active || 0`, matching frozen `tools-home.mjs:48`. Regression asserts fallback purchase piece 2 (`latest-market.test.mjs:182`). |
| Picker remains starter-first | PASS | `availableMaterials` remains `[STARTER, ...purchases]`, filtered only for completion (`app.mjs:53-55`). Regression asserts `['starter', first.batchId, second.batchId]` both before and after borrowing (`latest-market.test.mjs:178,189`). |
| Actual F1 scenario | PASS | New regression (`latest-market.test.mjs:168-190`) buys two real batches, selects the first at `fill`, saves the second at `collect` with active piece 2, and leaves starter at `clean`. It invokes the actual quotation and `#tool-trial` action; the second purchase receives the trial, not starter. |
| No incidental borrowing side effects | PASS | Regression also checks once-only flag, unchanged selected first batch and its `fill` step, wallet, receipts and unsold offer (`latest-market.test.mjs:183-188`). Offer validation and all other handler lines remain unchanged. |

The source deduplicates batch IDs; standalone may revisit the selected batch in the purchase list. That pre-existing difference does not change the first eligible target, and was not introduced by this fix.

## App Delta Verification

This directory is not a Git repository, so a Git diff was unavailable. Instead, an in-memory reverse substitution of the single candidate-list line reproduced the exact SHA-256 recorded in the previous review. No file was rewritten for this comparison.

- Current `src/app.mjs`: `7cdf9f3ebd3a7bd0aa037d99688858999d0ef9e38616f5984085c9648fa76162`.
- Fixed candidate line occurs exactly once.
- Replacing it in memory with `const candidates = [selection, ...availableMaterials(ledger)];` gives `e139b81efa86ebe6e36f390a12b9ba3bc08009817d147c6be46e4bbf7a0d1798`, exactly the previous reviewed app hash.
- Therefore the entire app delta from that snapshot is the reported one-line fix; eligibility, active-piece selection, picker and surrounding behavior are unchanged.
- Reviewed test SHA-256: `e3989696d8b6c4b1c334f3d6caa2f35a240423d6c8d7e76234032c4751b6a140`.
- Frozen `tools-home.mjs` SHA-256: `00e13fe55c6f05ec7665a1341593385ceb7882fd3af7ea6215ab35ed8871df13`.

## Fresh Verification

Node binary: `/Users/bytedance/.local/node-v22/bin/node`, version `v22.23.3`.

```bash
/Users/bytedance/.local/node-v22/bin/node --test --test-reporter=tap /tmp/shici-full-work/tests/latest-market.test.mjs
```

Observed exit **0**: **23 passed, 0 failed, 0 skipped, 0 cancelled**. F1 regression was TAP subtest 15 and passed. Existing starter borrowing and stale-quotation rejection also passed. TAP was emitted directly without filtering.

No code/test edits, commits, original/frozen source modifications, broad suite, build, repack or browser operations were performed. The only intentional file write by this reviewer is this report.
