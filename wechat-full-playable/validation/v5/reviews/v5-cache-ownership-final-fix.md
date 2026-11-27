# V5 Final Raw Cache Ownership Fix

Date: 2026-11-27.

## Result And Scope

Implemented the remaining exact P2 from `v5-cache-fix-quality.md`.
Old shared-base consumer rejection no longer deletes the retry's newer raw
Promise. The third consumer shares the second base read, and retry dimensions
and pixels remain correct.

Only implementation/test files changed for this task:

- `/Users/bytedance/game/wechat-full-demo/src/image-loader.mjs`
- `/tmp/shici-full-work/tests/image-loader.test.mjs`

This report is the only additional file written. Existing source changes were
preserved. No build, repack, GUI, commit, or asset changes were performed.
Parent documentation and packaging remain pending.

## Implementation

- `releaseRaw` canonicalizes the key and deletes only when the current raw
  entry equals the supplied captured Promise.
- Raw-read rejection uses that same ownership guard.
- Output rejection captures `raw.get(path)` when the output is created,
  including recipe-backed consumers whose delta canonicalizes to the output.
- RGBA success and failure release the captured delta/base Promises through
  the same guarded cleanup.
- RGB-difference success captures and releases its own delta Promise.
- Settled LRU eviction releases a raw entry only when it is the evicted
  cached output Promise, preserving a newer raw dependency at that path.

No reconstruction arithmetic, Canvas pixel writes, recipe selection, return
values, public API, cache limit, or recency policy was redesigned.

## TDD Evidence

Five new tests were added before production edits:

1. Old raw base consumer starts before RGBA delta failure; retry installs the
   second base read; old base rejects; third consumer must share read two.
2. The same sequence with a recipe-backed base consumer whose aliased delta
   canonicalizes to its own output path.
3. Old RGBA success cleanup must preserve the retry's newer base Promise.
4. Old RGB-difference success cleanup must preserve that newer Promise.
5. Settled LRU eviction of an old raw consumer must preserve that newer Promise.

The exact-race fixtures use an output delta alias equal to the output's
canonical key, deferred first delta/base reads, and a deferred second base
read. They assert base reads are two rather than three, delta reads are two,
and retry pixels are exactly `[15,15,30,255]` at `1 x 1`. Both base-consumer
variants also verify their returned image.

Focused command, before and after the implementation:

```sh
/Users/bytedance/.trae-cn/binaries/node/versions/26.13.1/bin/node --test \
  --test-name-pattern='old shared .* base consumer rejection|only removes its owned raw promise' \
  /tmp/shici-full-work/tests/image-loader.test.mjs
```

RED: 0 passed, 5 failed, exit 1. All five failed with base reads `3 !== 2`.
GREEN: 5 passed, 0 failed/cancelled/skipped/todo, exit 0.

## Full Requested Tests

```sh
/Users/bytedance/.trae-cn/binaries/node/versions/26.13.1/bin/node --test \
  /tmp/shici-full-work/tests/image-loader.test.mjs \
  /tmp/shici-full-work/tests/image-recipes-v5.test.mjs
```

**36 passed: original 31 plus 5 new; 0 failed, cancelled, skipped, or todo;
exit 0; 79.512 seconds.**

Coverage includes all six carrier/reconstruction failure modes, aliased
retries, bounded caches, successful pixels, all 120 frozen native textures,
all six cabinet themes, home assets, and both real packaged packedBase
recipes. Existing codec-rounding diagnostics passed their stated contracts;
the pixel-comparison expectations were not weakened.

Both edited modules passed `node --check`, exit 0. Scoped
`git diff --check -- wechat-full-demo/src/image-loader.mjs` passed, exit 0.
No broader project suite was run.

## Source Self-Review

Reviewed the complete edited loader after implementation and checked every
raw cleanup call site. The sole remaining `raw.delete` is behind the
Promise-identity guard. Captures occur synchronously before asynchronous
completion, and RGBA success/failure use the same captured dependencies.
Settled eviction compares against the cached Promise before removing it.
Deleting an owned map entry does not cancel existing consumers.

No additional concern found in this scoped patch. Valid immutable asset
recipes and one-hop aliases retain their existing behavior; invalid recipe
graphs or runtime mutation of recipe/alias metadata were not expanded into
this fix. This is a source/test completion only, not packaged delivery.
