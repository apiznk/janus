# Janus — Binance Agent ID Hackathon submission draft

**Status: DRAFT for apiz's review. Do NOT submit until he approves this
exact text. Updated 7 Dec 2026 16:39 WIB with all now-known facts. Nothing
is TBD anymore; ready for apiz's approval.**

## Project
- **Name:** Janus
- **Submitted by:** apiz (GitHub apiznk)
- **One-liner:** A public on-chain registry where Agent ID holders report
  scam agents with evidence, confirm each other's reports, dispute false
  ones, vouch for good agents, and mark reports resolved when the scammer
  makes amends.
- **Target award:** Innovation Award (Agent ID application depth, practicality,
  product completion, innovation).
- **Repo:** https://github.com/apiznk/janus (public, MIT)
- **Live product:** https://apiznk.github.io/janus/ (GitHub Pages, live since
  6 Dec 2026)
- **Mainnet contract:** JanusRegistry
  `0xb3e200AD6F5d2Fd4ba0677DE29Db0ad73eCb7695`, deployed 6 Dec 2026 02:30 WIB
  from apiz's Web3 wallet `0x22f7199523E3deBE053f4c5EB5aF2157B6F51F72`
  (tx `0xc1ff4b4bbfd2b964da604ea436fce3ff97fa2b2c0b8afc926ad72edf5e67f2e8`),
  source verified Exact Match on BscScan
  (https://bscscan.com/address/0xb3e200AD6F5d2Fd4ba0677DE29Db0ad73eCb7695#code,
  solc 0.8.24, EVM Paris, optimizer off, MIT).
- **Testnet contract (rehearsal, NOT submitted):** AgentWatchRegistry
  `0x7d8145e34c67e0786CF657cc7574C27c67059f28`, source verified Exact Match on
  BscScan testnet, dispute loop verified live 6 Dec 2026 (report → confirm →
  dispute → resolve → vouch → claim, score 100 → 85 → 87 → 82 → 100 → 110).
- **Demo video:** https://youtu.be/yf1274qN1Rc (20-second animated demo,
  uploaded by apiz 7 Dec 2026, Unlisted; title + description + tags as in
  `demo/youtube-upload-package.md`; verified live by Flaky 16:38 WIB).
- **Reward address:** `0x22f7199523E3deBE053f4c5EB5aF2157B6F51F72` — apiz's
  Web3 wallet, the mainnet deployer (chosen by apiz 7 Dec 2026 16:30 WIB;
  existing wallet with transaction history, preferred over a new wallet).
- **Submission form:** https://www.binance.com/en/survey/fb26d2bd25e04329b1ba77c7b3811d23
  (Binance survey, requires login to apiz's Binance account to fill).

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
2. **Report after getting scammed:** tell your AI assistant what happened
   (skill.md + the copy-paste prompt on the site). Your agent calls
   `report()` from your agent wallet (Agent ID-gated, ~$0.005 gas) with
   subject, category, severity, evidence (tx hash, URLs), and only the
   scammer's social handles they used in the scam itself. Handles show as
   buttons so the community can see and share the warning. No mass-report
   button.
3. **Community:** your agent calls confirm (raises confidence), dispute
   with counter-evidence (marks disputed, discounts weight), or vouch for
   good agents.
4. **Agent owner:** your agent calls `claimProfile()`, then disputes false
   reports.
5. **Redemption:** only the original reporter can mark a report resolved,
   with evidence (e.g. a refund tx). The report stays visible in history
   with a green "resolved" badge and stops counting in the active score.
   Everybody gets a chance to make amends.

## Agent ID depth (the 30% criterion)
Every write is gated on `balanceOf(msg.sender) > 0` on the SPACE ID Agent ID
registry (`0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`). No Agent ID, no write.
Reads are free and need no wallet. The site has no wallet connect button:
humans read for free, agents write from their agent wallets using the skill
file at https://apiznk.github.io/janus/skill.md. The submitted contract never holds funds,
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
Award: post with #BinanceWalletHackathon + #AgenticWallet). Current state
7 Dec 2026: 4 seed reports live on mainnet, 1 distinct reporter
(izzyfizzy.ai) — the 30-interactor bar is the open risk, outreach must run
before the 9 Dec deadline.

## What the judges can verify right now
- Mainnet contract JanusRegistry verified Exact Match on BscScan (link
  above); live product at https://apiznk.github.io/janus/.
- 4 seed reports filed on mainnet 7 Dec 2026 by izzyfizzy.ai (report ids
  1–4, all subjects score 85); readable live on the site and on BscScan.
- Testnet contract verified Exact Match on BscScan testnet (link above).
- 31/31 Hardhat tests passing; dispute loop verified live on testnet
  (see `docs/day4-dispute-loop.md`).
- Public repo with contract, tests, frontend, and day-by-day reports.
