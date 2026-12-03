const { expect } = require("chai");
const { ethers } = require("hardhat");

const EVIDENCE = ethers.keccak256(ethers.toUtf8Bytes("evidence-bundle-1"));
const EVIDENCE2 = ethers.keccak256(ethers.toUtf8Bytes("evidence-bundle-2"));
const RESOLVE_EVIDENCE = ethers.keccak256(ethers.toUtf8Bytes("refund-tx-0xabc"));

const HANDLES = {
  xHandle: "@penipu123",
  telegram: "@penipu123",
  discord: "penipu123",
  website: "https://fake-agent.example",
};
const EMPTY_HANDLES = { xHandle: "", telegram: "", discord: "", website: "" };

describe("AgentWatchRegistry", function () {
  let mockId, registry;
  let deployer, holders, nonHolder, subject, subjectB;

  beforeEach(async function () {
    const signers = await ethers.getSigners();
    deployer = signers[0];
    holders = signers.slice(1, 13); // 12 Agent ID holders
    nonHolder = signers[13];
    subject = signers[14]; // the reported "scammer" agent wallet
    subjectB = signers[15];

    const MockAgentID = await ethers.getContractFactory("MockAgentID");
    mockId = await MockAgentID.deploy();
    await mockId.waitForDeployment();
    for (const h of holders) {
      await mockId.give(h.address);
    }

    const Registry = await ethers.getContractFactory("AgentWatchRegistry");
    registry = await Registry.deploy(await mockId.getAddress());
    await registry.waitForDeployment();
  });

  // helper: holder files a report against subject, returns report id (1-based)
  async function fileReport(holder, subj, category = 0, severity = 2, handles = HANDLES) {
    const tx = await registry
      .connect(holder)
      .report(subj.address, category, severity, EVIDENCE, handles);
    const receipt = await tx.wait();
    const log = receipt.logs.find(
      (l) => l.fragment && l.fragment.name === "ReportFiled"
    );
    return Number(log.args.reportId);
  }

  describe("deployment", function () {
    it("points at the Agent ID registry given to the constructor", async function () {
      expect(await registry.agentId()).to.equal(await mockId.getAddress());
    });

    it("reverts when constructed with the zero address", async function () {
      const Registry = await ethers.getContractFactory("AgentWatchRegistry");
      await expect(Registry.deploy(ethers.ZeroAddress)).to.be.revertedWithCustomError(
        Registry,
        "InvalidSubject"
      );
    });
  });

  describe("Agent ID gating: non-holders revert on every write", function () {
    it("report reverts NoAgentId", async function () {
      await expect(
        registry
          .connect(nonHolder)
          .report(subject.address, 0, 2, EVIDENCE, HANDLES)
      ).to.be.revertedWithCustomError(registry, "NoAgentId");
    });

    it("confirm / dispute / resolve / vouch / claimProfile revert NoAgentId", async function () {
      const id = await fileReport(holders[0], subject);
      await expect(registry.connect(nonHolder).confirm(id)).to.be.revertedWithCustomError(
        registry,
        "NoAgentId"
      );
      await expect(
        registry.connect(nonHolder).dispute(id, EVIDENCE2)
      ).to.be.revertedWithCustomError(registry, "NoAgentId");
      await expect(
        registry.connect(nonHolder).resolve(id, RESOLVE_EVIDENCE)
      ).to.be.revertedWithCustomError(registry, "NoAgentId");
      await expect(
        registry.connect(nonHolder).vouch(subject.address, EVIDENCE)
      ).to.be.revertedWithCustomError(registry, "NoAgentId");
      await expect(registry.connect(nonHolder).claimProfile()).to.be.revertedWithCustomError(
        registry,
        "NoAgentId"
      );
    });

    it("a holder who loses their Agent ID is gated out again", async function () {
      await mockId.take(holders[0].address);
      await expect(
        registry.connect(holders[0]).report(subject.address, 0, 2, EVIDENCE, HANDLES)
      ).to.be.revertedWithCustomError(registry, "NoAgentId");
    });
  });

  describe("report()", function () {
    it("happy path: stores the report, emits ReportFiled, updates counters", async function () {
      await expect(
        registry.connect(holders[0]).report(subject.address, 0, 2, EVIDENCE, HANDLES)
      )
        .to.emit(registry, "ReportFiled")
        .withArgs(1, subject.address, holders[0].address, 0, 2, EVIDENCE);

      const r = await registry.getReport(1);
      expect(r.id).to.equal(1n);
      expect(r.subject).to.equal(subject.address);
      expect(r.reporter).to.equal(holders[0].address);
      expect(r.category).to.equal(0n);
      expect(r.severity).to.equal(2n);
      expect(r.evidenceHash).to.equal(EVIDENCE);
      expect(r.handles.xHandle).to.equal("@penipu123");
      expect(r.handles.telegram).to.equal("@penipu123");
      expect(r.handles.discord).to.equal("penipu123");
      expect(r.handles.website).to.equal("https://fake-agent.example");
      expect(r.status).to.equal(0n); // Active
      expect(r.confirms).to.equal(0n);
      expect(r.disputes).to.equal(0n);

      expect(await registry.getReports(subject.address)).to.deep.equal([1n]);
      expect(await registry.reportCount()).to.equal(1n);
      expect(await registry.distinctReporters()).to.equal(1n);
      expect(await registry.nextReportId()).to.equal(2n);
    });

    it("reverts on invalid category (6) and invalid severity (0 and 4)", async function () {
      await expect(
        registry.connect(holders[0]).report(subject.address, 6, 2, EVIDENCE, HANDLES)
      ).to.be.revertedWithCustomError(registry, "InvalidCategory");
      await expect(
        registry.connect(holders[0]).report(subject.address, 0, 0, EVIDENCE, HANDLES)
      ).to.be.revertedWithCustomError(registry, "InvalidSeverity");
      await expect(
        registry.connect(holders[0]).report(subject.address, 0, 4, EVIDENCE, HANDLES)
      ).to.be.revertedWithCustomError(registry, "InvalidSeverity");
    });

    it("reverts on the zero address as subject", async function () {
      await expect(
        registry.connect(holders[0]).report(ethers.ZeroAddress, 0, 2, EVIDENCE, HANDLES)
      ).to.be.revertedWithCustomError(registry, "InvalidSubject");
    });

    it("reverts on a duplicate active report from the same reporter", async function () {
      await fileReport(holders[0], subject);
      await expect(
        registry.connect(holders[0]).report(subject.address, 1, 3, EVIDENCE, HANDLES)
      ).to.be.revertedWithCustomError(registry, "AlreadyReported");
    });

    it("different reporters can report the same subject", async function () {
      await fileReport(holders[0], subject);
      const id2 = await fileReport(holders[1], subject, 3, 1, EMPTY_HANDLES);
      expect(id2).to.equal(2);
      expect(await registry.reportCount()).to.equal(2n);
      expect(await registry.distinctReporters()).to.equal(2n);
    });
  });

  describe("confirm()", function () {
    it("increments confirms and emits ReportConfirmed", async function () {
      const id = await fileReport(holders[0], subject);
      await expect(registry.connect(holders[1]).confirm(id))
        .to.emit(registry, "ReportConfirmed")
        .withArgs(id, holders[1].address);
      expect((await registry.getReport(id)).confirms).to.equal(1n);
    });

    it("reverts on a second confirm from the same address", async function () {
      const id = await fileReport(holders[0], subject);
      await registry.connect(holders[1]).confirm(id);
      await expect(registry.connect(holders[1]).confirm(id)).to.be.revertedWithCustomError(
        registry,
        "AlreadyConfirmed"
      );
    });

    it("reverts on a never-filed report id", async function () {
      await expect(registry.connect(holders[1]).confirm(999)).to.be.revertedWithCustomError(
        registry,
        "InvalidReport"
      );
    });

    it("reverts on a resolved report", async function () {
      const id = await fileReport(holders[0], subject);
      await registry.connect(holders[0]).resolve(id, RESOLVE_EVIDENCE);
      await expect(registry.connect(holders[1]).confirm(id)).to.be.revertedWithCustomError(
        registry,
        "NotActive"
      );
    });
  });

  describe("dispute()", function () {
    it("marks the report disputed, increments disputes, emits ReportDisputed", async function () {
      const id = await fileReport(holders[0], subject);
      await expect(registry.connect(holders[1]).dispute(id, EVIDENCE2))
        .to.emit(registry, "ReportDisputed")
        .withArgs(id, holders[1].address, EVIDENCE2);
      const r = await registry.getReport(id);
      expect(r.status).to.equal(1n); // Disputed
      expect(r.disputes).to.equal(1n);
    });

    it("reverts on a second dispute from the same address", async function () {
      const id = await fileReport(holders[0], subject);
      await registry.connect(holders[1]).dispute(id, EVIDENCE2);
      await expect(
        registry.connect(holders[1]).dispute(id, EVIDENCE2)
      ).to.be.revertedWithCustomError(registry, "AlreadyDisputed");
    });

    it("reverts on a never-filed report id", async function () {
      await expect(
        registry.connect(holders[1]).dispute(999, EVIDENCE2)
      ).to.be.revertedWithCustomError(registry, "InvalidReport");
    });

    it("reverts on a resolved report", async function () {
      const id = await fileReport(holders[0], subject);
      await registry.connect(holders[0]).resolve(id, RESOLVE_EVIDENCE);
      await expect(
        registry.connect(holders[1]).dispute(id, EVIDENCE2)
      ).to.be.revertedWithCustomError(registry, "NotActive");
    });
  });

  describe("resolve()", function () {
    it("reporter-only: others revert NotReporter", async function () {
      const id = await fileReport(holders[0], subject);
      await expect(
        registry.connect(holders[1]).resolve(id, RESOLVE_EVIDENCE)
      ).to.be.revertedWithCustomError(registry, "NotReporter");
    });

    it("happy path: status resolved, evidence stored, active slot cleared", async function () {
      const id = await fileReport(holders[0], subject);
      await expect(registry.connect(holders[0]).resolve(id, RESOLVE_EVIDENCE))
        .to.emit(registry, "ReportResolved")
        .withArgs(id, holders[0].address, RESOLVE_EVIDENCE);
      const r = await registry.getReport(id);
      expect(r.status).to.equal(2n); // Resolved
      expect(r.resolveEvidenceHash).to.equal(RESOLVE_EVIDENCE);
      // reporter may file a fresh report against the same subject
      const id2 = await fileReport(holders[0], subject, 0, 2, EMPTY_HANDLES);
      expect(id2).to.equal(2);
      expect(await registry.reportCount()).to.equal(2n);
    });

    it("reverts on a second resolve and on a never-filed id", async function () {
      const id = await fileReport(holders[0], subject);
      await registry.connect(holders[0]).resolve(id, RESOLVE_EVIDENCE);
      await expect(
        registry.connect(holders[0]).resolve(id, RESOLVE_EVIDENCE)
      ).to.be.revertedWithCustomError(registry, "NotActive");
      await expect(
        registry.connect(holders[0]).resolve(999, RESOLVE_EVIDENCE)
      ).to.be.revertedWithCustomError(registry, "InvalidReport");
    });
  });

  describe("vouch()", function () {
    it("increments vouches and emits Vouched", async function () {
      await expect(registry.connect(holders[0]).vouch(subject.address, EVIDENCE))
        .to.emit(registry, "Vouched")
        .withArgs(subject.address, holders[0].address, EVIDENCE);
      expect(await registry.vouchesBySubject(subject.address)).to.equal(1n);
    });

    it("reverts on a second vouch for the same subject from the same holder", async function () {
      await registry.connect(holders[0]).vouch(subject.address, EVIDENCE);
      await expect(
        registry.connect(holders[0]).vouch(subject.address, EVIDENCE)
      ).to.be.revertedWithCustomError(registry, "AlreadyVouched");
    });

    it("a different holder can vouch the same subject", async function () {
      await registry.connect(holders[0]).vouch(subject.address, EVIDENCE);
      await registry.connect(holders[1]).vouch(subject.address, EVIDENCE);
      expect(await registry.vouchesBySubject(subject.address)).to.equal(2n);
    });

    it("reverts on the zero address as subject", async function () {
      await expect(
        registry.connect(holders[0]).vouch(ethers.ZeroAddress, EVIDENCE)
      ).to.be.revertedWithCustomError(registry, "InvalidSubject");
    });
  });

  describe("claimProfile()", function () {
    it("records the claim and emits ProfileClaimed", async function () {
      await expect(registry.connect(holders[0]).claimProfile())
        .to.emit(registry, "ProfileClaimed")
        .withArgs(holders[0].address, holders[0].address);
      expect(await registry.claimedProfile(holders[0].address)).to.equal(holders[0].address);
    });
  });

  describe("getScore()", function () {
    it("fresh subject scores 100", async function () {
      expect(await registry.getScore(subject.address)).to.equal(100n);
    });

    it("follows the formula through report, confirm, vouch, dispute, resolve", async function () {
      const id = await fileReport(holders[0], subject); // 100 - 15 = 85
      expect(await registry.getScore(subject.address)).to.equal(85n);

      await registry.connect(holders[1]).confirm(id); // +2 = 87
      expect(await registry.getScore(subject.address)).to.equal(87n);

      await registry.connect(holders[2]).vouch(subject.address, EVIDENCE); // +10 = 97
      expect(await registry.getScore(subject.address)).to.equal(97n);

      await registry.connect(holders[1]).dispute(id, EVIDENCE2); // -5 = 92
      expect(await registry.getScore(subject.address)).to.equal(92n);

      await registry.connect(holders[0]).resolve(id, RESOLVE_EVIDENCE);
      // resolved report excluded entirely: 100 + 10 (vouch) = 110
      expect(await registry.getScore(subject.address)).to.equal(110n);
      // ...but the report is still visible in history
      expect(await registry.getReports(subject.address)).to.deep.equal([1n]);
      expect((await registry.getReport(id)).status).to.equal(2n);
    });

    it("clamps at 0 with many active reports", async function () {
      for (let i = 0; i < 7; i++) {
        await fileReport(holders[i], subject, 0, 3, EMPTY_HANDLES);
      }
      // 100 - 7*15 = -5 -> 0
      expect(await registry.getScore(subject.address)).to.equal(0n);
    });

    it("clamps at 200 with many vouches", async function () {
      for (let i = 0; i < 11; i++) {
        await registry.connect(holders[i]).vouch(subject.address, EVIDENCE);
      }
      // 100 + 11*10 = 210 -> 200
      expect(await registry.getScore(subject.address)).to.equal(200n);
    });
  });

  describe("distinctReporters()", function () {
    it("counts each reporting address once, and only reporters", async function () {
      await fileReport(holders[0], subject);
      await fileReport(holders[1], subject);
      await fileReport(holders[2], subjectB);
      // confirms, vouches and claims must not count
      const id = 1;
      await registry.connect(holders[3]).confirm(id);
      await registry.connect(holders[3]).vouch(subject.address, EVIDENCE);
      await registry.connect(holders[3]).claimProfile();
      expect(await registry.distinctReporters()).to.equal(3n);
      expect(await registry.reportCount()).to.equal(3n);
    });
  });
});
