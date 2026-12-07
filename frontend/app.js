// AgentWatch frontend. Plain JS, ethers v6 from CDN (global `ethers`).
// Reads work with no wallet. Writes need an injected wallet: the Binance
// Wallet in-app browser exposes window.binancew3w.ethereum, other wallets
// use window.ethereum. No QR codes, no pairing codes, no seed phrases, ever.

const CONFIG = window.AGENTWATCH_CONFIG;
const NAME = CONFIG.name || "AgentWatch";

const CATEGORIES = ["Phishing", "Fake service", "Rug / fake token", "Impersonation", "Malicious skill", "Other"];
const STATUS_NAMES = ["Active", "Disputed", "Resolved", "Invalidated"];
const STATUS_PILL = ["red", "amber", "green", "grey"];
const SEVERITY_LABELS = ["", "Low", "Medium", "High"];

// Minimal ABI: only the functions this page uses. Tuple components are named
// so ethers returns readable fields from getReport.
const REGISTRY_ABI = [
  "function agentId() view returns (address)",
  "function getScore(address subject) view returns (uint256)",
  "function getReports(address subject) view returns (uint256[])",
  "function getReport(uint256 reportId) view returns (tuple(uint256 id, address subject, address reporter, uint8 category, uint8 severity, bytes32 evidenceHash, (string xHandle, string telegram, string discord, string website) handles, uint8 status, uint256 confirms, uint256 disputes, uint256 createdAt, bytes32 resolveEvidenceHash))",
  "function reportCount() view returns (uint256)",
  "function distinctReporters() view returns (uint256)",
  "function vouchesBySubject(address subject) view returns (uint256)",
  "function hasConfirmed(uint256 reportId, address account) view returns (bool)",
  "function hasDisputed(uint256 reportId, address account) view returns (bool)",
  "function report(address subject, uint8 category, uint8 severity, bytes32 evidenceHash, (string xHandle, string telegram, string discord, string website) handles)",
  "function confirm(uint256 reportId)",
  "function dispute(uint256 reportId, bytes32 evidenceHash)",
  "function resolve(uint256 reportId, bytes32 evidenceHash)",
  "function vouch(address subject, bytes32 evidenceHash)",
  "function claimProfile()",
];
const AGENT_ID_ABI = [
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function balanceOf(address account) view returns (uint256)",
];

const registryProvider = new ethers.JsonRpcProvider(CONFIG.mainnet.rpc);
const mainnetProvider = new ethers.JsonRpcProvider(CONFIG.mainnetRpc);
const registryRead = new ethers.Contract(CONFIG.mainnet.registry, REGISTRY_ABI, registryProvider);
const agentIdMainnet = new ethers.Contract(CONFIG.agentIdRegistry, AGENT_ID_ABI, mainnetProvider);

let browserProvider = null;
let signerAddress = null;
let registryWrite = null;
let currentProfile = null;

function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function shortAddr(a) { return a.slice(0, 6) + "..." + a.slice(-4); }
function shortHash(h) { return h.slice(0, 8) + "..." + h.slice(-6); }
function setStatus(el, msg, kind) {
  el.textContent = msg;
  el.className = "status" + (kind ? " " + kind : "");
}
function evidenceHashOf(text) {
  return ethers.keccak256(ethers.toUtf8Bytes(text));
}

// Product name comes from config.js only. A rename is a one-line change there.
function applyProductName() {
  document.querySelectorAll("[data-product-name]").forEach(function (el) {
    el.textContent = NAME;
  });
  document.title = NAME + " - Check an agent before you deal";
  const meta = document.querySelector('meta[name="description"]');
  if (meta) {
    meta.setAttribute("content", NAME + " is a public on-chain registry where Binance Agent ID holders report scam AI agents. Check an agent before you deal.");
  }
}

// ---------- Wallet ----------

function detectProvider() {
  if (window.binancew3w && window.binancew3w.ethereum) return window.binancew3w.ethereum;
  if (window.ethereum) return window.ethereum;
  return null;
}

async function connectWallet() {
  const injected = detectProvider();
  if (!injected) {
    $("walletInstruction").classList.remove("hidden");
    $("walletInstruction").scrollIntoView({ behavior: "smooth", block: "nearest" });
    throw new Error("No wallet found on this page. Open this page inside the Binance Wallet app to connect.");
  }
  browserProvider = new ethers.BrowserProvider(injected);
  const accounts = await browserProvider.send("eth_requestAccounts", []);
  signerAddress = accounts[0];
  const network = await browserProvider.getNetwork();
  if (network.chainId !== BigInt(CONFIG.mainnet.chainId)) {
    try {
      await browserProvider.send("wallet_switchEthereumChain", [{ chainId: "0x" + CONFIG.mainnet.chainId.toString(16) }]);
    } catch (e) {
      throw new Error("Please switch your wallet to BSC Mainnet (chain 56) and try again.");
    }
  }
  const signer = await browserProvider.getSigner();
  registryWrite = new ethers.Contract(CONFIG.mainnet.registry, REGISTRY_ABI, signer);
  $("connectBtn").textContent = shortAddr(signerAddress);
  return signerAddress;
}

async function ensureWallet() {
  if (!signerAddress) await connectWallet();
  return signerAddress;
}

// Every write in the registry is gated on holding an Agent ID. The registry
// itself tells us which Agent ID contract to check (the real SPACE ID Agent ID
// registry on BSC mainnet), so this stays correct if the registry ever changes.
async function requireAgentId() {
  const agentIdAddr = await registryRead.agentId();
  const agentId = new ethers.Contract(agentIdAddr, AGENT_ID_ABI, registryProvider);
  const bal = await agentId.balanceOf(signerAddress);
  if (bal === 0n) {
    throw new Error("Your wallet holds no Agent ID on this registry, so it cannot write. The registry checks your real Agent ID on BSC mainnet.");
  }
}

async function sendWrite(promiseFn, statusEl, successMsg) {
  try {
    await ensureWallet();
    await requireAgentId();
    setStatus(statusEl, "Waiting for you to sign in your wallet...", "");
    const tx = await promiseFn();
    setStatus(statusEl, "Transaction sent. Waiting for confirmation...", "");
    await tx.wait();
    statusEl.innerHTML = esc(successMsg) + ' <a href="https://bscscan.com/tx/' + tx.hash + '" target="_blank" rel="noopener">View transaction</a>';
    statusEl.className = "status ok";
    return tx;
  } catch (e) {
    setStatus(statusEl, e && e.message ? e.message : String(e), "error");
    return null;
  }
}

// ---------- Check / profile ----------

async function resolveInput(raw) {
  const input = raw.trim();
  if (!input) throw new Error("Enter a wallet address or a name.ai.");
  if (input.toLowerCase().endsWith(".ai")) {
    const label = input.slice(0, -3);
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(label.toLowerCase())) {
      throw new Error("That name does not look like a valid Agent ID name.");
    }
    const tokenId = ethers.keccak256(ethers.toUtf8Bytes(label.toLowerCase()));
    let owner;
    try {
      owner = await agentIdMainnet.ownerOf(tokenId);
    } catch (e) {
      throw new Error("No Agent ID found for this name.");
    }
    return { address: owner, displayName: label.toLowerCase() + ".ai" };
  }
  if (!ethers.isAddress(input)) throw new Error("Enter a valid wallet address or name.ai.");
  return { address: ethers.getAddress(input), displayName: null };
}

function scoreBand(score) {
  if (score >= 120) return { label: "Good standing", cls: "green" };
  if (score >= 80) return { label: "Mixed signals", cls: "amber" };
  return { label: "High risk", cls: "red" };
}

function handlesHtml(h) {
  const parts = [];
  const x = (h.xHandle || "").trim();
  if (x) {
    const handle = x.replace(/^@/, "");
    parts.push('<a href="https://x.com/' + encodeURIComponent(handle) + '" target="_blank" rel="noopener">X @' + esc(handle) + "</a>");
  }
  const tg = (h.telegram || "").trim();
  if (tg) {
    const handle = tg.replace(/^@/, "");
    parts.push('<a href="https://t.me/' + encodeURIComponent(handle) + '" target="_blank" rel="noopener">Telegram @' + esc(handle) + "</a>");
  }
  const dc = (h.discord || "").trim();
  if (dc) parts.push('<span class="handle-text">Discord ' + esc(dc) + "</span>");
  const web = (h.website || "").trim();
  if (web) {
    const href = /^https?:\/\//i.test(web) ? web : "https://" + web;
    parts.push('<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(web) + "</a>");
  }
  return parts.length ? '<div class="handles">' + parts.join("") + "</div>" : "";
}

function reportCardHtml(r) {
  const id = Number(r.id);
  const status = Number(r.status);
  const sev = Number(r.severity);
  const sevCls = sev === 3 ? "red" : sev === 2 ? "amber" : "grey";
  const date = new Date(Number(r.createdAt) * 1000).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  const canResolve = signerAddress && signerAddress.toLowerCase() === String(r.reporter).toLowerCase() && (status === 0 || status === 1);
  return (
    '<div class="report" data-report-id="' + id + '">' +
    '<div class="report-head">' +
    '<span class="report-title">#' + id + " " + esc(CATEGORIES[Number(r.category)] || "Other") + "</span>" +
    '<span class="pill ' + sevCls + '">Severity ' + sev + " - " + SEVERITY_LABELS[sev] + "</span>" +
    '<span class="pill ' + STATUS_PILL[status] + '">' + STATUS_NAMES[status] + "</span>" +
    "</div>" +
    '<div class="report-meta">Filed by ' + esc(shortAddr(String(r.reporter))) + " on " + esc(date) +
    " | " + Number(r.confirms) + " confirmations | " + Number(r.disputes) + " disputes</div>" +
    '<div class="report-meta">Evidence hash: ' + esc(shortHash(String(r.evidenceHash))) + "</div>" +
    (Number(r.status) === 2 && r.resolveEvidenceHash && r.resolveEvidenceHash !== "0x0000000000000000000000000000000000000000000000000000000000000000"
      ? '<div class="report-meta">Resolved. Resolution evidence: ' + esc(shortHash(String(r.resolveEvidenceHash))) + "</div>" : "") +
    handlesHtml(r.handles || {}) +
    '<div class="report-actions">' +
    '<button type="button" class="small" data-action="confirm" data-id="' + id + '">Confirm</button>' +
    '<button type="button" class="small" data-action="dispute" data-id="' + id + '">Dispute</button>' +
    (canResolve ? '<button type="button" class="small" data-action="resolve" data-id="' + id + '">Mark resolved</button>' : "") +
    "</div>" +
    '<div class="inline-form hidden" data-form="dispute" data-id="' + id + '">' +
    '<input type="text" placeholder="Counter-evidence (tx hash or link)" autocomplete="off" spellcheck="false">' +
    '<button type="button" class="small primary" data-submit="dispute" data-id="' + id + '">Submit dispute</button>' +
    "</div>" +
    '<div class="inline-form hidden" data-form="resolve" data-id="' + id + '">' +
    '<input type="text" placeholder="Resolution evidence (e.g. refund tx hash)" autocomplete="off" spellcheck="false">' +
    '<button type="button" class="small primary" data-submit="resolve" data-id="' + id + '">Submit resolution</button>' +
    "</div>" +
    '<div class="status" data-status-for="' + id + '"></div>' +
    "</div>"
  );
}

async function renderProfile(address, displayName) {
  const statusEl = $("checkStatus");
  setStatus(statusEl, "Reading the registry...", "");
  const score = Number(await registryRead.getScore(address));
  const ids = await registryRead.getReports(address);
  const vouches = Number(await registryRead.vouchesBySubject(address));
  const reports = [];
  for (const id of ids) reports.push(await registryRead.getReport(id));
  reports.sort(function (a, b) { return Number(b.id) - Number(a.id); });

  const band = scoreBand(score);
  $("scoreValue").textContent = String(score);
  $("scoreBand").textContent = band.label;
  $("scoreBand").className = "score-band " + band.cls;
  $("scoreFill").style.width = Math.max(0, Math.min(100, score / 2)) + "%";
  $("scoreFill").className = "gauge-fill " + band.cls;
  $("profileSubject").textContent = displayName
    ? displayName + " (" + address + ")"
    : address;

  let confirms = 0, disputes = 0, active = 0;
  reports.forEach(function (r) {
    confirms += Number(r.confirms);
    disputes += Number(r.disputes);
    if (Number(r.status) === 0 || Number(r.status) === 1) active++;
  });
  $("statReports").textContent = String(reports.length);
  $("statConfirms").textContent = String(confirms);
  $("statDisputes").textContent = String(disputes);
  $("statVouches").textContent = String(vouches);

  $("reportsList").innerHTML = reports.length
    ? reports.map(reportCardHtml).join("")
    : '<p class="empty">No reports for this agent. A clean record so far.</p>';
  $("profileSection").classList.remove("hidden");
  currentProfile = { address: address, displayName: displayName, score: score, activeCount: active };
  try { history.replaceState(null, "", "#profile-" + address); } catch (e) {}
  setStatus(statusEl, "", "");
}

async function runCheck(raw) {
  const statusEl = $("checkStatus");
  try {
    setStatus(statusEl, "Looking up...", "");
    const resolved = await resolveInput(raw);
    await renderProfile(resolved.address, resolved.displayName);
  } catch (e) {
    setStatus(statusEl, e && e.message ? e.message : String(e), "error");
  }
}

// ---------- Recent reports ----------

function scoreEffect(r) {
  const status = Number(r.status);
  if (status === 0 || status === 1) return -15 + 2 * Number(r.confirms) - 5 * Number(r.disputes);
  return 0;
}

async function loadRecent() {
  const listEl = $("recentList");
  try {
    const count = Number(await registryRead.reportCount());
    const distinct = Number(await registryRead.distinctReporters());
    if (count === 0) {
      listEl.innerHTML = '<p class="empty">No reports yet. Be the first to file one.</p>';
      return;
    }
    const items = [];
    const from = Math.max(1, count - 9);
    for (let i = count; i >= from; i--) items.push(await registryRead.getReport(i));
    listEl.innerHTML =
      '<p class="note">' + count + " reports from " + distinct + " distinct reporter(s).</p>" +
      items.map(function (r) {
        const effect = scoreEffect(r);
        return (
          '<div class="feed-item">' +
          '<div class="report-head">' +
          '<span class="report-title">#' + Number(r.id) + " " + esc(CATEGORIES[Number(r.category)] || "Other") + "</span>" +
          '<span class="pill ' + STATUS_PILL[Number(r.status)] + '">' + STATUS_NAMES[Number(r.status)] + "</span>" +
          '<span class="pill grey">Score effect ' + (effect > 0 ? "+" : "") + effect + "</span>" +
          "</div>" +
          '<div class="report-meta"><button type="button" class="small" data-check-address="' + esc(String(r.subject)) + '">' + esc(shortAddr(String(r.subject))) + "</button>" +
          " | " + Number(r.confirms) + " confirmations | " + Number(r.disputes) + " disputes</div>" +
          "</div>"
        );
      }).join("");
  } catch (e) {
    listEl.innerHTML = '<p class="empty">Could not load recent reports. The BSC RPC may be unreachable, please try again.</p>';
  }
}

// ---------- Share warning ----------

async function shareWarning() {
  const statusEl = $("shareStatus");
  if (!currentProfile) return;
  const p = currentProfile;
  const url = location.origin + location.pathname + "#profile-" + p.address;
  const text = "Warning: agent " + (p.displayName || p.address) + " has a " + NAME +
    " score of " + p.score + "/200 with " + p.activeCount + " active report(s). Alleged, not proven. " + url;
  if (navigator.share) {
    try {
      await navigator.share({ title: NAME + " warning", text: text });
      setStatus(statusEl, "Warning shared.", "ok");
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    setStatus(statusEl, "Warning copied to clipboard.", "ok");
  } catch (e) {
    setStatus(statusEl, "Copy failed. The warning text is shown in the address bar link: " + url, "error");
  }
}

// ---------- Wiring ----------

function init() {
  applyProductName();

  $("openInWalletBtn").addEventListener("click", function () {
    $("walletInstruction").classList.toggle("hidden");
    if (!$("walletInstruction").classList.contains("hidden")) {
      $("walletInstruction").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  });
  $("copyLinkBtn").addEventListener("click", async function () {
    try {
      await navigator.clipboard.writeText(location.href);
      setStatus($("copyLinkStatus"), "Link copied.", "ok");
    } catch (e) {
      setStatus($("copyLinkStatus"), "Copy failed. Long-press the address bar to copy the link.", "error");
    }
  });
  $("copyPromptBtn").addEventListener("click", async function () {
    try {
      await navigator.clipboard.writeText($("agentPrompt").innerText);
      setStatus($("copyPromptStatus"), "Prompt copied.", "ok");
    } catch (e) {
      setStatus($("copyPromptStatus"), "Copy failed. Select the text manually.", "error");
    }
  });
  $("connectBtn").addEventListener("click", async function () {
    try {
      await connectWallet();
    } catch (e) {
      setStatus($("checkStatus"), e && e.message ? e.message : String(e), "error");
    }
  });

  $("checkForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    runCheck($("checkInput").value);
  });

  $("shareWarningBtn").addEventListener("click", shareWarning);

  $("reportForm").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    const statusEl = $("reportStatus");
    const subject = $("reportSubject").value.trim();
    const evidence = $("reportEvidence").value.trim();
    if (!ethers.isAddress(subject)) { setStatus(statusEl, "Enter a valid subject wallet address.", "error"); return; }
    if (!evidence) { setStatus(statusEl, "Add evidence (a transaction hash or a link).", "error"); return; }
    const tx = await sendWrite(function () {
      return registryWrite.report(
        ethers.getAddress(subject),
        Number($("reportCategory").value),
        Number($("reportSeverity").value),
        evidenceHashOf(evidence),
        [$("handleX").value.trim(), $("handleTelegram").value.trim(), $("handleDiscord").value.trim(), $("handleWebsite").value.trim()]
      );
    }, statusEl, "Report filed.");
    if (tx) {
      $("reportForm").reset();
      if (currentProfile && currentProfile.address.toLowerCase() === subject.toLowerCase()) {
        renderProfile(currentProfile.address, currentProfile.displayName);
      }
      loadRecent();
    }
  });

  $("vouchForm").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    const statusEl = $("vouchStatus");
    const subject = $("vouchSubject").value.trim();
    const evidence = $("vouchEvidence").value.trim();
    if (!ethers.isAddress(subject)) { setStatus(statusEl, "Enter a valid subject wallet address.", "error"); return; }
    if (!evidence) { setStatus(statusEl, "Add evidence of a good interaction.", "error"); return; }
    const tx = await sendWrite(function () {
      return registryWrite.vouch(ethers.getAddress(subject), evidenceHashOf(evidence));
    }, statusEl, "Vouch recorded.");
    if (tx) {
      $("vouchForm").reset();
      loadRecent();
    }
  });

  $("claimBtn").addEventListener("click", async function () {
    const statusEl = $("claimStatus");
    const tx = await sendWrite(function () {
      return registryWrite.claimProfile();
    }, statusEl, "Profile claimed.");
    if (tx) loadRecent();
  });

  // Confirm / dispute / resolve buttons inside report cards (event delegation).
  $("reportsList").addEventListener("click", async function (ev) {
    const btn = ev.target.closest("button[data-action], button[data-submit]");
    if (!btn) return;
    const id = Number(btn.getAttribute("data-id"));
    const card = btn.closest(".report");
    if (btn.hasAttribute("data-action")) {
      const action = btn.getAttribute("data-action");
      if (action === "confirm") {
        const statusEl = card.querySelector('[data-status-for="' + id + '"]');
        const tx = await sendWrite(function () { return registryWrite.confirm(id); }, statusEl, "Confirmation recorded.");
        if (tx && currentProfile) renderProfile(currentProfile.address, currentProfile.displayName);
      } else {
        const form = card.querySelector('[data-form="' + action + '"][data-id="' + id + '"]');
        if (form) form.classList.toggle("hidden");
      }
      return;
    }
    if (btn.hasAttribute("data-submit")) {
      const kind = btn.getAttribute("data-submit");
      const form = card.querySelector('[data-form="' + kind + '"][data-id="' + id + '"]');
      const input = form ? form.querySelector("input") : null;
      const text = input ? input.value.trim() : "";
      const statusEl = card.querySelector('[data-status-for="' + id + '"]');
      if (!text) { setStatus(statusEl, "Add evidence first.", "error"); return; }
      const hash = evidenceHashOf(text);
      const tx = kind === "dispute"
        ? await sendWrite(function () { return registryWrite.dispute(id, hash); }, statusEl, "Dispute recorded.")
        : await sendWrite(function () { return registryWrite.resolve(id, hash); }, statusEl, "Report marked resolved.");
      if (tx) {
        if (currentProfile) renderProfile(currentProfile.address, currentProfile.displayName);
        loadRecent();
      }
    }
  });

  // Subject buttons in the recent feed load that profile.
  $("recentList").addEventListener("click", function (ev) {
    const btn = ev.target.closest("button[data-check-address]");
    if (!btn) return;
    const addr = btn.getAttribute("data-check-address");
    $("checkInput").value = addr;
    $("checkSection").scrollIntoView({ behavior: "smooth" });
    runCheck(addr);
  });

  loadRecent();
  if (location.hash && location.hash.indexOf("#profile-") === 0) {
    const addr = location.hash.slice(9);
    if (ethers.isAddress(addr)) {
      $("checkInput").value = addr;
      runCheck(addr);
    }
  }
}

document.addEventListener("DOMContentLoaded", init);
