// Janus frontend config.
// Mainnet is LIVE as of 6 Dec 2026 02:30 WIB: JanusRegistry at
// 0xb3e200AD6F5d2Fd4ba0677DE29Db0ad73eCb7695 (tx 0xc1ff4b4b...f2e8).
// NOTE: app.js still reads/writes CONFIG.testnet only. The mainnet object
// below records the live registry; switching the app to mainnet reads/writes
// is a separate change (app.js) and has NOT been done yet.
window.AGENTWATCH_CONFIG = {
  // Product name. Used by the header, page title, meta
  // description, and footer. Renaming the product is a one-line change here.
  name: "Janus",
  networkName: "BSC Testnet",
  testnet: {
    chainId: 97,
    rpc: "https://data-seed-prebsc-1-s1.binance.org:8545",
    registry: "0x7d8145e34c67e0786CF657cc7574C27c67059f28",
  },
  // Mainnet registry, deployed 6 Dec 2026 02:30 WIB. See deployments/mainnet.json.
  mainnet: {
    chainId: 56,
    rpc: "https://bsc-dataseed.binance.org/",
    registry: "0xb3e200AD6F5d2Fd4ba0677DE29Db0ad73eCb7695",
  },
  // BSC mainnet public RPC, used ONLY to resolve a name.ai to its owner
  // address (ownerOf on the Agent ID registry). No writes go here.
  mainnetRpc: "https://bsc-dataseed.binance.org/",
  // SPACE ID Agent ID registry on BSC mainnet (ERC-721, non-transferable).
  agentIdRegistry: "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F",
};
