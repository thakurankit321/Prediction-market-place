/**
 * Trade Repository
 * 
 * Data access layer for trades table with:
 * - Idempotent trade insertion (via tx_hash check)
 * - User trade history
 * - Market trade history
 */

import { query, queryOne, queryMany } from '../connection';

// ============================================================================
// TYPES
// ============================================================================

export interface Trade {
    id: number;
    public_id: string;
    user_id: number;
    market_id: number;
    outcome_index: number;
    trade_type: string;
    collateral_amount: string;
    shares_amount: string;
    price: string;
    fee_amount: string;
    tx_hash: string;
    log_index: number;
    block_number: number;
    block_timestamp: Date;
    created_at: Date;
}

export interface CreateTradeInput {
    user_id: number;
    market_id: number;
    outcome_index: number;
    trade_type: 'BUY' | 'SELL';
    collateral_amount: string;
    shares_amount: string;
    price: string;
    fee_amount: string;
    tx_hash: string;
    log_index: number;
    block_number: number;
    block_timestamp: Date;
}

// ============================================================================
// REPOSITORY
// ============================================================================

export class TradeRepository {
    /**
     * Create a new trade (idempotent - checks tx_hash)
     */
    static async create(input: CreateTradeInput): Promise<Trade> {
        // Check if trade already exists
        const existing = await this.findByTxHash(input.tx_hash);
        if (existing) {
            return existing;
        }

        return queryOne<Trade>(
            `INSERT INTO trades (
                user_id, market_id, outcome_index, trade_type,
                collateral_amount, shares_amount, price, fee_amount,
                tx_hash, log_index, block_number, block_timestamp
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
             RETURNING *`,
            [
                input.user_id,
                input.market_id,
                input.outcome_index,
                input.trade_type,
                input.collateral_amount,
                input.shares_amount,
                input.price,
                input.fee_amount,
                input.tx_hash.toLowerCase(),
                input.log_index,
                input.block_number,
                input.block_timestamp
            ]
        ) as Promise<Trade>;
    }

    /**
     * Find trade by transaction hash
     */
    static async findByTxHash(txHash: string): Promise<Trade | null> {
        return queryOne<Trade>(
            'SELECT * FROM trades WHERE tx_hash = $1',
            [txHash.toLowerCase()]
        );
    }

    /**
     * Get user trade history
     */
    static async getUserTrades(
        userId: number,
        limit: number = 50,
        offset: number = 0
    ): Promise<Trade[]> {
        return queryMany<Trade>(
            `SELECT * FROM trades 
             WHERE user_id = $1
             ORDER BY block_timestamp DESC
             LIMIT $2 OFFSET $3`,
            [userId, limit, offset]
        );
    }

    /**
     * Get market trade history
     */
    static async getMarketTrades(
        marketId: number,
        limit: number = 50,
        offset: number = 0
    ): Promise<Trade[]> {
        return queryMany<Trade>(
            `SELECT * FROM trades 
             WHERE market_id = $1
             ORDER BY block_timestamp DESC
             LIMIT $2 OFFSET $3`,
            [marketId, limit, offset]
        );
    }

    /**
     * Get recent trades across all markets
     */
    static async getRecentTrades(limit: number = 50): Promise<any[]> {
        return queryMany(
            `SELECT t.*, m.title as market_title 
             FROM trades t
             JOIN markets m ON t.market_id = m.id
             ORDER BY t.block_timestamp DESC
             LIMIT $1`,
            [limit]
        );
    }

    /**
     * Get user trades for specific market
     */
    static async getUserMarketTrades(
        userId: number,
        marketId: number
    ): Promise<Trade[]> {
        return queryMany<Trade>(
            `SELECT * FROM trades 
             WHERE user_id = $1 AND market_id = $2
             ORDER BY block_timestamp DESC`,
            [userId, marketId]
        );
    }

    /**
     * Get trade volume for user
     */
    static async getUserVolume(userId: number): Promise<string> {
        const result = await queryOne<{ total_volume: string }>(
            `SELECT COALESCE(SUM(collateral_amount), 0) as total_volume
             FROM trades 
             WHERE user_id = $1`,
            [userId]
        );
        return result?.total_volume || '0';
    }

    /**
     * Get trade volume for market
     */
    static async getMarketVolume(marketId: number): Promise<string> {
        const result = await queryOne<{ total_volume: string }>(
            `SELECT COALESCE(SUM(collateral_amount), 0) as total_volume
             FROM trades 
             WHERE market_id = $1`,
            [marketId]
        );
        return result?.total_volume || '0';
    }

    /**
     * Get trade count
     */
    static async count(userId?: number, marketId?: number): Promise<number> {
        let sql = 'SELECT COUNT(*) as count FROM trades';
        const params: any[] = [];
        const conditions: string[] = [];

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

        const result = await queryOne<{ count: string }>(sql, params);
        return parseInt(result?.count || '0', 10);
    }
}

export default TradeRepository;
