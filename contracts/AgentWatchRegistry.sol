// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title AgentWatchRegistry
/// @notice Reputation + scam registry for AI agents. Every write action requires
///         the caller to hold a Binance Agent ID (SPACE ID Agent ID, ERC-721).
/// @dev v0.2 — Day 2 (4 Dec 2026). Changes vs v0.1 (see docs/day2-report.md):
///      (1) constructor takes the Agent ID registry address as a parameter so the
///      contract is testable (mock registry) and deployable on testnet, where the
///      mainnet registry does not exist. Mainnet deploy passes AGENT_ID_REGISTRY.
///      (2) vouch is once per holder per subject (was unlimited — one holder
///      could pump a score to the cap alone). (3) report() rejects the zero
///      address as subject. (4) added reportCount() view (in the build plan §4).
///      (5) confirm/dispute/resolve revert InvalidReport on a never-filed id
///      (a zero struct reads as status Active, so phantom confirmations were
///      possible — found while writing tests).
///      No payable functions. Never holds funds. No token transfers, no approvals,
///      no owner powers beyond deployment. No upgradeability.
///      Reports are allegations, not proof. Resolved reports stay visible in
///      history with a green badge and no longer count in the active score.
interface IAgentID {
    function balanceOf(address account) external view returns (uint256);
}

contract AgentWatchRegistry {
    IAgentID public immutable agentId;

    /// @notice Agent ID registry (SPACE ID Agent ID, ERC-721, non-transferable).
    address public constant AGENT_ID_REGISTRY =
        0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F;

    enum Category {
        Phishing,       // 0
        FakeService,    // 1
        Rug,            // 2
        Impersonation,  // 3
        MaliciousSkill, // 4
        Other           // 5
    }

    /// @notice 0 = active, 1 = disputed, 2 = resolved (happy ending), 3 = invalidated
    enum Status {
        Active,
        Disputed,
        Resolved,
        Invalidated
    }

    struct Handles {
        string xHandle;   // e.g. "@penipu123" — only handles the scammer used in the scam
        string telegram;  // e.g. "@penipu123"
        string discord;   // e.g. "penipu123"
        string website;   // e.g. "https://fake-agent.example"
    }

    struct Report {
        uint256 id;
        address subject;      // wallet address of the reported agent
        address reporter;     // Agent ID holder who filed it
        uint8 category;
        uint8 severity;       // 1 low, 2 medium, 3 high
        bytes32 evidenceHash; // hash of the evidence bundle (tx hash, URLs, screenshots)
        Handles handles;
        Status status;
        uint256 confirms;
        uint256 disputes;
        uint256 createdAt;
        bytes32 resolveEvidenceHash; // set when resolved (e.g. refund tx hash)
    }

    uint256 public nextReportId = 1;
    mapping(uint256 => Report) public reports;
    mapping(address => uint256[]) public reportsBySubject;
    mapping(address => mapping(address => uint256)) public activeReportOf; // reporter => subject => reportId (0 = none)
    mapping(uint256 => mapping(address => bool)) public hasConfirmed;
    mapping(uint256 => mapping(address => bool)) public hasDisputed;
    mapping(address => uint256) public vouchesBySubject;
    mapping(address => mapping(address => bool)) public hasVouched; // subject => voucher => true
    mapping(address => address) public claimedProfile; // subject address => claiming wallet (usually itself)
    mapping(address => bool) public hasReported;
    uint256 public distinctReporters;

    event ReportFiled(uint256 indexed reportId, address indexed subject, address indexed reporter, uint8 category, uint8 severity, bytes32 evidenceHash);
    event ReportConfirmed(uint256 indexed reportId, address indexed confirmer);
    event ReportDisputed(uint256 indexed reportId, address indexed disputer, bytes32 evidenceHash);
    event ReportResolved(uint256 indexed reportId, address indexed reporter, bytes32 evidenceHash);
    event Vouched(address indexed subject, address indexed voucher, bytes32 evidenceHash);
    event ProfileClaimed(address indexed subject, address indexed claimer);

    error NoAgentId();
    error AlreadyReported();
    error NotReporter();
    error NotActive();
    error AlreadyConfirmed();
    error AlreadyDisputed();
    error AlreadyVouched();
    error InvalidCategory();
    error InvalidSeverity();
    error InvalidSubject();
    error InvalidReport();

    modifier onlyAgentIdHolder() {
        if (agentId.balanceOf(msg.sender) == 0) revert NoAgentId();
        _;
    }

    /// @param _agentIdRegistry Address of the Agent ID registry to gate on.
    ///        Mainnet: AGENT_ID_REGISTRY. Testnet/local: a mock registry,
    ///        because the mainnet registry does not exist on BSC testnet.
    constructor(address _agentIdRegistry) {
        if (_agentIdRegistry == address(0)) revert InvalidSubject();
        agentId = IAgentID(_agentIdRegistry);
    }

    /// @notice File a scam report against an agent you dealt with.
    /// @dev One active report per reporter per subject. Handles must be ones the
    ///      scammer used in the scam itself, never dug-up personal accounts.
    function report(
        address subject,
        uint8 category,
        uint8 severity,
        bytes32 evidenceHash,
        Handles calldata handles
    ) external onlyAgentIdHolder returns (uint256 reportId) {
        if (subject == address(0)) revert InvalidSubject();
        if (category > uint8(Category.Other)) revert InvalidCategory();
        if (severity < 1 || severity > 3) revert InvalidSeverity();
        if (activeReportOf[msg.sender][subject] != 0) revert AlreadyReported();

        reportId = nextReportId++;
        Report storage r = reports[reportId];
        r.id = reportId;
        r.subject = subject;
        r.reporter = msg.sender;
        r.category = category;
        r.severity = severity;
        r.evidenceHash = evidenceHash;
        r.handles = handles;
        r.status = Status.Active;
        r.createdAt = block.timestamp;

        reportsBySubject[subject].push(reportId);
        activeReportOf[msg.sender][subject] = reportId;
        if (!hasReported[msg.sender]) {
            hasReported[msg.sender] = true;
            distinctReporters++;
        }

        emit ReportFiled(reportId, subject, msg.sender, category, severity, evidenceHash);
    }

    /// @notice Confirm a report you experienced yourself. Raises its confidence.
    function confirm(uint256 reportId) external onlyAgentIdHolder {
        Report storage r = reports[reportId];
        if (r.id == 0) revert InvalidReport(); // ids start at 1; 0 = never filed
        if (r.status != Status.Active && r.status != Status.Disputed) revert NotActive();
        if (hasConfirmed[reportId][msg.sender]) revert AlreadyConfirmed();
        hasConfirmed[reportId][msg.sender] = true;
        r.confirms++;
        emit ReportConfirmed(reportId, msg.sender);
    }

    /// @notice Dispute a report with counter-evidence. Discounts its weight.
    function dispute(uint256 reportId, bytes32 evidenceHash) external onlyAgentIdHolder {
        Report storage r = reports[reportId];
        if (r.id == 0) revert InvalidReport(); // ids start at 1; 0 = never filed
        if (r.status != Status.Active && r.status != Status.Disputed) revert NotActive();
        if (hasDisputed[reportId][msg.sender]) revert AlreadyDisputed();
        hasDisputed[reportId][msg.sender] = true;
        r.disputes++;
        r.status = Status.Disputed;
        emit ReportDisputed(reportId, msg.sender, evidenceHash);
    }

    /// @notice Mark your own report resolved (happy ending: refunded, made amends).
    /// @dev Only the original reporter. The report stays visible in history with
    ///      a resolved badge and no longer counts in the active score.
    function resolve(uint256 reportId, bytes32 evidenceHash) external onlyAgentIdHolder {
        Report storage r = reports[reportId];
        if (r.id == 0) revert InvalidReport(); // ids start at 1; 0 = never filed
        if (r.reporter != msg.sender) revert NotReporter();
        if (r.status != Status.Active && r.status != Status.Disputed) revert NotActive();
        r.status = Status.Resolved;
        r.resolveEvidenceHash = evidenceHash;
        activeReportOf[msg.sender][r.subject] = 0;
        emit ReportResolved(reportId, msg.sender, evidenceHash);
    }

    /// @notice Vouch for a good agent, with evidence of a good interaction.
    /// @dev Once per holder per subject, like confirm/dispute. Without this,
    ///      one holder could vouch repeatedly and pump a score to the cap alone.
    function vouch(address subject, bytes32 evidenceHash) external onlyAgentIdHolder {
        if (subject == address(0)) revert InvalidSubject();
        if (hasVouched[subject][msg.sender]) revert AlreadyVouched();
        hasVouched[subject][msg.sender] = true;
        vouchesBySubject[subject]++;
        emit Vouched(subject, msg.sender, evidenceHash);
    }

    /// @notice Claim your own agent profile (links your Agent ID wallet to it).
    function claimProfile() external onlyAgentIdHolder {
        claimedProfile[msg.sender] = msg.sender;
        emit ProfileClaimed(msg.sender, msg.sender);
    }

    /// @notice Score v1 (public formula): 100 + 10*vouches + 2*confirms
    ///         - 15*activeReports - 5*disputes, clamped to [0, 200].
    ///         Resolved reports are excluded from the active score.
    function getScore(address subject) external view returns (uint256) {
        uint256[] storage ids = reportsBySubject[subject];
        uint256 activeReports;
        uint256 confirms;
        uint256 disputes;
        for (uint256 i = 0; i < ids.length; i++) {
            Report storage r = reports[ids[i]];
            if (r.status == Status.Active || r.status == Status.Disputed) {
                activeReports++;
                confirms += r.confirms;
                disputes += r.disputes;
            }
        }
        int256 score = 100 +
            int256(vouchesBySubject[subject] * 10) +
            int256(confirms * 2) -
            int256(activeReports * 15) -
            int256(disputes * 5);
        if (score < 0) return 0;
        if (score > 200) return 200;
        return uint256(score);
    }

    /// @notice Total number of reports ever filed (including resolved ones).
    function reportCount() external view returns (uint256) {
        return nextReportId - 1;
    }

    function getReports(address subject) external view returns (uint256[] memory) {
        return reportsBySubject[subject];
    }

    function getReport(uint256 reportId) external view returns (Report memory) {
        return reports[reportId];
    }
}
