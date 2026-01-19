import { Request, Response } from 'express';
import { blockchainService } from '../blockchain/blockchain.service';

export const resolveMarket = async (req: Request, res: Response) => {
    try {
        const { marketId, outcome } = req.body;

        if (marketId === undefined || outcome === undefined) {
            return res.status(400).json({ error: 'marketId and outcome are required' });
        }

        const txHash = await blockchainService.resolveMarket(marketId, outcome);

        // Optionally update local DB status here if skipping the listener part for now
        // await marketsService.updateStatus(marketId, 'RESOLVED');

        res.json({ success: true, txHash });
    } catch (error: any) {
        console.error("Admin resolve error:", error);
        res.status(500).json({ error: error.message || 'Failed to resolve market' });
    }
};
