const hre = require("hardhat");

async function main() {
    const [deployer] = await hre.ethers.getSigners();
    console.log("Deploying contracts with the account:", deployer.address);

    const predictionMarket = await hre.ethers.deployContract("PredictionMarket");

    await predictionMarket.waitForDeployment();

    console.log("PredictionMarket deployed to:", await predictionMarket.getAddress());

    // Save address to a file or output it for the backend to read?
    // For now, just logging is enough, user can copy it to .env
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
