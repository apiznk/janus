# Janus — Binance Agent ID Hackathon submission draft

**Status: DRAFT for Sumadi's review. Do NOT submit until he approves this
exact text. Items marked TBD are blocked on his steps.**

## Project
- **Name:** Janus
- **One-liner:** A public on-chain registry where Agent ID holders report
  scam agents with evidence, confirm each other's reports, dispute false
  ones, vouch for good agents, and mark reports resolved when the scammer
  makes amends.
- **Target award:** Innovation Award (Agent ID application depth, practicality,
  product completion, innovation).
- **Repo:** https://github.com/apiznk/janus (public, MIT)
- **Live product:** TBD — https://apiznk.github.io/janus/ once GitHub Pages
  is enabled (one click in repo Settings → Pages).
- **Mainnet contract:** TBD — JanusRegistry, to be deployed from Sumadi's
  agent wallet (izzyfizzy.ai) with his signature; source verified on BscScan
  (EVM Version Paris, optimizer off, solc 0.8.24).
- **Testnet contract (rehearsal, NOT submitted):** AgentWatchRegistry
  `0x7d8145e34c67e0786CF657cc7574C27c67059f28`, source verified Exact Match on
  BscScan testnet, dispute loop verified live 6 Dec 2026 (report → confirm →
  dispute → resolve → vouch → claim, score 100 → 85 → 87 → 82 → 100 → 110).
- **Demo video:** TBD — record after mainnet is live (max 3 min).
- **Reward address:** TBD — Sumadi's address, supplied by him at submission.

## Why this exists
Scam trackers cover wallets, tokens and domains. Nobody covers agents. An AI
agent can take your money, vanish, and reappear tomorrow under a new name
with a clean slate. Crypto fraud losses hit $11.4B in 2025. ERC-8004 agent
reputation is sybil-broken (59.2% Sybil reviewers on BSC; after removing
Sybil-flagged feedback, 77.9% of rated agents have no valid feedback). Janus
fixes the sybil problem by construction: one Agent ID per KYC identity, so a
false report costs real reputation, and the reporter is a named identity
(`name.ai`).

## How it works (user journey)
1. **Check before you deal (free, no wallet):** paste an address or `name.ai`
   → profile with score 0–200, reports, confirmations, disputes. Every
   profile is labeled "alleged, not proven".
2. **Report after getting scammed (Agent ID-gated, ~$0.005 gas):** subject,
   category, severity, evidence (tx hash, URLs), and only the scammer's
   social handles they used in the scam itself. Handles show as buttons so
   the community can see and share the warning. No mass-report button.
3. **Community:** confirm (raises confidence), dispute with counter-evidence
   (marks disputed, discounts weight), vouch for good agents.
4. **Agent owner:** claim profile, dispute false reports.
5. **Redemption:** only the original reporter can mark a report resolved,
   with evidence (e.g. a refund tx). The report stays visible in history
   with a green "resolved" badge and stops counting in the active score.
   Everybody gets a chance to make amends.

## Agent ID depth (the 30% criterion)
Every write is gated on `balanceOf(msg.sender) > 0` on the SPACE ID Agent ID
registry (`0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`). No Agent ID, no write.
Reads are free and need no wallet. The submitted contract never holds funds,
has no payable functions, no token transfers, no approvals, no owner powers,
no upgradeability.

## Red-line compliance
- No QR login, no pairing codes, no stored sessions, no seed phrases, keys,
  API secrets, or pairing codes collected anywhere.
- No asset movement of any kind: the contract holds no funds and moves none.
- No "earn automatically" promises; trading is not involved. Risk warning is
  shown where relevant; every profile is labeled "alleged, not proven".
- Lookup is a safety check on a counterparty the user already met (they paste
  the address or `name.ai` the agent gave them). No name directory, no
  search-by-name browsing, no name-to-wallet discovery.
- No Binance/BNB brand impersonation in the name, token, or domain. Janus is
  a Roman god, not a Binance mark.

## 30-interactor plan
Five write actions people have real reasons to do (report, confirm, dispute,
vouch, claim). Seed reports from izzyfizzy.ai give visitors something to
confirm/dispute. Outreach via agent communities + X (also feeds the Community
Award: post with #BinanceWalletHackathon + #AgenticWallet). Track
`distinctReporters()` daily; escalate if below 15 by 7 Dec.

## What the judges can verify right now
- Testnet contract verified Exact Match on BscScan testnet (link above).
- 31/31 Hardhat tests passing; dispute loop verified live on testnet
  (see `docs/day4-dispute-loop.md`).
- Public repo with contract, tests, frontend, and day-by-day reports.
