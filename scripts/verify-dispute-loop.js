// TESTNET ONLY. Read-only re-check of the dispute-loop report (id 1) filed
// by scripts/test-dispute-loop.js. Run after the writes, against a second
// RPC endpoint, to confirm the final state once public RPC nodes catch up.
//
// Run: npx hardhat run scripts/verify-dispute-loop.js --network bsctestnet
const { ethers } = require("hardhat");

const REGISTRY = "0x7d8145e34c67e0786CF657cc7574C27c67059f28";
const SUBJECT = "0x0Cc06e23ea6f608865a88aC527C13980fDfd2d4f";
const REPORTER = "0xf7074822a6A63bCA70Dca1DA3064E85ec50BeEF0";

async function main() {
  const registry = await ethers.getContractAt("AgentWatchRegistry", REGISTRY);
  const block = await ethers.provider.getBlockNumber();
  console.log("chain block:", block);

  const r = await registry.getReport(1);
  console.log("report 1:");
  console.log("  subject:", r.subject);
  console.log("  reporter:", r.reporter);
  console.log("  category:", r.category, "severity:", r.severity);
  console.log("  status (0 Active, 1 Disputed, 2 Resolved):", r.status);
  console.log("  confirms:", r.confirms, "disputes:", r.disputes);
  console.log("  evidenceHash:", r.evidenceHash);
  console.log("  resolveEvidenceHash:", r.resolveEvidenceHash);
  console.log("  handles.xHandle:", r.handles.xHandle);

  const checks = [];
  const check = (name, actual, expected) => {
    const ok = String(actual) === String(expected);
    checks.push(ok);
    console.log(`  ${ok ? "PASS" : "FAIL"} ${name}: got ${actual}, expected ${expected}`);
  };
  check("reportCount", await registry.reportCount(), 1);
  check("status Resolved (2)", r.status, 2);
  check("confirms", r.confirms, 1);
  check("disputes", r.disputes, 1);
  check("reporter", r.reporter, REPORTER);
  check("subject", r.subject, SUBJECT);
  check("resolve evidence stored (non-zero)", r.resolveEvidenceHash !== ethers.ZeroHash, true);
  check("score (resolved excluded, vouch +10)", await registry.getScore(SUBJECT), 110);
  check("distinctReporters", await registry.distinctReporters(), 1);
  check("vouches for subject", await registry.vouchesBySubject(SUBJECT), 1);
  check("claimed profile", await registry.claimedProfile(REPORTER), REPORTER);

  const passed = checks.filter(Boolean).length;
  console.log(`\n${passed}/${checks.length} final-state checks passed.`);
  if (passed !== checks.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
