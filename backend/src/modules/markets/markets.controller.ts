import { Request, Response } from 'express';
import { MarketsService } from './markets.service';

const service = new MarketsService();

export const getMarkets = async (req: Request, res: Response) => {
    try {
        const markets = await service.getAllMarkets();
        res.json(markets);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
};

export const getMarket = async (req: Request, res: Response) => {
    try {
        const id = parseInt(req.params.id as string);
        const market = await service.getMarketById(id);
        if (!market) {
            return res.status(404).json({ error: 'Market not found' });
        }
        res.json(market);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
};
