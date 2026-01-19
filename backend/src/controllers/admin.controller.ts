import { Request, Response } from 'express';
import { ethers } from 'ethers';
import PredictionMarketABI from '../contracts/PredictionMarket.json';

const RPC_URL = process.env.RPC_URL || 'https://polygon-rpc.com';
const ADMIN_PRIVATE_KEY = process.env.ADMIN_PRIVATE_KEY || '';
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS || '';

export class AdminController {
    private provider: ethers.JsonRpcProvider;
    private wallet: ethers.Wallet | null = null;
    private contract: ethers.Contract | null = null;

    constructor() {
        this.provider = new ethers.JsonRpcProvider(RPC_URL);
    }

    private initializeWallet() {
        if (!ADMIN_PRIVATE_KEY || ADMIN_PRIVATE_KEY.length < 10) {
            throw new Error('ADMIN_PRIVATE_KEY not configured. Please set it in .env file.');
        }
        if (!CONTRACT_ADDRESS || CONTRACT_ADDRESS.length < 10) {
            throw new Error('CONTRACT_ADDRESS not configured. Please set it in .env file.');
        }
        if (!this.wallet) {
            this.wallet = new ethers.Wallet(ADMIN_PRIVATE_KEY, this.provider);
            this.contract = new ethers.Contract(CONTRACT_ADDRESS, PredictionMarketABI.abi, this.wallet);
        }
    }

    async resolveMarket(req: Request, res: Response) {
        try {
            this.initializeWallet();

            const { marketId, outcome } = req.body;

            if (marketId === undefined || outcome === undefined) {
                return res.status(400).json({ error: 'marketId and outcome are required' });
            }

            if (outcome !== 0 && outcome !== 1) {
                return res.status(400).json({ error: 'outcome must be 0 (No) or 1 (Yes)' });
            }

            console.log(`Admin resolving market ${marketId} with outcome ${outcome}...`);

            // Call resolveMarket on-chain
            const tx = await this.contract!.resolveMarket(marketId, outcome);
            console.log(`Transaction sent: ${tx.hash}`);

            // Wait for confirmation
            const receipt = await tx.wait();
            console.log(`Transaction confirmed in block ${receipt.blockNumber}`);

            return res.json({
                success: true,
                txHash: tx.hash,
                blockNumber: receipt.blockNumber,
                marketId,
                outcome
            });
        } catch (error: any) {
            console.error('Error resolving market:', error);
            return res.status(500).json({
                error: 'Failed to resolve market',
                details: error.message
            });
        }
    }

    async createMarket(req: Request, res: Response) {
        try {
            this.initializeWallet();

            const { title, duration } = req.body;

            if (!title || !duration) {
                return res.status(400).json({ error: 'title and duration are required' });
            }

            console.log(`Admin creating market: ${title} with duration ${duration}s...`);

            // Call createMarket on-chain
            const tx = await this.contract!.createMarket(title, duration);
            console.log(`Transaction sent: ${tx.hash}`);

            // Wait for confirmation
            const receipt = await tx.wait();
            console.log(`Transaction confirmed in block ${receipt.blockNumber}`);

            // Extract marketId from event logs
            const event = receipt.logs
                .map((log: any) => {
                    try {
                        return this.contract!.interface.parseLog(log);
                    } catch {
                        return null;
                    }
                })
                .find((e: any) => e && e.name === 'MarketCreated');

            const marketId = event ? event.args.id.toString() : null;

            return res.json({
                success: true,
                txHash: tx.hash,
                blockNumber: receipt.blockNumber,
                marketId,
                title,
                duration
            });
        } catch (error: any) {
            console.error('Error creating market:', error);
            return res.status(500).json({
                error: 'Failed to create market',
                details: error.message
            });
        }
    }
}

