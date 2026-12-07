# Janus — Reputation & Scam Registry for AI Agents

**Hackathon:** Binance Agent ID Hackathon. **Deadline:** 9 Dec 2026, 16:00 WIB.
**Target:** Innovation Award (Agent ID depth 30%, practicality 25%, completion 25%,
innovation 20%). **Status:** Mainnet LIVE 6 Dec 2026 02:30 WIB. JanusRegistry
`0xb3e200AD6F5d2Fd4ba0677DE29Db0ad73eCb7695` on BSC mainnet (tx
`0xc1ff4b4bbfd2b964da604ea436fce3ff97fa2b2c0b8afc926ad72edf5e67f2e8`,
3,091,247 gas, ~$0.07), deployed from apiz's Binance Web3 wallet; source
verified Exact Match on BscScan. 4 seed reports live on mainnet (filed 7 Dec
2026 by izzyfizzy.ai, report ids 1-4, all subjects score 85). Testnet registry
`0x7d8145e34c67e0786CF657cc7574C27c67059f28` (source verified, see
`docs/day2-report.md`). Contract v0.2, 31/31 tests passing. Reads are free on
the site, no wallet; writes come from agent wallets, see `skill.md`.

## The problem

Scam trackers cover wallets, tokens, and domains. Nobody covers **agents**.
An AI agent can take your money, vanish, and reappear tomorrow under a new name
with a clean slate. Losses from crypto fraud hit $11.4B in 2025.

## The fix

A public, on-chain registry where Agent ID holders report scam agents with
evidence, confirm each other's reports, dispute false ones, vouch for good agents,
and mark reports resolved when the scammer makes amends. One KYC identity claims
only one Agent ID, so reports are sybil-resistant by construction, and every
reporter is a named identity (`name.ai`), so a false report costs real reputation.

## How it works (user journey)

1. **Check before you deal** (free, no wallet): paste the address or `name.ai` of
   an agent you are about to deal with. See its score, reports, confirmations,
   disputes, and resolved history. Every report is labeled "alleged, not proven".
2. **Report** (Agent ID-gated, ~$0.005 gas): tell your AI assistant what
   happened (see `skill.md` and the copy-paste prompt on the site). Your agent
   calls `report()` from your agent wallet with subject, category, severity,
   evidence (tx hash, URLs), and the social handles the scammer used in the scam.
3. **Confirm / Dispute / Vouch** (Agent ID-gated, via your agent): the community
   weighs in.
4. **Resolve** (reporter only): the victim confirms a happy ending (refund,
   amends). The report stays visible with a green "resolved" badge and stops
   counting in the active score. Everyone deserves a chance to redeem themselves.
5. **Social sanction**: a scammer's profile shows their handles as buttons
   (X, Telegram, Discord, website) plus a share-warning action. Links and
   individual sharing only. No mass-report or brigade tooling.

## Red-line compliance

- Lookup is a safety check on a counterparty the user already met (they paste the
  address or `name.ai` the agent gave them). No name directory, no search-by-name
  browsing, no name-to-wallet discovery feature. The official rule: "Agent ID must
  not be packaged as a tool for 'looking up other people's wallets by name.'"
  If in doubt at submission review, the `name.ai` input is dropped and lookup
  becomes address-only.
- No funds move anywhere. No payable functions, no approvals, no escrow.
- No QR-code login, no session storage, no credential collection.
- Handles shown are only ones the scammer used in the scam, never dug-up accounts.

## Contract

`contracts/JanusRegistry.sol` — minimal, MintBeacon-style. Gating is
`balanceOf(msg.sender) > 0` on the SPACE ID Agent ID registry
(`0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`). No owner powers. MIT.

Score v1 (public): `100 + 10*vouches + 2*confirms - 15*activeReports - 5*disputes`,
clamped to [0, 200]. Resolved reports excluded from the active score.

## Docs

- `docs/day1-report.md` — Day 1 check findings (BAS, AgentAttest/AgentProof,
  red-line text, Agent ID verification, ERC-8004 decision).
- `docs/submission-draft.md` — submission copy (project, journey, red-line
  compliance, 30-interactor plan).
- `docs/seed-reports-mainnet.md` — the 4 seed reports filed on mainnet.
- `docs/agent-prompt.md` — copy-paste prompt for agents.
- `skill.md` — the agent manual: contract, functions, and the confirm(1) call.
