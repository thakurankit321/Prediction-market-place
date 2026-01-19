"use strict";
/**
 * Market Repository
 *
 * Data access layer for markets table with:
 * - Market queries with pagination
 * - Active/resolved market filtering
 * - Market statistics aggregation
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.MarketRepository = void 0;
const connection_1 = require("../connection");
// ============================================================================
// REPOSITORY
// ============================================================================
class MarketRepository {
    /**
     * Find market by ID
     */
    static async findById(id) {
        return (0, connection_1.queryOne)('SELECT * FROM markets WHERE id = $1', [id]);
    }
    /**
     * Find market by public ID
     */
    static async findByPublicId(publicId) {
        return (0, connection_1.queryOne)('SELECT * FROM markets WHERE public_id = $1', [publicId]);
    }
    /**
     * Find market by contract address
     */
    static async findByContractAddress(contractAddress) {
        return (0, connection_1.queryOne)('SELECT * FROM markets WHERE contract_address = $1', [contractAddress.toLowerCase()]);
    }
    /**
     * Find market by question ID
     */
    static async findByQuestionId(questionId) {
        return (0, connection_1.queryOne)('SELECT * FROM markets WHERE question_id = $1', [questionId.toLowerCase()]);
    }
    /**
     * Create a new market (idempotent - returns existing if contract address exists)
     */
    static async create(input) {
        const existing = await this.findByContractAddress(input.contract_address);
        if (existing) {
            return existing;
        }
        return (0, connection_1.queryOne)(`INSERT INTO markets (
                contract_address, question_id, factory_address, title, description,
                category, market_type, outcome_tokens, collateral_token,
                resolution_timestamp, outcome_reserves, total_liquidity
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
             RETURNING *`, [
            input.contract_address.toLowerCase(),
            input.question_id.toLowerCase(),
            input.factory_address.toLowerCase(),
            input.title,
            input.description || null,
            input.category || null,
            input.market_type || 'BINARY',
            JSON.stringify(input.outcome_tokens),
            input.collateral_token.toLowerCase(),
            input.resolution_timestamp,
            JSON.stringify(input.outcome_reserves || { "0": "0", "1": "0" }),
            input.total_liquidity || '0'
        ]);
    }
    /**
     * Update market reserves and liquidity
     */
    static async updateReserves(id, outcomeReserves, totalLiquidity) {
        return (0, connection_1.queryOne)(`UPDATE markets 
             SET outcome_reserves = $1,
                 total_liquidity = $2
             WHERE id = $3
             RETURNING *`, [JSON.stringify(outcomeReserves), totalLiquidity, id]);
    }
    /**
     * Resolve market
     */
    static async resolve(id, winningOutcome) {
        return (0, connection_1.queryOne)(`UPDATE markets 
             SET resolved = TRUE,
                 winning_outcome = $1,
                 resolved_at = CURRENT_TIMESTAMP
             WHERE id = $2
             RETURNING *`, [winningOutcome, id]);
    }
    /**
     * Get active markets (not resolved, not expired)
     */
    static async getActiveMarkets(limit = 50, offset = 0) {
        return (0, connection_1.queryMany)(`SELECT * FROM markets 
             WHERE resolved = FALSE 
               AND resolution_timestamp > CURRENT_TIMESTAMP
             ORDER BY total_volume DESC
             LIMIT $1 OFFSET $2`, [limit, offset]);
    }
    /**
     * Get resolved markets
     */
    static async getResolvedMarkets(limit = 50, offset = 0) {
        return (0, connection_1.queryMany)(`SELECT * FROM markets 
             WHERE resolved = TRUE
             ORDER BY resolved_at DESC
             LIMIT $1 OFFSET $2`, [limit, offset]);
    }
    /**
     * Get markets by category
     */
    static async getMarketsByCategory(category, limit = 50, offset = 0) {
        return (0, connection_1.queryMany)(`SELECT * FROM markets 
             WHERE category = $1
             ORDER BY total_volume DESC
             LIMIT $2 OFFSET $3`, [category, limit, offset]);
    }
    /**
     * Get trending markets (highest volume in last 24h)
     */
    static async getTrendingMarkets(limit = 10) {
        return (0, connection_1.queryMany)(`SELECT m.* 
             FROM markets m
             WHERE m.resolved = FALSE
               AND m.created_at > CURRENT_TIMESTAMP - INTERVAL '7 days'
             ORDER BY m.total_volume DESC
             LIMIT $1`, [limit]);
    }
    /**
     * Search markets by title
     */
    static async searchMarkets(searchTerm, limit = 50, offset = 0) {
        return (0, connection_1.queryMany)(`SELECT * FROM markets 
             WHERE title ILIKE $1
             ORDER BY total_volume DESC
             LIMIT $2 OFFSET $3`, [`%${searchTerm}%`, limit, offset]);
    }
    /**
     * Get market count
     */
    static async count(resolved) {
        let sql = 'SELECT COUNT(*) as count FROM markets';
        const params = [];
        if (resolved !== undefined) {
            sql += ' WHERE resolved = $1';
            params.push(resolved);
        }
        const result = await (0, connection_1.queryOne)(sql, params);
        return parseInt(result?.count || '0', 10);
    }
    /**
     * Get market statistics
     */
    static async getStatistics(marketId) {
        return (0, connection_1.queryOne)(`SELECT * FROM view_market_stats WHERE market_id = $1`, [marketId]);
    }
}
exports.MarketRepository = MarketRepository;
exports.default = MarketRepository;
