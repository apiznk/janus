# Day 2 Report — AgentWatch (4 Dec 2026)

## 1. Compile: PASS

- Toolchain: Hardhat 2.26 + `@nomicfoundation/hardhat-toolbox` 5 (ethers v6,
  chai + hardhat-chai-matchers), Node v24.22.1, npm 10.9.4. 631 packages
  installed in `agentwatch/node_modules/` (`npm install` exit 0).
- `npx hardhat compile`: **2 Solidity files compiled successfully** (solc 0.8.24,
  EVM target Paris). **Zero compile errors** — the Day 1 draft compiled as
  written; no changes were needed to make it compile.
- New files: `hardhat.config.js` (solidity 0.8.24; `bsctestnet` = chain 97,
  `https://data-seed-prebsc-1-s1.binance.org:8545`), `contracts/test/MockAgentID.sol`
  (test-only stand-in for the Agent ID registry), `test/AgentWatchRegistry.test.js`,
  `scripts/generate-key.js`, `scripts/deploy-testnet.js`, `.gitignore`
  (node_modules, artifacts, cache, .env, deployments).

## 2. Contract changes v0.1 → v0.2 (all deliberate, all reported)

The contract is now `AgentWatchRegistry` v0.2. Nothing was changed silently.

1. **Constructor takes the Agent ID registry address as a parameter.**
   v0.1 hardcoded the mainnet registry as a constant, which made the contract
   untestable (no code at that address on a local network) and undeployable on
   BSC testnet (the mainnet registry does not exist there). The mainnet address
   is kept as the documented constant `AGENT_ID_REGISTRY`; mainnet deploy
   passes it. Testnet/local deploy passes a `MockAgentID`.
2. **Vouch is once per holder per subject** (new `hasVouched` mapping +
   `AlreadyVouched` error). v0.1 let one holder vouch the same subject
   unlimited times, pumping its score +10 per vouch to the 200 cap alone.
   Confirm/dispute were already once-per-address; vouch now matches.
3. **`report()` and `vouch()` reject the zero address as subject**
   (new `InvalidSubject` error).
4. **Added `reportCount()` view** (listed in build plan §4, was missing).
5. **BUG FIX — `confirm`/`dispute`/`resolve` revert `InvalidReport` on a
   never-filed id** (new `InvalidReport` error). Found while writing tests: a
   zero struct reads as status Active, so `confirm(999)` and `dispute(999)`
   succeeded on phantom reports, minting confirmations/disputes out of thin
   air. Report ids start at 1, so `r.id == 0` means never filed.

No test was weakened to make it pass. The contract was fixed instead (items
2 and 5 above).

## 3. Tests: 31 PASSING, 0 failing

`npx hardhat test` — 31 passing (2s). Coverage of the full surface:

- Deployment: constructor points at the given registry; zero-address
  constructor reverts.
- Gating: non-holder reverts `NoAgentId` on **every** write (report, confirm,
  dispute, resolve, vouch, claimProfile); a holder who loses their Agent ID is
  gated out again.
- `report()`: happy path (fields, handles, `ReportFiled` event, `getReports`,
  `reportCount`, `distinctReporters`); invalid category (6) / severity (0, 4);
  zero-address subject; duplicate active report; different reporters on the
  same subject.
- `confirm()`: increments + event; second confirm reverts; never-filed id
  reverts `InvalidReport`; resolved report reverts `NotActive`.
- `dispute()`: marks Disputed + increments + event; second dispute reverts;
  never-filed id reverts; resolved report reverts.
- `resolve()`: non-reporter reverts `NotReporter`; happy path sets status
  Resolved + stores resolve evidence + clears the active slot (reporter may
  file again); second resolve reverts; never-filed id reverts.
- `vouch()`: increments + event; second vouch from same holder reverts
  `AlreadyVouched`; different holder may vouch; zero subject reverts.
- `claimProfile()`: records claim + event.
- `getScore()`: fresh subject 100; formula walk-through 85 → 87 (confirm) →
  97 (vouch) → 92 (dispute) → 110 after resolve (resolved report excluded
  entirely, vouch remains); clamps at 0 (7 active reports) and at 200
  (11 vouches).
- `distinctReporters()`: counts each reporting address once, and only
  reporters (confirms/vouches/claims do not count).

## 4. Deploy script: validated locally

`npx hardhat run scripts/deploy-testnet.js` (local Hardhat network) runs
end-to-end: deploys `MockAgentID`, gives the deployer a mock Agent ID,
deploys `AgentWatchRegistry`, reads back `agentId()` and a fresh score of 100.

Gas used (local run, same bytecode as testnet):
- `MockAgentID` deploy: **180,617 gas**
- `give()` (mock Agent ID): **44,113 gas**
- `AgentWatchRegistry` deploy: **3,091,247 gas**
- Total ≈ 3.32M gas ≈ 0.0033 tBNB at 1 gwei. A standard 0.1 tBNB faucet
  claim covers it ~30x over.

## 5. BSC testnet deploy: BLOCKED — faucet needs a captcha

- Fresh throwaway keypair generated on the VM (`scripts/generate-key.js`):
  **0xf7074822a6A63bCA70Dca1DA3064E85ec50BeEF0**. Private key in `.env`
  (gitignored, never shared). Testnet only, never funded with real funds.
- Balance verified on-chain via public BSC testnet RPC: **0 tBNB**.
- The official BSC testnet faucet (`https://www.bnbchain.org/en/testnet-faucet`,
  reached from `https://testnet.bnbchain.org/faucet-smart`) **requires hCaptcha**.
  Per the task rules, the faucet step was STOPPED here — no captcha solved, no
  workaround attempted.
- Deploy attempt against live testnet confirms the block exactly:
  `ProviderError: insufficient funds for gas * price + value: balance 0,
  tx cost 18321800000000`. Nothing was broadcast; no funds spent.
- **To unblock:** fund `0xf7074822a6A63bCA70Dca1DA3064E85ec50BeEF0` with tBNB
  (faucet claim from a browser, ~0.1 tBNB is plenty), then run:
  `npx hardhat run scripts/deploy-testnet.js --network bsctestnet`
  from `~/workspace/binance-agent-id/agentwatch/`. The script writes the
  addresses + tx hashes to `deployments/bsctestnet.json`.

## 6. BscScan testnet verification: BLOCKED (no deployment to verify)

Nothing is deployed on testnet, so there is nothing to verify. Planned route
once deployed: Sourcify (keyless public API, supports BSC testnet chain 97)
via `npx hardhat verify --network bsctestnet --verifier sourcify <address>
<constructor-arg: mock Agent ID address>`. Fallback is BscScan verification,
which needs a BscScan API key (account + browser login — not available to
this agent).

## 7. Day 2 verdict vs the plan

- "Contract complete" — DONE (v0.2, 31/31 tests).
- "Local tests, all five write actions tested" — DONE (report, confirm,
  dispute, resolve, vouch + claimProfile).
- "Deploy BSC testnet, verify" — **BLOCKED on faucet captcha** (see §5–6).
  This is a deviation from the Day 2 done-criteria, flagged here, not hidden.
  Everything needed to deploy the moment the address is funded is ready and
  validated locally. No mainnet action was taken at any point.

## Verification — completed after this report (3 Dec 2026, 14:41–14:46 WIB)
- Attempt 1 (device browser, BscScan testnet web form): REJECTED — "Error! Unable to find matching Contract Bytecode and ABI" (err_code_2). Submitted: single file, solc v0.8.24+commit.e11b9ed9, MIT, Optimization No, constructor args prefilled by BscScan and confirmed matching.
- Root cause: EVM version mismatch. Hardhat compiled with EVM Paris (build-info); the form defaulted to the compiler default, Cancun for solc 0.8.24. Proven locally with the exact cached solc 0.8.24 binary: Paris reproduces the deployed creation bytecode byte-for-byte (sha256 0ee810f0…, 14,383 bytes); Cancun gives different bytecode (14,012 bytes).
- Attempt 2 (same task, only change: EVM Version = Paris): SUCCEEDED. BscScan: "Successfully generated matching Bytecode and ABI". Contract page shows Source Code Verified, Exact Match badge, paris EvmVersion, decoded constructor arg _agentIdRegistry = 0x2d55409754a325724a5f3c118F2A11D1C237308D.
- Contract: https://testnet.bscscan.com/address/0x7d8145e34c67e0786CF657cc7574C27c67059f28#code
- Day 2 is now FULLY COMPLETE: compile, 31/31 tests, testnet deploy, verification.
