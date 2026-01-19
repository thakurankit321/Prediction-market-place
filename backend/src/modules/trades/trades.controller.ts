import { Request, Response } from 'express';
import { TradesService } from './trades.service';

const service = new TradesService();

export const getRecentTrades = async (req: Request, res: Response) => {
    try {
        const limit = parseInt(req.query.limit as string) || 50;
        const trades = await service.getRecentTrades(limit);
        res.json(trades);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
};

export const getMarketTrades = async (req: Request, res: Response) => {
    try {
        const marketId = parseInt(req.params.marketId as string);
        const limit = parseInt(req.query.limit as string) || 50;
        const trades = await service.getMarketTrades(marketId, limit);
        res.json(trades);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
};

export const placeTrade = async (req: Request, res: Response) => {
    try {
        const trade = await service.placeTrade(req.body);
        res.status(201).json(trade);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
};
