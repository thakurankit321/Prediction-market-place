"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MarketsService = void 0;
const db_1 = __importDefault(require("../../db"));
class MarketsService {
    async getAllMarkets() {
        const res = await db_1.default.query(`SELECT * FROM markets ORDER BY created_at DESC LIMIT 50`);
        return res.rows;
    }
    async getMarketById(id) {
        const res = await db_1.default.query(`SELECT * FROM markets WHERE id = $1`, [id]);
        return res.rows[0];
    }
    async createMarket(data) {
        const { questionId, contractAddress, title, description, resolutionTimestamp, outcomeTokens } = data;
        const res = await db_1.default.query(`INSERT INTO markets (question_id, contract_address, title, description, resolution_timestamp, outcome_tokens)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`, [questionId, contractAddress, title, description, resolutionTimestamp, JSON.stringify(outcomeTokens)]);
        return res.rows[0];
    }
}
exports.MarketsService = MarketsService;
