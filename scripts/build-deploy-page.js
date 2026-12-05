// Builds frontend/deploy.html from frontend/deploy.template.html by embedding
// the freshly compiled JanusRegistry ABI + creation bytecode.
// Re-run after every recompile so the deploy page always matches the code.
//
// Run: node scripts/build-deploy-page.js
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const artifactPath = path.join(root, "artifacts/contracts/JanusRegistry.sol/JanusRegistry.json");
const templatePath = path.join(root, "frontend/deploy.template.html");
const outPath = path.join(root, "frontend/deploy.html");

const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
if (!Array.isArray(artifact.abi) || artifact.abi.length === 0) {
  throw new Error("artifact has no ABI: " + artifactPath);
}
if (typeof artifact.bytecode !== "string" || !artifact.bytecode.startsWith("0x")) {
  throw new Error("artifact has no creation bytecode: " + artifactPath);
}
const bytecodeBytes = (artifact.bytecode.length - 2) / 2;
if (!Number.isInteger(bytecodeBytes) || bytecodeBytes === 0) {
  throw new Error("creation bytecode has an odd length, refusing to build");
}

let html = fs.readFileSync(templatePath, "utf8");
html = html
  .replace("__JANUS_ABI_JSON__", JSON.stringify(artifact.abi))
  .replace("__JANUS_BYTECODE__", artifact.bytecode)
  .replace("__BYTECODE_BYTES__", String(bytecodeBytes));

for (const marker of ["__JANUS_ABI_JSON__", "__JANUS_BYTECODE__", "__BYTECODE_BYTES__"]) {
  if (html.includes(marker)) throw new Error("placeholder not replaced: " + marker);
}
if (!html.includes(artifact.bytecode)) throw new Error("bytecode missing from output");
if (!html.includes('"JanusRegistry"') && !html.includes("JanusRegistry")) {
  throw new Error("page does not mention JanusRegistry");
}

fs.writeFileSync(outPath, html);
console.log(`deploy.html written: ${html.length} bytes`);
console.log(`ABI entries: ${artifact.abi.length}, creation bytecode: ${bytecodeBytes} bytes`);
