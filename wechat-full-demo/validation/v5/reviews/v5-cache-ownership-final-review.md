# V5 Cache Ownership Final Review

Date: 2026-11-27.

## Spec Verdict: PASS

Fresh execution against the actual production loader:

```sh
/Users/bytedance/.trae-cn/binaries/node/versions/26.13.1/bin/node --test \
  /tmp/shici-full-work/tests/image-loader.test.mjs
```

**20 passed, 0 failed/cancelled/skipped/todo; exit 0; 740.005 ms.**

- Existing success, bounded-cache, six RGBA failure modes, aliased retry,
  late-read completion, and shared-consumer behavior all pass.
- All five new ownership regressions pass: old raw and recipe-backed base
  consumer rejection, old RGBA success, old RGB-difference success, and
  settled LRU eviction.
- The exact prior P2 sequence is exercised with the old consumer created
  before delta failure, retry read two installed before old-base rejection,
  and a third consumer sharing read two. Both consumer variants assert
  two base reads, two delta reads, and retry pixels `[15,15,30,255]` at `1 x 1`.
  See [regressions](file:///tmp/shici-full-work/tests/image-loader.test.mjs#L160-L223).

The implementation report's historical RED run was read, not independently
rerun; this review independently verifies current GREEN behavior.

## Quality Verdict: PASS

**No actionable verified failures remain within the requested ownership scope.**

Second-pass source review checked every raw deletion and output-cache callback:

- [Raw-read rejection](file:///Users/bytedance/game/wechat-full-demo/src/image-loader.mjs#L18-L24)
  releases its captured Promise through the sole identity-guarded `raw.delete`.
- [Settled trimming](file:///Users/bytedance/game/wechat-full-demo/src/image-loader.mjs#L12-L16)
  compares the evicted output Promise, preserving a newer raw dependency.
- [RGBA cleanup](file:///Users/bytedance/game/wechat-full-demo/src/image-loader.mjs#L33-L44)
  captures both carriers synchronously; success and failure release those same
  Promises. RGB success likewise releases its captured delta.
- [Output rejection](file:///Users/bytedance/game/wechat-full-demo/src/image-loader.mjs#L77-L82)
  uses the creation-time raw Promise, closing the prior old-consumer hole.
  Its unconditional output-cache deletion cannot remove a newer output under
  this lifecycle: pending outputs stay cached and are not eligible for trim.

`node --check` and scoped `git diff --check` both exited 0.

## Scope And Identity

Production loader SHA256:
`2472d2c9dc70dabc4cb95a344d89f53d78917c8cabaf3fe6af57ae995b66f7d2`.

Only this report was written. No source/test edits, GUI operations, builds,
repacking, or commits. Invalid/mutable external metadata redesign and unrelated
features were excluded. Parent UI reward fix is independent and not reviewed.
The recipe suite, broader suite, packaged carriers, and GUI were not rerun.
