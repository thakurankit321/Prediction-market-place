import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';

const router = Router();
const adminController = new AdminController();

/**
 * POST /admin/resolve
 * Body: { marketId: number, outcome: number }
 * Resolves a market on-chain using admin private key
 */
router.post('/resolve', (req, res) => adminController.resolveMarket(req, res));

/**
 * POST /admin/create-market
 * Body: { title: string, duration: number }
 * Creates a market on-chain
 */
router.post('/create-market', (req, res) => adminController.createMarket(req, res));

export default router;
