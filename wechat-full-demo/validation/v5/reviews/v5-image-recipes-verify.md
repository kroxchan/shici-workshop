# Independent V5 Image Recipe Verification

Verified 2026-11-27. Product was read-only; no production edits, GUI operations, builds, packaging, or validation-output writes.

## Result

24 tests passed, 0 failed, 0 skipped in 23.79 seconds:

```sh
/Users/bytedance/.trae-cn/binaries/node/versions/26.13.1/bin/node --test \
  /tmp/shici-full-work/tests/image-recipes-v5.test.mjs \
  /tmp/shici-full-work/tests/v5-collection.test.mjs
```

The pass count includes a **known-risk characterization**, not a claim that all raw cache entries are bounded.

Test files:
- `image-recipes-v5.test.mjs`: actual production loader, alias/recipe checks, frozen pixel comparisons, synthetic branch/error/cache cases.
- `v5-collection.test.mjs`: only its raster checks were changed to actual loader output and Canvas pixels. Other collection checks were preserved.
- `image-recipes-v5-probe.mjs`: read-only reproducer isolating PNG/WebP Canvas decoder differences and clean-hand source identity.

## Main Preview Evidence

The initial manifest inspection showed the incorrect crop `(0,424,780,1000)`. The parent corrected it; the passing run reads the corrected production metadata. Every main preview recipe now uses **`{x:24,y:410,width:732,height:1020}`**, matching `cabinet-skins.json`'s source-coordinate crop `(12,205,366,510)` at scale 2.

The expected image is independently generated from frozen `source-v5/collection-demo/src/cabinet-skins.mjs`: `cabinetSVG(theme,{prefix:"asset-"+theme,label:" ",artifacts:false})`, Sharp rasterization at `780x1688`, then a Canvas crop at the exact coordinates above. Each generated SVG SHA256 matches the theme's recorded `sourceSHA256`.

All six full cabinets (`780x1688`) and all six main previews (`732x1020`) have **zero differing visible RGBA bytes**, including alpha. The comparison is against the frozen source, not merely against another product asset.

| Theme | Intentional Reward | Main Preview Visible RGBA SHA256 |
| --- | --- | --- |
| pottery | R005 | c22ca90c446ed7b6cc840b5d2095ddaeeb15eb4cb138cc8e03807c89eac669e0 |
| ceramic | R003 | 5095abf85c82f06412be27a4860a16c55e443c36158cdf7048926e1f5169bbab |
| jade | R007 | dbacca4302799954b24e622efd551f28631028ca93e97041f7461bdee60a254e |
| bronze | R009 | 6f8d15f90b4e5fcb308c6eb2626e4adea2bc8aa940652dfab5bf83fc0c75fbc2 |
| shapes | R001 | 6f634864829280c5cbb98293213a989f8d69cf9f5d1e03578fa6598027b6cd74 |
| legacy | R010 | 13d75ceeabe8b1155627854416aaa15251193e0c11cda1ebcf03ddd9a9531198 |

Each reward's logical `.png` alias resolves to the matching preview, shares its cached Promise, and matches the same frozen crop. Old reward covers were deliberately not used as authoritative references. Crop tests also prove that the loader crops a reconstructed base without decoding the tiny physical preview placeholder.

## Texture And Home Coverage

- All **40 native texture variants / 120 surface maps** were enumerated from the frozen catalog, not from the product alone. Product keys and inner/lid/outer coverage must match exactly.
- Sources: `source-v5/asset-demo/assets/textures/${key}_${key}_${face}.png`. Actual loads use logical `packages/art/${key}_${face}.jpg` aliases, with a check against each manifest texture entry's canonical target.
- Every source pixel is asserted opaque; original dimensions, raw source RGBA bytes, and symmetric Canvas pixels are exact. No resizing or color tolerance is used.
- Aggregate SHA256 of sorted `key_face:RGBA_SHA256` lines: `4ca76058d2151610c016c6cc733c8f21d16a252468ce80234cb923d659abecc8`.
- End-of-texture-sweep cache: `{"cached":32,"decodedRaw":11,"settled":32,"maxEntries":32}`.
- Sheen atlases use frozen pre-compression `adaptation-before-v5/packages/home/sheen-{0,1,2}.png`. All three match actual-loader Canvas pixels exactly at `1827x1974`, `1827x1974`, and `1827x940`.
- Sheen visible SHA256s: `d90828798f0ac42ee244411f4c52b0cd7266d4997f417ed8759fed4c5b5a7a6d`, `dd221fe6216d1c171c443e9b4acbf63147b911fb2a568d8af1ed8f412f6bf49a`, `8b0f03afaf2423b60577cda670838243e9ae462f1b5a6e2d6c14bd9e31986f26`.
- Home hand alias uses frozen **`source-v5/repair-module/assets/home-hands-clean.png`**, not the unclean source or older home atlas. Dimensions are exactly `946x2046`; decoded file RGBA is exact, SHA256 `0fc7331d63df07d3965d4d69e914de7f30f2c0875a2b98017f4b4ef4e3097376`.

## Premultiplication And Decoder Qualification

The comparison helper draws both expected Images and loader-returned Images/Canvases onto fresh same-sized Canvas surfaces before `getImageData`. PackedRGBA fixtures explicitly cover alpha 0, 1, 7, 33, 64, 128, 192, 200, 254, and 255 plus an incomplete alpha tail. Their expected RGBA also passes through Canvas `putImageData` and the same draw/read path. This avoids treating hidden transparent RGB or low-alpha straight-RGB rounding as compression loss.

**Direct PNG and WebP decoding in @napi-rs/canvas 1.2.1 is not byte-identical at every translucent edge**, even when Sharp confirms identical file RGBA. This is not silently waived:

| Asset | Direct Canvas Differing RGB Channels | Max Straight RGB Difference | Max Associated RGB Difference |
| --- | ---: | ---: | ---: |
| pottery doors | 280 | 64 | 1 |
| ceramic doors | 285 | 64 | 1 |
| jade doors | 297 | 64 | 1 |
| bronze doors | 287 | 64 | 1 |
| shapes doors | 260 | 64 | 1 |
| legacy doors | 261 | 64 | 1 |
| clean hand | 1065 | 23 | 1 |

All six door images are `340x680`. Their Sharp-decoded RGBA equals frozen SVG raster RGBA exactly. For doors and clean hand, direct Canvas **alpha and opaque RGB are exact**, while associated RGB differs by at most 1 on the 0-255 scale. Associated RGB is measured as `round(straightRGB * alpha / 255)`. Re-encoding the actual file as PNG in memory makes Canvas pixels match the source exactly, isolating the codec-specific premultiplication path. Actual loader output is separately checked against direct decoding of its aliased file.

Therefore: file compression is lossless for these assets, but strict direct PNG-versus-WebP Canvas RGBA identity is **not** established for translucent doors/clean hand. No such tolerance is applied to cabinets, previews, sheen atlases, or opaque textures. Native WeChat decoder behavior remains outside this headless verification.

## Recipe And Cache Invariants

All **2002 aliases / 147 recipes** were checked for one-hop canonical alias targets, physical or recipe-backed target existence, raw dependency existence, recursive base cycles, incompatible crop/RGBA branches, and full-carrier `packedBase` dependencies. Alias chains are unsupported by the loader (`image-loader.mjs:6`); the current metadata satisfies that constraint.

RGB modulo reconstruction, packedRGBA, packedBase, nested reconstructed crops, alias Promise coalescing, canonical LRU recency, eviction/reload, invalid cache limits, and retry after raw/delta failure are exercised. RGB, packedRGBA, packedBase dimension mismatches and out-of-bounds crops reject with specific messages rather than silently producing bad images.

Both production packedBase recipes were independently reconstructed with Sharp carrier bytes and explicit RGB/alpha indexing, then compared against the actual loader:
- `packages/ui/image-65-2.rgba.webp`: `360x264`, visible SHA256 `d5bbccb4519bccb94f155cc6fa331ff3cc56184213235390e534470c477fcd06`.
- `packages/ui/image-125-11.rgba.webp`: `512x512`, visible SHA256 `e2edf40b0aedc78a1612b141c0bbf1b293b885eaf2e886cb9f095de692ddd31d`.

Both delta and base carriers are asserted opaque with correct packed dimensions. These checks validate production branch reconstruction, not the fidelity of all uncaptured large UI assets to their DOM source.

### Residual Risks

1. **Raw cache is not globally bounded.** At `image-loader.mjs:33,52`, packedBase is read raw, but only the result key is deleted. `trim()` at lines 8-10 evicts settled output keys, not independent raw-only carrier keys. Eight distinct synthetic packedBase recipes with `maxEntries:1` produce `{"cached":1,"decodedRaw":8,"settled":1,"maxEntries":1}`. Current metadata contains only two packedBase recipes; this is a latent growth risk, not a demonstrated pixel failure in shipped coverage. Similarly, an RGBA delta key distinct from its result key can remain raw. The characterization test deliberately records this limitation.
2. **Metadata is a trusted contract.** The loader does not itself reject alias chains, recursive recipe cycles, a delta-based packedBase, nonopaque carriers, or nonpositive/fractional/nonfinite crop values comprehensively. Current packaged dependencies/aliases and tested crops are valid; stronger validation would matter if recipes became externally supplied. `maxEntries` bounds entry count, not decoded bytes, and intentionally does not limit outstanding loads.

No production fix was made. The corrected preview crop was applied by the parent, not by this verifier.

## Input Fingerprints

- Production `src/image-loader.mjs`: `aae2cbfc5f7a52bd756d29dfffee9a65b1a422715d35926d944ed1d070b5a4a4`.
- Corrected production `packages/art/manifest.json`: `c84b1f30aaf79ce0dcc39af88585efc50b77e8fffa4272223ada994ef4828954`.
- Production `packages/art/cabinet-skins.json`: `6da1bb9d933f1ab845a576c75dcef13f1c2b69825a5122a35c3a0e1bc5e47acd`.
- Frozen `source-v5/collection-demo/src/cabinet-skins.mjs`: `f5d98046751b49a722caf603fafbf40f10fb01bd660d1baf6167de253192ac3e`.

Scope excludes GUI/browser/native-runtime rendering, builds, full large-UI pixel sweeps, old reward cover fidelity, and packaging size checks.
