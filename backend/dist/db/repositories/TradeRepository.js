"use strict";
/**
 * Trade Repository
 *
 * Data access layer for trades table with:
 * - Idempotent trade insertion (via tx_hash check)
 * - User trade history
 * - Market trade history
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TradeRepository = void 0;
const connection_1 = require("../connection");
// ============================================================================
// REPOSITORY
// ============================================================================
class TradeRepository {
    /**
     * Create a new trade (idempotent - checks tx_hash)
     */
    static async create(input) {
        // Check if trade already exists
        const existing = await this.findByTxHash(input.tx_hash);
        if (existing) {
            return existing;
        }
        return (0, connection_1.queryOne)(`INSERT INTO trades (
                user_id, market_id, outcome_index, trade_type,
                collateral_amount, shares_amount, price, fee_amount,
                tx_hash, block_number, block_timestamp
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
             RETURNING *`, [
            input.user_id,
            input.market_id,
            input.outcome_index,
            input.trade_type,
            input.collateral_amount,
            input.shares_amount,
            input.price,
            input.fee_amount,
            input.tx_hash.toLowerCase(),
            input.block_number,
            input.block_timestamp
        ]);
    }
    /**
     * Find trade by transaction hash
     */
    static async findByTxHash(txHash) {
        return (0, connection_1.queryOne)('SELECT * FROM trades WHERE tx_hash = $1', [txHash.toLowerCase()]);
    }
    /**
     * Get user trade history
     */
    static async getUserTrades(userId, limit = 50, offset = 0) {
        return (0, connection_1.queryMany)(`SELECT * FROM trades 
             WHERE user_id = $1
             ORDER BY block_timestamp DESC
             LIMIT $2 OFFSET $3`, [userId, limit, offset]);
    }
    /**
     * Get market trade history
     */
    static async getMarketTrades(marketId, limit = 50, offset = 0) {
        return (0, connection_1.queryMany)(`SELECT * FROM trades 
             WHERE market_id = $1
             ORDER BY block_timestamp DESC
             LIMIT $2 OFFSET $3`, [marketId, limit, offset]);
    }
    /**
     * Get recent trades across all markets
     */
    static async getRecentTrades(limit = 50) {
        return (0, connection_1.queryMany)(`SELECT * FROM trades 
             ORDER BY block_timestamp DESC
             LIMIT $1`, [limit]);
    }
    /**
     * Get user trades for specific market
     */
    static async getUserMarketTrades(userId, marketId) {
        return (0, connection_1.queryMany)(`SELECT * FROM trades 
             WHERE user_id = $1 AND market_id = $2
             ORDER BY block_timestamp DESC`, [userId, marketId]);
    }
    /**
     * Get trade volume for user
     */
    static async getUserVolume(userId) {
        const result = await (0, connection_1.queryOne)(`SELECT COALESCE(SUM(collateral_amount), 0) as total_volume
             FROM trades 
             WHERE user_id = $1`, [userId]);
        return result?.total_volume || '0';
    }
    /**
     * Get trade volume for market
     */
    static async getMarketVolume(marketId) {
        const result = await (0, connection_1.queryOne)(`SELECT COALESCE(SUM(collateral_amount), 0) as total_volume
             FROM trades 
             WHERE market_id = $1`, [marketId]);
        return result?.total_volume || '0';
    }
    /**
     * Get trade count
     */
    static async count(userId, marketId) {
        let sql = 'SELECT COUNT(*) as count FROM trades';
        const params = [];
        const conditions = [];
        if (userId !== undefined) {
            conditions.push(`user_id = $${params.length + 1}`);
            params.push(userId);
        }
        if (marketId !== undefined) {
            conditions.push(`market_id = $${params.length + 1}`);
            params.push(marketId);
        }
        if (conditions.length > 0) {
            sql += ' WHERE ' + conditions.join(' AND ');
        }
        const result = await (0, connection_1.queryOne)(sql, params);
        return parseInt(result?.count || '0', 10);
    }
}
exports.TradeRepository = TradeRepository;
exports.default = TradeRepository;
