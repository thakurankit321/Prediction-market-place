"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMarket = exports.getMarkets = void 0;
const markets_service_1 = require("./markets.service");
const service = new markets_service_1.MarketsService();
const getMarkets = async (req, res) => {
    try {
        const markets = await service.getAllMarkets();
        res.json(markets);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
};
exports.getMarkets = getMarkets;
const getMarket = async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const market = await service.getMarketById(id);
        if (!market) {
            return res.status(404).json({ error: 'Market not found' });
        }
        res.json(market);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
};
exports.getMarket = getMarket;
