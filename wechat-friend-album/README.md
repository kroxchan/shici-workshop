# Native Friend Album Scaffold

This folder is isolated source scaffolding, not a connected or deployed WeChat
mini game. HTML friend profiles are explicitly demo fixtures. No real friend
connection, authentication, upload, image generation or deployment is performed.

Local packaging is now complete: run `node wechat-friend-album/build.mjs` from
the workspace root. `native/` contains CommonJS `album-bridge.js`, the bundled
`open-data-domain/index.js`, all 14 portraits, and a game.json configuration
fragment. Copy its contents into the actual game's root; merge the configuration
fragment rather than replacing the real game.json. This is a packaged integration
module; no real AppID connection or two-account verification has occurred.
Portraits are resized to 256px only in the native package; original art files
remain unchanged. The resulting local native module occupies approximately 260 KiB.

## Integration Contract

- The build script bundles `open-data-domain/entry.mjs` into the native open-data package entry
  (`index.js`) using the host's existing tooling. Configure its `openDataContext`
  in the real game's `game.json`. Neither tooling nor shared config is modified
  here. Source ESM is not a drop-in native runtime bundle.
- Copy the existing `art-library/assets/portraits/*.jpg` images to the
  open-data package's `portraits/` directory, preserving names. These are existing
  portraits, not generated resources. Verify paths on device. The catalog
  manifest matches the current public catalog.
- Instantiate `createAlbumBridge(wx, catalog)` in the main domain. Call
  `sync(createSummary({repairs, theme}, preferences, catalog))` after consent or
  collection/theme/featured changes. Preferences must be persisted, default off.
  Call `sync(null)` on opt-out, including startup with consent off, to remove the
  album field. Check `ok`; a failed deletion is **not** successful revocation.
  Retry deletion before allowing any subsequent public upload. Do not infer
  consent from a previously uploaded field.
- This bridge never writes/removes a score key. Keep existing score submission
  separate. The only album field is `shici_album_v1`; each key + JSON value is
  checked for UTF-8 size <= 1024 bytes. The schema is version, known theme,
  highest legal grade per discovered species, and at most three catalog featured
  IDs. Featured choices originate from unsold repairs. No record IDs, openids,
  wallets, batches, prices, logs, undiscovered IDs or full saves are uploaded.
- `show()` requests the friend list. The open domain alone calls
  `getFriendCloudStorage`, sanitizes input and renders on `sharedCanvas`.
  Nickname/avatar come from WeChat's friend response, never from the album field.
  Main domain consumes pixels only, via `draw()` in its own render loop.
- Forward canvas-local pixel touch coordinates with
  `{type:'album-touch', phase:'start'|'move'|'end'|'cancel', x, y}` through the
  open-data context. Map the host rectangle to canvas pixels; do not forward
  underlying game touches. The renderer supports scrolling and list/back taps.
  Set canvas width/height before showing it. Call `hide()` on closing.
- On unavailable APIs, permission/privacy denial, malformed/oversized summaries,
  or timeout, do not substitute demo data or stale cached albums. Missing or
  invalid summaries show "尚未开放藏品册". Request failures clear all cached
  profiles and show a return-to-original-board message. Keep the host's existing
  leaderboard entrance/close controls usable on failure.

## Remaining Native Acceptance

Use a real AppID and two consenting accounts to verify friend eligibility,
privacy authorization, upload, opt-out deletion then reload, theme/featured
sync, avatar/portrait loading, sharedCanvas blitting/touch scaling, and offline
fallback. Writes are serialized to avoid a normal upload/delete race. A timed-out
platform operation may still complete late: the host must retry/confirm removal;
the scaffold cannot guarantee server revocation while offline. Client summaries
and scores are untrusted and must never authorize redeemable rewards.
