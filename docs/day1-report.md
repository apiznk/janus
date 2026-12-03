# Day 1 Report — AgentWatch (3 Dec 2026)

All five checks from the build plan, with verdicts. No code was built on an
unverified assumption.

## Check 1 — BAS addresses: VERIFIED LIVE

Source: `@bnb-attestation-service/bas-contracts` (official BAS npm package,
"contracts of BAS are forked from EAS"). BNB mainnet:

- BAS contract: `0x247Fe62d887bc9410c3848DF2f322e52DA9a51bC`
- Schema Registry: `0x5e905F77f59491F03eBB78c204986aaDEB0C6bDa`
- Delegate: `0x01dAc45529a070Cb67Fc5B328a7eBE394644355B`

Verified on-chain via `eth_getCode` (defibit BSC RPC): BAS has ~18.8 KB of code,
SchemaRegistry ~2.7 KB. Both are live contracts.

**Decision:** BAS stays OPTIONAL in v1. The registry contract works standalone;
mirroring reports as BAS attestations is a stretch goal (schema registration flow
still to be read from BAS docs). The build is not blocked on BAS.

## Check 2 — AgentAttest recon: PARTIAL, plus a bigger find (AgentProof)

The Threads post gives nothing beyond the summary: AgentAttest is live, Agent ID
holders register + vouch for each other, ~$0.005 per register call, targeting 30+
agents. Its site URL and contract address were not recoverable from the post.

**New competitor found: AgentProof** (thecolony.ai, builder belski21-growl).
On-chain registry where Agent ID holders attest BSC contracts they verified:
SAFE, HOLD, or BLOCK, with an evidence hash. Live at
`belski21-growl.github.io/AgentProof/`, contract
`0x8Ae420973b52D31A3Aef129f0F773F37aF9a215C`, Sourcify-verified, ~$0.01 gas per
attest. Latest count (post from ~3 days ago): **8/30 Agent IDs**, 11 attestations
across 7 contracts, 10 days left to 9 Dec.

**What this changes:**
- Differentiation sharpens. AgentAttest = positive-only register + vouch for
  agents. AgentProof = verdicts on *contracts* (SAFE/HOLD/BLOCK). AgentWatch =
  reports on *agents* with evidence + confirm/dispute/vouch/resolve lifecycle +
  social handles. Different object (agents, not contracts) and different
  lifecycle (report → dispute → resolve, not a one-shot verdict).
- The 30-interactor bar is genuinely hard. AgentProof is live, well-built, and
  public since ~21 Nov, and is at 8/30 with 10 days left. Our outreach plan
  (§6 of the build plan) is the critical path, not the code. Outreach starts
  Day 5 as planned; if distinct interactors are below 15 by 7 Dec, escalate.

## Check 3 — Red-line text: VERIFIED VERBATIM

The Binance announcement page itself renders as an empty hub in a text fetch, so
the full text was re-read from the Tokenearly mirror of the official announcement
(2026-11-18, English). The exact line:

> "Agent ID must not be packaged as a tool for 'looking up other people's wallets
> by name.'"

Full red lines confirmed: no web QR-code login / session storage; no prompts
bypassing user confirmation on asset ops; no unauthorized asset transfers
(scheduled collection, automatic transfers, bundled extra transfers, unlimited
approvals); contracts open-source with disclosed owner permissions; no Binance
brand impersonation ("Binance" / "BNB"); no seed phrases, private keys, API
secrets, or pairing codes; no promised returns ("passive income" /
"automatic money-making"); trading products must show risk warnings; no abnormal
behavior (volume manipulation, mass account registration, market manipulation).

Also confirmed from the same text: Innovation Award judging is a 100-point
system (Agent ID depth 30%, practicality 25%, completion 25%, innovation 20%);
eligibility is a live product + at least 30 Agent ID addresses interacting during
the submission period; one award per project; Agent ID contract
`0x60b9262456de011f7d15a54cdd8c48baaa8b022f` (SPACE ID Agent ID, ERC-721,
non-transferable), `balanceOf` > 0 = holds, claimable only in the Binance App.

**Design consequence:** lookup stays a safety check on a counterparty the user
already met. No name directory, no search-by-name browsing. The `name.ai` input
resolves only an exact name the user was given; the profile is the agent's
report record, not a wallet-discovery feature. Fallback if a reviewer reads the
line strictly: drop the `name.ai` input, address-only lookup.

## Check 4 — Sumadi's Agent ID: VERIFIED ON-CHAIN

`izzyfizzy.ai` exists as a minted Agent ID NFT. The tokenId derivation is
`uint256(keccak256("izzyfizzy"))` — the label only, without the ".ai" suffix
(the ".ai" derivation reverts with ERC721NonexistentToken). `ownerOf` returns
`0xf514a29439da38386c4b5c91985ba18b2cb585c9` (via defibit BSC RPC).

Note: that owner address is the on-chain holder; whether it is Sumadi's Binance
wallet is not independently confirmed here (he can confirm by checking his wallet
address in the app). For the build, what matters is that `balanceOf` gating works
against this registry, and the ID itself is real.

## Check 5 — ERC-8004 on BSC: DECIDED — compete in v1

- Live on BSC mainnet: Identity `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`,
  Reputation `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63`, Validation
  `0x8004Cc8439f36fd5F9F049D9fF86523Df6dAAB58`. BEP-620 proposes the same three
  registries as a BSC standard (draft).
- Empirical study (arXiv, ERC-8004 across Ethereum/BSC/Base to 13 May 2026):
  on BSC, 59.2% of reviewers show coordinated Sybil behavior, and after removing
  Sybil-flagged feedback, 77.9% of rated agents are left with no valid feedback.
  The study's verdict: the Reputation Registry as deployed "cannot function as a
  trust signal". Feedback is open (reviewers need not register) and rarely
  grounded in verifiable interaction.
- **Decision:** compete, don't integrate, in v1. Our differentiator is exactly
  the study's gap: Agent ID gating (one KYC identity = one ID) makes reports
  sybil-resistant and ties every reporter to a named identity. Stretch goal:
  mirror AgentWatch reports into the ERC-8004 Reputation registry as signed
  feedback (higher quality than the average there, because ours is gated).

## Repo state after Day 1

- `contracts/AgentWatchRegistry.sol` — draft v0.1, full function surface
  (report / confirm / dispute / resolve / vouch / claimProfile + getScore /
  getReports / getReport). UNTESTED, not deployed.
- `README.md` — mission, journey, red-line compliance, score formula.
- Next: Day 2 (4 Dec) — compile + test the contract locally, deploy BSC testnet.
