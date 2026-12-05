# Day 4 — Dispute loop verified live on BSC testnet (6 Dec 2026)

## What ran
`scripts/test-dispute-loop.js` against the deployed testnet registry
`0x7d8145e34c67e0786CF657cc7574C27c67059f28` (no contract change, no redeploy).
Three wallets: reporter A = throwaway deployer
`0xf7074822a6A63bCA70Dca1DA3064E85ec50BeEF0` (holds a mock Agent ID),
confirmer B `0xf56Ba6CADc9159397E50551A803003E5eAeD8C6F`, disputer C
`0x8C6F0dDF009d918d5607E194203a2439Ab09dDd6` (fresh wallets, funded 0.005
tBNB each from A, mock IDs minted via the open `give()` on MockAgentID).
TEST subject `0x0Cc06e23ea6f608865a88aC527C13980fDfd2d4f` (random address,
handles `@test-scammer`, all evidence hashes labeled JANUS-TEST).

## Transactions (all succeeded, receipts waited)
- report (category 1 fake service, severity 2):
  `0xef3d40a5d9e1b000c36c15dbe3c1895676ffe484d7ec23a46e385a924d5b5c12`
- confirm (B): `0xf8a1c6689613d5c9128b916101194ad7f8b55698c348d654c21b56a58c1ec661`
- dispute (C): `0xfda557eae28fa4649ab63f1bda30dbe0b53557da9c2ae7dae618b24a0025ce5f`
- resolve (A, refund evidence):
  `0xf95de7d74452c8890c5a5d0c33a048f57dfaa72a0ec7911c866dafddb984fcf8`
- vouch (B): `0x36ae7fe74a111475c22a95f4fb4f2596ce6869e3d577d3f37c93b57ffd0da72f`
- claimProfile (A): `0x71f17221821fc7773b297d39da2373ced00a4a3f5213e7497a11e8790c593061`

## Result
Score walk on the live contract: 100 -> 85 (report, -15) -> 87 (confirm,
+2) -> 82 (dispute, -5, status Disputed) -> 100 (resolve, resolved excluded)
-> 110 (vouch, +10). Final state re-read (`scripts/verify-dispute-loop.js`):
report 1 status Resolved, confirms 1, disputes 1, resolve evidence hash
stored, reportCount 1, distinctReporters 1, vouches 1, claimed profile set.
**11/11 final-state checks passed.**

## Finding: public RPC reads lag (NOT a contract bug)
The immediate reads right after each write passed only 10/17: `reportCount`
read 0 right after a confirmed report tx, `confirms` read 0 after a
confirmed confirm tx, and the score read 87 instead of 82 after the dispute
tx, while other reads in the same run were already fresh. The re-read ~1
minute later (same RPC) shows the correct final state on every field, and
the 31/31 local Hardhat tests already prove the logic. Conclusion: the
public testnet seed endpoint (`data-seed-prebsc-1-s1`) serves reads from
lagging nodes, so back-to-back read-after-write can look stale. The writes
themselves all landed.
- Lesson for the frontend: after a user submits a write, the UI should not
  treat the first fresh read as truth; re-read after a short delay (or use a
  more reliable RPC) before showing the updated score. Same applies to the
  demo video: wait for the read to settle before recording.
- This test report (id 1) stays on testnet only. It is labeled TEST and its
  subject is a random address, so it can never be mistaken for a real
  accusation. Mainnet seed reports will be filed separately by Sumadi from
  izzyfizzy.ai.

## Still open (needs Sumadi)
- GitHub Pages one click (repo Settings -> Pages -> main, / root).
- Mainnet deploy (JanusRegistry) from his agent wallet + gas approval.
- Write-path test from a real Binance Wallet on the live page.
- Seed reports on mainnet from izzyfizzy.ai (TEST-labeled or real sourced
  cases only), then demo video + submission (target 8 Dec evening,
  deadline 9 Dec 16:00 WIB).
