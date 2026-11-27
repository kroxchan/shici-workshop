# V5 Integration Quality Final Review

Date: 2026-11-27

## Findings

**PASS within the requested read-only source and CLI scope. No concrete actionable code-quality defect found.**

Reviewed current `app.mjs`, `ui-renderer.mjs`, `native.mjs`, `native-friends.mjs`, and OD source plus the existing generated OD entry. The PASS specification recheck and integration fix report were context, not substitutes for source inspection or fresh tests. No speculative refactor is recommended.

Intent: preserve explicit, independent score/album consent; refresh existing public albums only from committed local changes; reject stale sessions and fabricated native friend routes; keep painted controls reachable through the actual coordinate mappings.

## Review Evidence

| Area | Result and Evidence |
| --- | --- |
| Controller and lifecycle | PASS. Opening other modals/views hides OD; native pause cancels the OD gesture and closes the leaderboard; resume does not reopen it or authorize/publish. Explicit re-entry creates a fresh session. Production wrappers clear tracked friend pointers and cancel main-domain pointers. [app.mjs:375-384](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L375-L384), [app.mjs:531-538](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L531-L538), [app.mjs:1766-1773](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L1766-L1773), [native.mjs:55-61](file:///Users/bytedance/game/wechat-full-demo/src/native.mjs#L55-L61). |
| Stale data and callbacks | PASS. Hide/show invalidates permission epochs; OD resets its board, timers, gestures and image state on hide/loading, and rejects old sessions and fetch generations. Failed refresh cannot retain clickable old rows. Fresh probes resolved a new-session request before its predecessor and verified the predecessor could neither repaint nor reactivate data. [native-friends.mjs:129-139](file:///Users/bytedance/game/wechat-full-demo/src/native-friends.mjs#L129-L139), [native-friends.mjs:206-232](file:///Users/bytedance/game/wechat-full-demo/src/native-friends.mjs#L206-L232), [domain.mjs:36-75](file:///Users/bytedance/game/wechat-full-demo/open-data-domain/domain.mjs#L36-L75), [domain.mjs:100-113](file:///Users/bytedance/game/wechat-full-demo/open-data-domain/domain.mjs#L100-L113), [renderer.mjs:135-170](file:///Users/bytedance/game/wechat-full-demo/open-data-domain/renderer.mjs#L135-L170). |
| Consent and queues | PASS. Native settings derive public/pending state from the service. Automatic updates have one active loop and at most one latest committed snapshot; service writes recheck consent, epoch, tombstone and unknown state. Explicit settings discard stale controller snapshots. A fresh probe confirmed a featured change queued behind an automatic write wins without a later stale automatic overwrite. Withdrawal blocks re-opt-in until cleanup and a separate user choice. [app.mjs:229-235](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L229-L235), [app.mjs:289-309](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L289-L309), [app.mjs:573-610](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L573-L610), [native-friends.mjs:82-127](file:///Users/bytedance/game/wechat-full-demo/src/native-friends.mjs#L82-L127). |
| Save and cloud failures | PASS. Model and ledger completion must commit before publication; duplicate completion and sold replay do not republish. Failed sale saves roll back held inventory; failed theme persistence restores the old theme and suppresses publication. Profile/initial consent save failures suppress uploads. Cloud failure leaves the local commit intact without an autonomous retry loop. Timeouts retain unknown/revocation protection; late completion triggers cleanup while a tombstone exists. [app.mjs:386-397](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L386-L397), [app.mjs:659-667](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L659-L667), [app.mjs:804-811](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L804-L811), [native-friends.mjs:90-112](file:///Users/bytedance/game/wechat-full-demo/src/native-friends.mjs#L90-L112). |
| Native fixture exclusion | PASS for behavior and data isolation. Native non-self routes return before assigning or looking up the friend; native profile lookup returns null; captured non-self actions are disabled. The native board uses OD rather than the browser fixture painter. OD validates cloud payloads and has no write or identity-return channel; generated-entry isolation tests pass. Browser fixture browsing remains available intentionally. This is not a claim that every browser fixture literal is stripped from the native bundle. [app.mjs:237-245](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L237-L245), [app.mjs:560-570](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L560-L570), [app.mjs:850-854](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L850-L854), [app.mjs:1598-1600](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L1598-L1600), [domain.mjs:117](file:///Users/bytedance/game/wechat-full-demo/open-data-domain/domain.mjs#L117). |
| Exact screen-pixel touch | PASS in source/mock execution. Native forwards client screen pixels directly to OD before applying the main-domain reference mapping. Service converts each axis using actual rounded backing dimensions; OD uses its rendering transform's inverse. Actual app input/resize functions reached the real OD refresh hit at 413x917/DPR 2.75 and 768x1024/DPR 1.5. Pointer ownership, end/cancel and hide suppression passed. Browser return and native settings controls are enabled real UI hits, not just direct selector calls. [app.mjs:1674-1681](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L1674-L1681), [app.mjs:1710](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L1710), [app.mjs:1730](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L1730), [app.mjs:1756-1764](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L1756-L1764), [native-friends.mjs:161-169](file:///Users/bytedance/game/wechat-full-demo/src/native-friends.mjs#L161-L169), [native-friends.mjs:194-204](file:///Users/bytedance/game/wechat-full-demo/src/native-friends.mjs#L194-L204), [renderer.mjs:147-169](file:///Users/bytedance/game/wechat-full-demo/open-data-domain/renderer.mjs#L147-L169). |
| Startup and independent score consent | PASS. Startup completion registration suppresses the album updater. Score synchronization is an explicit action only; album changes and album-only withdrawal do not modify scores. Devtools startup probing reads granted settings/OD only; non-devtools foreground reconciliation removes existing tombstones, without opt-in or publication. [app.mjs:293-294](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L293-L294), [app.mjs:702-714](file:///Users/bytedance/game/wechat-full-demo/src/app.mjs#L702-L714), [native.mjs:38-45](file:///Users/bytedance/game/wechat-full-demo/src/native.mjs#L38-L45), [native-friends.mjs:258-260](file:///Users/bytedance/game/wechat-full-demo/src/native-friends.mjs#L258-L260). |

```mermaid
flowchart LR
  A[Committed repair, sale or theme] --> B{Existing album consent?}
  B -->|Yes| C[Active update plus latest snapshot]
  C --> D[Service rechecks consent and epoch]
  D --> E[Serialized cloud operation]
  F[Explicit withdrawal] --> G[Private tombstone blocks uploads]
  G --> H[Delete albums; late writes trigger cleanup]
  I[Screen-pixel gesture] --> J[Rounded backing-pixel conversion]
  J --> K[OD hit within current session]
  L[Hide or newer session] --> M[Invalidate data and permission callbacks]
  style C fill:#c8e6c9,color:#1a5e20
  style D fill:#bbdefb,color:#0d47a1
  style G fill:#fff3e0,color:#e65100
  style M fill:#f3e5f5,color:#7b1fa2
```

## Fresh Verification

Working directory: `/Users/bytedance/game/wechat-full-demo`.

```sh
/Users/bytedance/.local/node-v22/bin/node --test --test-reporter=spec \
  open-data-domain/friends.test.mjs \
  /tmp/shici-full-work/tests/app.test.mjs \
  /tmp/shici-full-work/tests/v5-controller.test.mjs \
  /tmp/shici-full-work/tests/v5-friends-integration.test.mjs \
  /tmp/shici-full-work/tests/v3-ui-real-layout.test.mjs \
  /tmp/shici-full-work/tests/ledger.test.mjs \
  /tmp/shici-full-work/tests/v5-ledger.test.mjs \
  /tmp/shici-full-work/tests/v5-ledger-merge.test.mjs \
  /tmp/shici-full-work/tests/auction-differential.test.mjs \
  /tmp/shici-full-work/tests/input.test.mjs

git diff --check -- src/app.mjs src/ui-renderer.mjs src/native.mjs
```

Results: **176 tests passed, zero failures, cancellations or skips; both commands exited 0.** Includes 23 integration tests, 21 friend-service/OD tests and seven real-layout tests.

Seven additional stdin-only probes passed:

- Fallback rendered retry -> real controller -> album-only cleanup, remaining private.
- Captured rendered retry -> the same cleanup/private behavior.
- Explicit featured update supersedes an automatic queued snapshot with one concurrent write.
- Fractional screen pixels map to actual rounded backing pixels; wrong pointer and hidden-session events are rejected.
- Reopened OD rejects stale callbacks/messages; failed refresh removes old row navigation.
- Actual app input and resize functions -> native service -> real OD refresh hit at both non-reference sizes above.
- Actual app cancel forwarding -> OD gesture cancellation.

One initial supplemental harness run incorrectly attempted to settle a second held write after switching the mock to immediate completion. It failed with `TypeError: waiting.shift(...) is not a function`. Keeping the mock held through both queued writes corrected the harness; all five probes in that rerun and both subsequent input probes exited 0. No production or test-file change was involved.

## Scope And Limits

Only this report was written. Tests used in-memory storage/cloud/Canvas doubles; extracted painter/input functions were executed without GUI or WebGL startup. No real data mutation, source/test edit, dependency installation, build, upload, asset modification or GUI operation was performed.

Physical PNG availability and parent asset compression/build changes were excluded from findings. Logical image aliases were not treated as requirements for physical PNG files. No runtime/package freshness, compression fidelity or full-project-suite claim is made.

Real-device screenCanvas placement, OS permission interaction, real-account propagation, two-account visibility/withdrawal and AppID privacy approval remain unverified. Production native lifecycle routing was inspected statically; the supplemental input tests exercise actual function source with host facades, not a running device.

Second-pass self-validation reread consent, async ordering, lifecycle and coordinate paths and challenged potential findings against call sites and fresh probes. Independent reviewer agents were unavailable. No confirmed issue remained to report or fix.
