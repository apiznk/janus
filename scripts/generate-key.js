// Generates a FRESH throwaway keypair for BSC TESTNET only and stores it in
// .env (gitignored). Never use this key on mainnet, never fund it with real
// funds, never reuse it for anything else. The address is printed so it can
// be funded from the public BSC testnet faucet.
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const envPath = path.join(__dirname, "..", ".env");
let existing = "";
if (fs.existsSync(envPath)) existing = fs.readFileSync(envPath, "utf8");
if (/^TESTNET_PRIVATE_KEY=/m.test(existing)) {
  console.log("TESTNET_PRIVATE_KEY already set in .env — not overwriting.");
  process.exit(0);
}

const wallet = ethers.Wallet.createRandom();
const line = `TESTNET_PRIVATE_KEY=${wallet.privateKey}\n`;
fs.appendFileSync(envPath, line);
console.log("Fresh throwaway testnet keypair generated.");
console.log("Address (fund this from the BSC testnet faucet):", wallet.address);
console.log("Private key stored in .env (gitignored). Do NOT share it.");
