import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { initDb } from './db';
import { getMarkets, getMarket } from './modules/markets/markets.controller';
import { getUserPortfolio } from './modules/users/users.controller';
import { getRecentTrades, placeTrade } from './modules/trades/trades.controller';
import adminRoutes from './routes/admin.routes';
import { IndexerService } from './modules/indexer/indexer.service';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(helmet());
app.use(express.json());

// Routes
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Markets Routes
app.get('/api/markets', getMarkets);
app.get('/api/markets/:id', getMarket);

// User Routes
app.get('/api/users/:id/portfolio', getUserPortfolio);

// Activity Routes
app.get('/api/activity', getRecentTrades);
app.post('/api/trades', placeTrade);

// Admin Routes
app.use('/api/admin', adminRoutes);

// Start Server
const start = async () => {
    await initDb();

    // Start Indexer Service (optional - requires blockchain configuration)
    try {
        const indexer = new IndexerService();
        indexer.start().catch(err => console.error('Indexer failed to start:', err));
        console.log('Indexer service started');
    } catch (err: any) {
        console.warn('Indexer service not started:', err.message);
        console.warn('To enable blockchain indexing, configure RPC_URL and CONTRACT_ADDRESS in .env');
    }

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
};

if (require.main === module) {
    start();
}

export default app;
