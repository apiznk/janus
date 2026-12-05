// TESTNET ONLY. End-to-end dispute-loop check against the DEPLOYED
// BSC testnet JanusRegistry (0x7d8145e34c67e0786CF657cc7574C27c67059f28).
// Proves the live contract does report -> confirm -> dispute -> resolve ->
// vouch -> claim, with the score moving exactly as the public formula says.
// Uses the throwaway deployer key from .env (testnet only) plus two fresh
// wallets funded with a little tBNB. The subject is a random address and
// every handle/evidence string is labeled TEST, so nothing here can be
// mistaken for a real accusation.
//
// Run: npx hardhat run scripts/test-dispute-loop.js --network bsctestnet
const { ethers } = require("hardhat");

const REGISTRY = "0x7d8145e34c67e0786CF657cc7574C27c67059f28";
const MOCK_ID = "0x2d55409754a325724a5f3c118F2A11D1C237308D";

function hash(text) {
  return ethers.keccak256(ethers.toUtf8Bytes(text));
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const provider = ethers.provider;
  const registry = await ethers.getContractAt("AgentWatchRegistry", REGISTRY, deployer);
  const mock = await ethers.getContractAt("MockAgentID", MOCK_ID, deployer);

  const checks = [];
  const check = (name, actual, expected) => {
    const ok = String(actual) === String(expected);
    checks.push({ name, actual: String(actual), expected: String(expected), ok });
    console.log(`  ${ok ? "PASS" : "FAIL"} ${name}: got ${actual}, expected ${expected}`);
  };

  console.log("Deployer (reporter A):", deployer.address);
  console.log("Mock ID balance of A:", (await mock.balanceOf(deployer.address)).toString());

  // Two fresh wallets for the confirmer (B) and disputer (C).
  const walletB = ethers.Wallet.createRandom().connect(provider);
  const walletC = ethers.Wallet.createRandom().connect(provider);
  console.log("Confirmer B:", walletB.address);
  console.log("Disputer C:", walletC.address);
  for (const w of [walletB, walletC]) {
    const tx = await deployer.sendTransaction({
      to: w.address,
      value: ethers.parseEther("0.005"),
    });
    await tx.wait();
  }
  await (await mock.give(walletB.address)).wait();
  await (await mock.give(walletC.address)).wait();
  console.log("B mock ID:", (await mock.balanceOf(walletB.address)).toString());
  console.log("C mock ID:", (await mock.balanceOf(walletC.address)).toString());

  const subject = ethers.Wallet.createRandom().address;
  console.log("TEST subject:", subject);

  const reportCountBefore = await registry.reportCount();
  check("reportCount before", reportCountBefore, 0);

  check("score before report", await registry.getScore(subject), 100);

  // 1. A files a TEST report (category 1 = fake service, severity 2).
  const evidence = hash("JANUS-TEST dispute-loop evidence 2026-12-06");
  const txReport = await registry.report(subject, 1, 2, evidence, {
    xHandle: "@test-scammer",
    telegram: "",
    discord: "",
    website: "",
  });
  const receiptReport = await txReport.wait();
  console.log("report tx:", receiptReport.hash);
  const reportId = Number(reportCountBefore) + 1;
  check("reportCount after report", await registry.reportCount(), 1);
  check("score after report (100-15)", await registry.getScore(subject), 85);
  check("report status Active (0)", (await registry.getReport(reportId)).status, 0);

  // 2. B confirms.
  const regB = registry.connect(walletB);
  const txConfirm = await regB.confirm(reportId);
  console.log("confirm tx:", (await txConfirm.wait()).hash);
  check("score after confirm (85+2)", await registry.getScore(subject), 87);
  check("confirms count", (await registry.getReport(reportId)).confirms, 1);

  // 3. C disputes with counter-evidence.
  const regC = registry.connect(walletC);
  const disputeEvidence = hash("JANUS-TEST dispute counter-evidence 2026-12-06");
  const txDispute = await regC.dispute(reportId, disputeEvidence);
  console.log("dispute tx:", (await txDispute.wait()).hash);
  check("score after dispute (87-5)", await registry.getScore(subject), 82);
  check("report status Disputed (1)", (await registry.getReport(reportId)).status, 1);
  check("disputes count", (await registry.getReport(reportId)).disputes, 1);

  // 4. A resolves with refund evidence (the happy ending).
  const resolveEvidence = hash("JANUS-TEST resolve refund evidence 2026-12-06");
  const txResolve = await registry.resolve(reportId, resolveEvidence);
  console.log("resolve tx:", (await txResolve.wait()).hash);
  check("report status Resolved (2)", (await registry.getReport(reportId)).status, 2);
  check(
    "resolve evidence hash stored",
    (await registry.getReport(reportId)).resolveEvidenceHash,
    resolveEvidence
  );
  check("score after resolve (resolved excluded)", await registry.getScore(subject), 100);

  // 5. B vouches for the (now clean) subject.
  const txVouch = await regB.vouch(subject, hash("JANUS-TEST vouch 2026-12-06"));
  console.log("vouch tx:", (await txVouch.wait()).hash);
  check("score after vouch (100+10)", await registry.getScore(subject), 110);

  // 6. A claims its own profile.
  const txClaim = await registry.claimProfile();
  console.log("claim tx:", (await txClaim.wait()).hash);
  check("claimed profile", await registry.claimedProfile(deployer.address), deployer.address);

  check("distinctReporters (only A reported)", await registry.distinctReporters(), 1);
  check(
    "getReports(subject) lists the report",
    (await registry.getReports(subject)).length,
    1
  );

  const failed = checks.filter((c) => !c.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} checks passed.`);
  if (failed.length > 0) {
    console.log("FAILED:", failed.map((c) => c.name).join(", "));
    process.exit(1);
  }
  console.log("Dispute loop verified live on BSC testnet.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
