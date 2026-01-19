"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const dotenv_1 = __importDefault(require("dotenv"));
const db_1 = require("./db");
const markets_controller_1 = require("./modules/markets/markets.controller");
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3001;
// Middleware
app.use((0, cors_1.default)());
app.use((0, helmet_1.default)());
app.use(express_1.default.json());
// Routes
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
// Markets Routes
app.get('/api/markets', markets_controller_1.getMarkets);
app.get('/api/markets/:id', markets_controller_1.getMarket);
// Start Server
const start = async () => {
    await (0, db_1.initDb)();
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
};
if (require.main === module) {
    start();
}
exports.default = app;
