// Deploys AgentWatchRegistry to BSC testnet (chain 97) behind a MockAgentID,
// because the real SPACE ID Agent ID registry does not exist on testnet.
// TESTNET ONLY. Uses TESTNET_PRIVATE_KEY from .env (fresh throwaway keypair).
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployer:", deployer.address);
  console.log("Balance:", hre.ethers.formatEther(await hre.ethers.provider.getBalance(deployer.address)), "tBNB");

  const MockAgentID = await hre.ethers.getContractFactory("MockAgentID");
  const mockId = await MockAgentID.deploy();
  await mockId.waitForDeployment();
  const mockAddr = await mockId.getAddress();
  const mockReceipt = await mockId.deploymentTransaction().wait();
  console.log("MockAgentID deployed:", mockAddr, "| tx:", mockId.deploymentTransaction().hash, "| gas used:", mockReceipt.gasUsed.toString());

  const giveTx = await mockId.give(deployer.address);
  const giveReceipt = await giveTx.wait();
  console.log("Deployer given a mock Agent ID. balanceOf:", await mockId.balanceOf(deployer.address), "| give() gas used:", giveReceipt.gasUsed.toString());

  const Registry = await hre.ethers.getContractFactory("AgentWatchRegistry");
  const registry = await Registry.deploy(mockAddr);
  await registry.waitForDeployment();
  const registryAddr = await registry.getAddress();
  const regReceipt = await registry.deploymentTransaction().wait();
  console.log("AgentWatchRegistry deployed:", registryAddr, "| tx:", registry.deploymentTransaction().hash, "| gas used:", regReceipt.gasUsed.toString());
  console.log("Registry agentId():", await registry.agentId());
  console.log("Score of deployer (fresh):", await registry.getScore(deployer.address));

  const outDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(outDir, { recursive: true });
  const out = {
    network: "bsctestnet",
    chainId: 97,
    mockAgentId: mockAddr,
    mockAgentIdTx: mockId.deploymentTransaction().hash,
    registry: registryAddr,
    registryTx: registry.deploymentTransaction().hash,
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(outDir, "bsctestnet.json"), JSON.stringify(out, null, 2));
  console.log("Deployment info written to deployments/bsctestnet.json");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
