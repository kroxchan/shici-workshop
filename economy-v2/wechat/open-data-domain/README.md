# Native Real Friends Domain

Entry: `index.js`, bundled independently from `entry.mjs`. No runtime import from
the main domain, no friend identities returned to main, no mock fallback, and no
cloud writes inside this domain.

Main integration lives in `../src/native-friends.mjs`. The parent must instantiate
`createNativeFriends(wx)` once and consume its `show`, `hide`, `sendTouch`,
`readPermission`, `authorize`, `openSettings`, `status`, `syncScore`, `syncAlbum`,
`removeScore`, `removeAlbum`, and `reconcileRevocations` methods. Full integration
contract: `/tmp/shici-full-work/v5-friends-report.md`.

For a devtools startup-only actual read attempt, use
`await friends.probeReadOnly()`. It does not authorize, upload or delete, and will
not read friends unless getSetting confirms an existing grant. It dispatches an
offscreen 1px screenCanvas query with a bounded auto-hide. Its returned
`state:"dispatched"` is NOT an API callback acknowledgement.

Devtools OD callbacks write only `{phase,status,errorCode,rowCount}` to
`USER_DATA_PATH/shici-friends-od-<phase>.json` when the OD filesystem API is
available. Otherwise they emit `[shici-friends-od]` sanitized console lines.
Filesystem is not a documented OD API, so file availability is not promised.

The overlay requires SDK >= 3.6.6 and is initialized exclusively with
`wx.getOpenDataContext({sharedCanvasMode:'screenCanvas'})`. It overlays the
existing WebGL screen independently. Main must not read, draw, upload as a
texture, or request a context from the shared canvas.

Scores use `shici_auction_total_v1`; public albums retain the frozen strict
`shici_album_v1` schema unchanged. Missing or invalid scores are not zero.
Competition ranks are computed across the entire valid friend population
before selecting five rows; the personal rank footer stays fixed. Names and
avatars come only from the WeChat API. Albums are read-only six-slot cabinet
views with frozen v5 artwork and packaged public portraits, not remote 3D
inventory or transaction details.

Local-only verification from `/Users/bytedance/game`:

```sh
/Users/bytedance/.local/node-v22/bin/node wechat-full-demo/open-data-domain/build.mjs
/Users/bytedance/.local/node-v22/bin/node --test wechat-full-demo/open-data-domain/friends.test.mjs
/Users/bytedance/.local/node-v22/bin/node wechat-full-demo/open-data-domain/verify.mjs
```

Build inputs are frozen under `/tmp/shici-full-work/source-v5`.
`SHICI_FROZEN_SOURCE` can explicitly select a relocated frozen snapshot.
Build uses existing `esbuild` and the existing temporary Sharp dependency at
`/tmp/shici-full-work/deps/node_modules/sharp`. It makes no WeChat calls.
Six transparent cabinets are lossless PNG. The opaque original-room photo uses
JPEG98 to keep WeChat's compiled main package within 4 MiB; copied portrait JPEG
bytes remain unchanged.

Ship `index.js`, `cabinets/`, and `portraits/`. Source `.mjs`, tests,
`cabinet-source/`, and build/verification tooling should be excluded from the
native playable package by the parent packager. Audit the combined main-package
budget after integration. PNG decode, screen positioning, touch routing,
permission approval, and two-account friendship must still be tested on devices.
