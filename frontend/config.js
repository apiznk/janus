// Janus frontend config.
// Testnet is live. Mainnet is NOT deployed yet: MAINNET stays null until a
// real mainnet deploy exists. Nothing in the app may use a mainnet registry
// address until this file is updated after a verified mainnet deploy.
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
  // Set after mainnet deploy. Keep null until then.
  mainnet: null,
  // BSC mainnet public RPC, used ONLY to resolve a name.ai to its owner
  // address (ownerOf on the Agent ID registry). No writes go here.
  mainnetRpc: "https://bsc-dataseed.binance.org/",
  // SPACE ID Agent ID registry on BSC mainnet (ERC-721, non-transferable).
  agentIdRegistry: "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F",
};
