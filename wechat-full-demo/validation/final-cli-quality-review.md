# PASS

No material correctness or rebuild-reproducibility bug found in the scoped final code.

## Scope

Read-only quality review after `/tmp/shici-full-work/final-cli-spec-review.md`: `src/native.mjs`, `native-prefix.js`, `build-native.mjs`, and the home-artifact fallback in `src/app.mjs` under `/Users/bytedance/game/wechat-full-demo`. Supporting initialization paths, package configuration, generated bootstrap/runtime boundaries, and existing test logs were inspected. No project edits, UI interactions, browser/DevTools launches, rebuilds, or test reruns were performed.

## Findings

- **Startup/configuration:** `src/native.mjs:3,28-30` statically imports the subpackage configuration, eliminating the protected runtime `game.json` filesystem read while preserving required package loading and manifest reads.
- **Canvas compatibility:** `native-prefix.js:6-19` wraps the main and subsequently created canvases. Numeric roundRect radii become one-element arrays; existing arrays and the original method receiver are preserved. Non-2D contexts are unchanged.
- **Global isolation:** `native-prefix.js:45-50` and `build-native.mjs:3-7` keep adapter writes on the shim and bind all 13 expected names lexically. The inspected generated runtime has matching wrapper arguments; no immutable host-global replacement is introduced.
- **Home fallback:** `src/app.mjs:1064-1066` prefers the separate completed-artifact viewer and otherwise uses the existing repair pass. Controller initialization awaits the initial repair (`:958-960`), so the fallback is available before home creation. Selection retains the old repair until its replacement is ready (`:399-408`). Completed-viewer generation/disposal guards remain intact (`:1015-1033`).
- **Rebuild inputs:** `package.json` invokes the checked-in build script and pins Three.js/esbuild versions. The script emits both the lexical runtime wrapper and bootstrap prefix. `cmp` confirmed the prefix portion of current `game.js` matches `native-prefix.js`; its remaining bootstrap is the expected runtime require. Current runtime includes the three-tick diagnostic.
- **Diagnostic:** `src/native.mjs:6-12,54-64` gates filesystem writes to DevTools, contains write errors, and records failure on startup/tick exceptions. The third successfully returned tick updates the diagnostic with `renderedFrames: 3`.

```mermaid
flowchart LR
  A[Build script] --> B[Prefix and lexical runtime]
  B --> C[Embedded config and adapted canvases]
  C --> D[Initialized repair or completed viewer]
  D --> E[Home rendering and tick diagnostic]
  style C fill:#c8e6c9,color:#1a5e20
```

## Evidence and Limits

Existing logs record **185 tests passed, 0 failed** and **PASS native wx host with one on-screen context**. Actual DevTools evidence of three rendered frames is supplied by the user, not independently collected here.

The counter measures successful tick returns, not GPU presentation; a hidden app can return from tick without rendering. The earlier ready marker denotes startup only. Neither distinction is a material defect in the stated foreground-startup verification.

Rebuild reproducibility was assessed from source inputs and generated-file consistency, not a fresh or byte-for-byte rebuild. An optional Node read-only consistency command could not run because `node` is absent from this shell's PATH; shell inspection and `cmp` supplied the relevant checks instead. Real-device behavior and broader gameplay remain outside scope. This report is the only file written.
