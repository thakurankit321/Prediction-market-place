import { Request, Response } from 'express';
import { UsersService } from './users.service';

const service = new UsersService();

export const getUserPortfolio = async (req: Request, res: Response) => {
    try {
        const userId = parseInt(req.params.id as string);
        const portfolio = await service.getUserPortfolio(userId);
        res.json(portfolio);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
};
