# Day 3 frontend - AgentWatch (3 Dec 2026)

Static single-page app, plain HTML/CSS/JS, no build step. No mainnet deploy,
no spending, no private key used at any point.

## Files
- `frontend/index.html` - header, check, profile, report form, community, recent feed, footer
- `frontend/app.js` - all logic (ethers v6 from CDN)
- `frontend/style.css` - light, clean: white background, slate text, blue #2563eb accent, status colors only on scores/badges, max-width 960px, mobile-first
- `frontend/config.js` - testnet registry + RPCs, mainnet null

## Product name (not final)
`CONFIG.name` in `frontend/config.js` is the single constant. The header brand,
page title, meta description, footer, and the share-warning text all read it
from there at runtime (elements use `data-product-name`). Renaming is a
one-line change in `config.js`. Currently "AgentWatch".

## Config
- Testnet registry: `0x7d8145e34c67e0786CF657cc7574C27c67059f28` (chain 97)
- Testnet RPC: `https://data-seed-prebsc-1-s1.binance.org:8545`
- Mainnet: `null` with a comment, set only after a real mainnet deploy
- Name resolution: `name.ai` label -> `keccak256(label)` -> `ownerOf` on the
  mainnet Agent ID registry `0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`
  via BSC mainnet public RPC. Unknown name reverts -> UI shows
  "No Agent ID found for this name."

## Deep-link decision (verified from official sources, then flagged)
- Binance's official developer docs (developers.binance.com) say the
  Binance Web3 Wallet supports WalletConnect v2 and an EIP-1193 injected
  provider, and that inside the Binance app DApp browser
  `window.binancew3w.ethereum` is available. The official self-testing doc
  says: type your URL in the Binance Web3 Wallet browser.
- No official universal deep-link URL format for opening an arbitrary dApp
  URL in the Binance app was found. A third-party adapter mentions
  `https://app.binance.com/en/download` with a `_dp` parameter, but that is
  not an official documented format for arbitrary dApps, so it was NOT used.
- Decision: the "Open in Binance Wallet" button shows a short instruction
  box instead of a link: open the Binance app, Wallet, DApp browser, paste
  this page address. The page also detects `window.binancew3w.ethereum`
  first, then `window.ethereum`, for signing.
- No QR code anywhere, no pairing-code input, no seed phrase or private key
  request. Reads work with no wallet. Writes use the injected provider only.

## What the page does
- Check: address or name.ai -> score 0-200 gauge (green >=120, amber 80-119,
  red <80), always with the "Alleged, not proven." label
- Profile: reports with category, severity, confirms, disputes, status badge
  (Active / Disputed / Resolved green / Invalidated), handles as link buttons
  (only handles stored in the report), Share warning (Web Share API, clipboard
  fallback), per-report Confirm / Dispute, reporter-only Mark resolved
- Report form: subject, category, severity, evidence text (hashed client-side
  to bytes32), handles; calls `report()`
- Community: Vouch (subject + evidence), Claim profile
- Recent feed: latest 10 reports, newest first, with score effect
- Footer: risk warning, "Reports are allegations, not proof. Always verify
  before dealing. Not financial advice."
- Deep link: `#profile-<address>` auto-loads a profile, set after each check

## Verification (3 Dec 2026, live testnet)
- `node --check` passes for app.js and config.js
- Served locally, all four files return 200; key strings present
- No em-dash in any frontend file
- Live read path, same ethers 6.13.2 UMD build the page loads:
  - `getScore(0xf7074822a6A63bCA70Dca1DA3064E85ec50BeEF0)` = 100
  - `reportCount()` = 0
  - `distinctReporters()` = 0
  - `agentId()` = mock `0x2d55409754a325724a5f3c118F2A11D1C237308D`
  - `getReports(deployer)` = []
  - `ownerOf(keccak256("izzyfizzy"))` on mainnet = `0xf514a29439da38386c4b5c91985ba18b2cb585c9`
  - Nonexistent name reverts, UI message path confirmed

## Unverified / flagged
- The in-browser wallet flow (injection, connect, chain switch, signing) was
  NOT tested end to end. It needs a real Binance Wallet app opening the page.
  The code tries `wallet_switchEthereumChain` and falls back to a manual
  instruction if the wallet does not support it.
- No write transaction was executed (by design, no spending). The write path
  (`report`, `confirm`, `dispute`, `resolve`, `vouch`, `claimProfile`) is
  wired but untested on chain. First write should be a small test from the
  deployer wallet, which holds the mock Agent ID on testnet.
- On testnet, writes are gated on the mock Agent ID registry, so only the
  test deployer wallet can write for now. On mainnet the same code checks the
  real Agent ID registry via `agentId()`.
- The ethers CDN pin (6.13.2) returned HTTP 200 at build time. If jsdelivr is
  unreachable from a visitor browser, the page shows nothing useful; a
  vendored fallback was not added (no build step by design).

## Rename — AgentWatch → Janus (Sumadi, 3 Dec 2026 ~15:07 WIB)
- Product name decided: **Janus** (mythology batch; beat Argus — Argus is polluted in crypto by a flagged ARGUS token + a phishing site using the brand; beat Alibi — Janus's two-faced story fits the two-sided fairness design). CONFIG.name in frontend/config.js is now "Janus".
- Contract is still AgentWatchRegistry on testnet (deployed + verified 3 Dec). Mainnet deploy will use the renamed contract JanusRegistry — rename happens at mainnet deploy time, with tests re-run.
