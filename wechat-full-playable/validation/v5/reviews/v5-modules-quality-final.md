# V5 Modules Final Code Quality Review

Date: 2026-11-27

## Findings

**No additional confirmed introduced correctness failures found. PASS within the read-only source/CLI scope below.**

The earlier ledger condition-merge, collection recovery/disposal, shader-cache identity/ownership, and reveal geometry/timeline findings are repaired in the current files. No speculative refactoring or unproven platform failure is proposed.

## Scope

Root: `/Users/bytedance/game/wechat-full-demo`.

Reviewed current module implementations and their changes against `/tmp/shici-full-work/adaptation-before-v5`, using the frozen v5 contracts and `v5-fixed-spec-final.md` as context:

- Ledger: `src/ledger.mjs`, `src/reference/tool-state.mjs`, `src/reference/auction-state.mjs`, and auction pacing; storage/market dependencies read for transaction context.
- Repair: `src/repair-bridge.mjs`, effective reference viewer/model, condition shader hooks, artifact adapter, bench fitting, finish presentation and supporting texture/resource ownership.
- Collection: `src/collection-bridge.mjs`, reference room, record selectors, shelf pagination, and self-collection portions of reference state/main.
- Audio/reveal: `src/audio.mjs`, `src/finish-reveal.mjs`, profiles and host audio contracts.

Read the prior module quality reports and `v5-ledger-merge-fix.md`, `v5-collection-fix.md`, `v5-shader-cache-fix.md`, and `v5-reveal-fix.md`.

Excluded `src/app.mjs`, friends behavior, parent integration acceptance, cloud, GUI, builds, packaging and asset compression acceptance. The user's reported `appdisabledreturn` correction is not independently reviewed here.

## Correctness Assessment

| Area | Assessment |
| --- | --- |
| Durability | Ledger operations stage mutation and coalesce persistence; failed writes restore memory and recoverable storage. Tool quantity/reservation/gift operations retain their rollback boundary. Matching legacy collection conditions fill only an unknown standalone condition, preserve integer endpoints and genuine standalone precedence, and survive consolidation/reload. |
| Consumables | Effective unreserved contact reserves once per batch/stage. Reservation failure restores model progress/coverage before successful progress announcements. Open reservations remain usable across pieces/reload; closed uses do not refund inventory. Stage closure is emitted before handoff/progress. |
| Exact records | Held representatives use highest held grade then valid condition. Sold history remains available through explicit record IDs. Native detail selection filters by item before resolving a record; shelf callbacks and browser history selection carry the selected ID. |
| Shader hooks | Real Three material tests verify distinct upstream default identities, live custom-key receivers/state, one suffix/injection, isolated uniforms when hooks are copied, and stable hooks across condition changes/unknown restoration. |
| Resource lifetime | Collection detail replacement constructs before releasing the prior model. Terminal guards prevent stale detail/room methods from allocating or restarting. Late collection texture completion and partial rejection dispose textures after artifact disposal; late skin completion/rejection cannot redraw disposed rooms. |
| Replay/cancellation | Module replay is presentation-only. Canvas lifetime, dedup and hidden/view/batch cancellation are coherent. Audio cancellation clears scheduled cues, pauses grouped voices, releases ducking, and rejects stale native start callbacks. |
| Reveal | Source-derived tests cover both door projections, delay/endpoints/backface suppression, element-specific holds/easings/transforms, ornamental paths, reduced mode and detached frame snapshots. |

Second-pass self-review challenged candidate issues against the previous adaptation, current callers and the actual Three implementation. No independent subagent tool was available. Inherited behavior, supported fallback semantics, and unproven asynchronous platform scenarios were not promoted to introduced findings.

## Fresh Verification

Node: `/Users/bytedance/.local/node-v22/bin/node`; working directory: the target root.

```sh
/Users/bytedance/.local/node-v22/bin/node --test --test-reporter=spec \
  /tmp/shici-full-work/tests/v5-ledger.test.mjs \
  /tmp/shici-full-work/tests/v5-ledger-merge.test.mjs \
  /tmp/shici-full-work/tests/v5-repair.test.mjs \
  /tmp/shici-full-work/tests/v5-collection-recovery.test.mjs \
  /tmp/shici-full-work/tests/v5-shader-cache.test.mjs \
  /tmp/shici-full-work/tests/v5-audio-reveal.test.mjs \
  /tmp/shici-full-work/tests/v5-reveal-fidelity.test.mjs \
  /tmp/shici-full-work/tests/audio-errors.test.mjs \
  /tmp/shici-full-work/tests/water-audio.test.mjs
```

Result: **105 passed, 0 failed, exit 0**.

```sh
/Users/bytedance/.local/node-v22/bin/node --test --test-reporter=spec \
  --test-skip-pattern='public friend|browser friend|native self and friend|six SVG skins' \
  /tmp/shici-full-work/tests/v5-collection.test.mjs \
  /tmp/shici-full-work/tests/ledger.test.mjs \
  /tmp/shici-full-work/tests/tool-strokes.test.mjs \
  /tmp/shici-full-work/tests/generic-ready-failure.test.mjs \
  /tmp/shici-full-work/tests/module-sync.test.mjs \
  /tmp/shici-full-work/tests/image-loader.test.mjs
```

Result: **62 passed, 0 failed, exit 0**. The name filter deliberately excludes friends and the raster-specific asset case; this is not a complete collection-suite claim.

Additional in-memory native-audio probe: after reduced reveal onset, inject a late `onPlay` following explicit cancellation, batch change, scene change, hide, or sound disable. **All five paths paused the stale voice and retained zero scheduled cues; exit 0.**

Total executed test cases: **167 passed**, plus the five-path probe.

## Flow And Limits

Intent: adopt v5 consumables and condition presentation while retaining durable transactions, exact-record identity and cancellation/resource ownership.

```mermaid
flowchart LR
  A[Effective repair contact] --> B[Reserve consumable durably]
  B --> C[Commit progress and stage event]
  D[Completed ledger record] --> E[Exact-record collection detail]
  D --> F[Presentation-only reveal or replay]
  F --> G[Cancel timers and grouped audio]
  E --> H[Dispose model and late textures]
  style B fill:#bbdefb,color:#0d47a1
  style G fill:#c8e6c9,color:#1a5e20
  style H fill:#c8e6c9,color:#1a5e20
```

Tests use real Three material/model objects with renderer/Canvas facades and some extracted viewer blocks. They do not establish full-viewer pointer/raycast acceptance, GPU shader compilation/linking, rendered pixel parity, native-device playback, perceptual audio quality or end-to-end app durability/replay.

The reveal's disclosed piecewise-affine texture mapping, Canvas shadow/compositing and host caption approximations remain visual limitations, not newly established correctness regressions. Storage rollback still requires a recoverable backend.

Physical PNG paths are not assumed: production image loading resolves manifest aliases and image recipes. No missing-asset finding is inferred from compressed or relocated source filenames. The excluded raster case is not treated as a runtime failure.

Only this requested report was written. No source/test edits, GUI/cloud operations or commits were performed.
