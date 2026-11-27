# V5 Friends Specification Recheck

Date: 2026-11-27

Verdict: **PASS within the requested read-only source/CLI scope.** No concrete remaining failure was found for F1-F4 or the fixed disabled browser return.

Root: `/Users/bytedance/game/wechat-full-demo`.
Authorities: `/tmp/shici-full-work/v5-friends-spec-final.md` F1-F4, `/tmp/shici-full-work/v5-friends-integration-fix.md`, and the browser-return finding in `/tmp/shici-full-work/v5-fixed-spec-final.md`.

## Acceptance Results

| Requirement | Result and Current Evidence |
| --- | --- |
| F1: Service-authoritative participation and intentional withdrawal retry | **PASS.** Native settings and the self summary use service public/tombstone state, not the independently saved profile flag ([app.mjs:229-245](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L229-L245)). Pending withdrawal blocks the public toggle; retry saves private intent, clears the queued snapshot and calls only explicit album removal ([app.mjs:573-610](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L573-L610)). Both settings layouts show the private/pending explanation, disable the public checkbox and expose an enabled retry control ([ui-renderer.mjs:310-369](file:///Users/bytedance/game/wechat-full-demo/src/ui-renderer.mjs#L310-L369)). Offline removal, timeout/late completion, failed preference/consent saves and separate subsequent re-opt-in pass. Removal targets album v1/v2 only. |
| F2: Update existing public albums after committed repair, sale and effective theme changes | **PASS.** The completion callback reaches `finished()`, which requires model persistence and successful new ledger registration before updating ([app.mjs:386-397](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L386-L397), [app.mjs:437-449](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L437-L449)). Auction publication requires a successful newly committed sale, not an already-sold replay ([app.mjs:804-811](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L804-L811)). Theme publication requires entitlement, successful persistence and an actual change; failed persistence restores the previous theme ([app.mjs:659-667](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L659-L667)). |
| F2: Bounded queue, consent and failure handling | **PASS.** One active automatic updater retains at most one latest committed snapshot; native public consent and no tombstone are required at capture and before dispatch ([app.mjs:289-309](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L289-L309)). Automatic dispatch does not supply `userAction:true`. The album service queue additionally rechecks epoch/consent/tombstone/unknown state before writes ([native-friends.mjs:82-127](file:///Users/bytedance/game/wechat-full-demo/src/native-friends.mjs#L82-L127)). Tests confirm latest-snapshot coalescing, withdrawal cancellation, repair/ledger/auction/theme save failure suppression, private/pending suppression, and no cloud-failure retry loop or local rollback. A sale removes the last held featured species while retaining historical discovery. |
| F3: No retained blank native board after background/foreground | **PASS.** Pause hides/cancels OD and deliberately clears the native leaderboard modal; resume does not reopen, prompt, read permission or publish ([app.mjs:375-384](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L375-L384)). Explicit re-entry shows a fresh session and checks current permission through the existing entry flow ([app.mjs:531-538](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L531-L538)). The production pause/resume wrappers and native lifecycle route reach these controller methods ([app.mjs:1766-1773](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L1766-L1773), [native.mjs:61](file:///Users/bytedance/game/wechat-full-demo/src/native.mjs#L61)). |
| F4: Native rejects fabricated main-domain friend routes | **PASS.** Every non-self `friend:*` action returns before assigning `friendId` or looking up a profile; native non-self profile lookup returns null; captured fixture actions are disabled ([app.mjs:237-245](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L237-L245), [app.mjs:560-570](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L560-L570), [app.mjs:850-854](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L850-L854)). Native self settings remain usable. Browser public demo albums and private demo profiles remain available. Friend-service tests also pass generated OD isolation/no-write/no-return-channel checks. |
| Fixed browser friend-room return | **PASS.** The actual collection painter passes `disabled=false` for `#friend-room-back`; the real hit tester returns that selector ([app.mjs:1346-1349](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L1346-L1349), [ui-renderer.mjs:114-118](file:///Users/bytedance/game/wechat-full-demo/src/ui-renderer.mjs#L114-L118), [ui-renderer.mjs:586-587](file:///Users/bytedance/game/wechat-full-demo/src/ui-renderer.mjs#L586-L587)). Dispatch through the controller clears the read-only friend room and returns home with the leaderboard open ([app.mjs:699-701](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L699-L701)). Acceptance uses the rendered hit, not just direct selector dispatch. |
| Related enabled native UI controls | **PASS.** Native self settings, permission and score-withdrawal buttons now pass `disabled=false` ([app.mjs:1564-1568](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L1564-L1568)). Rendered-hit tests/probes reach self settings, the permission handler and score-only removal. |
| No startup publication or automatic score write | **PASS.** Initialization suppresses the updater even when a resumed finished model registers locally ([app.mjs:293-294](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L293-L294), [app.mjs:1114-1122](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L1114-L1122)). The real `createApp` delegates to this controller; its `onSync` does not publish ([app.mjs:1206-1225](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L1206-L1225)). Repository call-site inspection finds score synchronization only in the explicit `#friend-sync-score` handler ([app.mjs:702-714](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L702-L714)). Repair, sale, theme, viewing and private featured changes do not write scores. |

The existing native devtools startup probe remains read-only, not upload-free by virtue of doing nothing: it can read granted settings and request OD reads. Non-devtools foreground reconciliation can delete existing tombstones, but cannot publish or authorize ([native.mjs:38-45](file:///Users/bytedance/game/wechat-full-demo/src/native.mjs#L38-L45), [native-friends.mjs:258-260](file:///Users/bytedance/game/wechat-full-demo/src/native-friends.mjs#L258-L260)). These existing paths are consistent with the reviewed specification.

```mermaid
flowchart LR
  A[Successful local repair, sale or theme commit] --> B{Existing native public consent and no tombstone?}
  B -->|Yes| C[One active updater and latest committed snapshot]
  C --> D[Recheck consent and serialize album write]
  B -->|No| E[No publication]
  F[Explicit withdrawal] --> G[Private pending state]
  G --> H[Enabled retry deletes albums only]
  H --> I[Remain private until separate explicit opt-in]
  style C fill:#c8e6c9,color:#1a5e20
  style D fill:#bbdefb,color:#0d47a1
  style G fill:#fff3e0,color:#e65100
```

## Fresh Verification

Node: `/Users/bytedance/.local/node-v22/bin/node`.
Working directory: `/Users/bytedance/game/wechat-full-demo`.

```sh
/Users/bytedance/.local/node-v22/bin/node --test --test-reporter=spec \
  /tmp/shici-full-work/tests/v5-friends-integration.test.mjs

/Users/bytedance/.local/node-v22/bin/node --test --test-reporter=spec \
  open-data-domain/friends.test.mjs \
  /tmp/shici-full-work/tests/app.test.mjs \
  /tmp/shici-full-work/tests/v5-controller.test.mjs \
  /tmp/shici-full-work/tests/v3-ui-real-layout.test.mjs \
  /tmp/shici-full-work/tests/ledger.test.mjs \
  /tmp/shici-full-work/tests/v5-ledger.test.mjs \
  /tmp/shici-full-work/tests/v5-ledger-merge.test.mjs \
  /tmp/shici-full-work/tests/auction-differential.test.mjs

git diff --check -- src/app.mjs src/ui-renderer.mjs
```

Results: **23/23 integration tests PASS; 151/151 related regressions PASS; 174 total, zero failures, skips or cancellations.** Both test commands and the diff check exit 0. The regression run includes 21 friend-domain/service tests and seven real-layout tests.

Additional stdin-only verification reused the integration fixture/helpers in memory, without editing the test file. Four probes passed with exit 0:

- Captured-layout retry rendered hit -> actual controller -> album-only deletion, no additional album set, private after cleanup.
- Fallback-layout retry rendered hit -> the same deletion/private behavior.
- Native permission rendered hit -> actual permission handler -> one fresh permission read, no set or delete.
- Native score-withdrawal rendered hit -> actual removal handler -> score key only, no set, ranking consent private.

The integration tests import the real controller, ledger, native friends service and UI renderer. wx/cloud/storage are in-memory doubles. Painter tests execute the actual painter function source with Canvas/image facades and the real hit tester. The production native lifecycle and input routing were inspected statically; full GUI execution was not performed.

## Scope And Limits

Only this report was written. No source/test edits, asset writes, dependency installation, GUI operation, real cloud call, upload, commit, rebuild, packaging or asset-generation command was performed. Existing dirty-worktree changes were not reverted. Parent build/assets work remains exclusively with the parent; no current runtime/browser bundle freshness claim is made.

PASS applies to the requested integration fixes and CLI/source acceptance, not complete device or visual acceptance. Real-account propagation, two-account album visibility/withdrawal, AppID privacy approval, device overlay behavior and perceptual parity remain unverified. The existing broader-spec harness/asset-path caveats are outside this focused recheck; a clean entire-project suite is not claimed.

Second-pass validation reread each acceptance path against the current source and fresh execution evidence. No independent reviewer agents were available.
