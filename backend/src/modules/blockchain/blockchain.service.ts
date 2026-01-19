import { ethers } from 'ethers';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const ABI_PATH = path.join(__dirname, 'abi.json');
const ABI = JSON.parse(fs.readFileSync(ABI_PATH, 'utf-8'));

export class BlockchainService {
    private provider: ethers.JsonRpcProvider;
    private wallet: ethers.Wallet | null = null;
    private contract: ethers.Contract;
    private contractAddress: string;

    constructor() {
        // Default to Polygon Amoy Testnet or Localhost
        const rpcUrl = process.env.POLYGON_RPC || 'http://127.0.0.1:8545';
        this.provider = new ethers.JsonRpcProvider(rpcUrl);

        this.contractAddress = process.env.CONTRACT_ADDRESS || '';

        if (!this.contractAddress) {
            console.warn("⚠️ CONTRACT_ADDRESS not set in .env. Blockchain service features will fail.");
        }

        if (process.env.PRIVATE_KEY) {
            this.wallet = new ethers.Wallet(process.env.PRIVATE_KEY, this.provider);
            this.contract = new ethers.Contract(this.contractAddress, ABI, this.wallet);
            console.log("Blockchain Service initialized with Admin Wallet.");
        } else {
            this.contract = new ethers.Contract(this.contractAddress, ABI, this.provider);
            console.warn("⚠️ PRIVATE_KEY not set. Blockchain service is Read-Only.");
        }
    }

    async resolveMarket(marketId: number, outcome: number) {
        if (!this.wallet) {
            throw new Error("Admin wallet not configured. Cannot resolve market.");
        }

        console.log(`Resolving market ${marketId} with outcome ${outcome} on-chain...`);
        try {
            const tx = await this.contract.resolveMarket(marketId, outcome);
            console.log(`Transaction sent: ${tx.hash}`);
            await tx.wait();
            console.log(`Market ${marketId} resolved successfully.`);
            return tx.hash;
        } catch (error) {
            console.error("Error resolving market on-chain:", error);
            throw error;
        }
    }

    async getMarketData(marketId: number) {
        try {
            const data = await this.contract.markets(marketId);
            return {
                id: Number(data.id),
                title: data.title,
                endTime: Number(data.endTime),
                resolved: data.resolved,
                outcome: Number(data.outcome),
                poolYes: ethers.formatEther(data.poolYes),
                poolNo: ethers.formatEther(data.poolNo)
            };
        } catch (error) {
            console.error(`Error fetching market ${marketId}:`, error);
            return null;
        }
    }
}

export const blockchainService = new BlockchainService();
