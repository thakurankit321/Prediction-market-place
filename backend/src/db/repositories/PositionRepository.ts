/**
 * Position Repository
 * 
 * Data access layer for positions table with:
 * - Upsert user positions
 * - Portfolio queries
 * - P&L calculations
 */

import { query, queryOne, queryMany } from '../connection';

// ============================================================================
// TYPES
// ============================================================================

export interface Position {
    id: number;
    user_id: number;
    market_id: number;
    outcome_index: number;
    shares: string;
    avg_entry_price: string;
    realized_profit: string;
    last_updated_at: Date;
}

export interface UpsertPositionInput {
    user_id: number;
    market_id: number;
    outcome_index: number;
    shares_delta: string;
    price: string;
}

// ============================================================================
// REPOSITORY
// ============================================================================

export class PositionRepository {
    /**
     * Find position by user, market, and outcome
     */
    static async findByUserMarketOutcome(
        userId: number,
        marketId: number,
        outcomeIndex: number
    ): Promise<Position | null> {
        return queryOne<Position>(
            `SELECT * FROM positions 
             WHERE user_id = $1 AND market_id = $2 AND outcome_index = $3`,
            [userId, marketId, outcomeIndex]
        );
    }

    /**
     * Upsert position (insert or update)
     */
    static async upsert(input: UpsertPositionInput): Promise<Position> {
        return queryOne<Position>(
            `INSERT INTO positions (user_id, market_id, outcome_index, shares, avg_entry_price, last_updated_at)
             VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
             ON CONFLICT (user_id, market_id, outcome_index)
             DO UPDATE SET
                 shares = positions.shares + EXCLUDED.shares,
                 avg_entry_price = (
                     (positions.shares * positions.avg_entry_price + EXCLUDED.shares * EXCLUDED.avg_entry_price) /
                     NULLIF(positions.shares + EXCLUDED.shares, 0)
                 ),
                 last_updated_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [
                input.user_id,
                input.market_id,
                input.outcome_index,
                input.shares_delta,
                input.price
            ]
        ) as Promise<Position>;
    }

    /**
     * Get all positions for a user
     */
    static async getUserPositions(userId: number): Promise<Position[]> {
        return queryMany<Position>(
            `SELECT * FROM positions 
             WHERE user_id = $1 AND shares > 0
             ORDER BY last_updated_at DESC`,
            [userId]
        );
    }

    /**
     * Get positions for a specific market
     */
    static async getMarketPositions(marketId: number): Promise<Position[]> {
        return queryMany<Position>(
            `SELECT * FROM positions 
             WHERE market_id = $1 AND shares > 0
             ORDER BY shares DESC`,
            [marketId]
        );
    }

    /**
     * Get user portfolio (with market details)
     */
    static async getUserPortfolio(userId: number): Promise<any[]> {
        return queryMany(
            `SELECT 
                p.*,
                m.title as market_title,
                m.contract_address,
                m.resolved,
                m.winning_outcome,
                m.outcome_reserves
             FROM positions p
             JOIN markets m ON p.market_id = m.id
             WHERE p.user_id = $1 AND p.shares > 0
             ORDER BY p.last_updated_at DESC`,
            [userId]
        );
    }

    /**
     * Update realized profit (when position is closed)
     */
    static async updateRealizedProfit(
        userId: number,
        marketId: number,
        outcomeIndex: number,
        profitDelta: string
    ): Promise<Position | null> {
        return queryOne<Position>(
            `UPDATE positions 
             SET realized_profit = realized_profit + $1,
                 last_updated_at = CURRENT_TIMESTAMP
             WHERE user_id = $2 AND market_id = $3 AND outcome_index = $4
             RETURNING *`,
            [profitDelta, userId, marketId, outcomeIndex]
        );
    }

    /**
     * Close position (set shares to 0)
     */
    static async closePosition(
        userId: number,
        marketId: number,
        outcomeIndex: number
    ): Promise<Position | null> {
        return queryOne<Position>(
            `UPDATE positions 
             SET shares = 0,
                 last_updated_at = CURRENT_TIMESTAMP
             WHERE user_id = $1 AND market_id = $2 AND outcome_index = $3
             RETURNING *`,
            [userId, marketId, outcomeIndex]
        );
    }

    /**
     * Get position count for user
     */
    static async getUserPositionCount(userId: number): Promise<number> {
        const result = await queryOne<{ count: string }>(
            'SELECT COUNT(*) as count FROM positions WHERE user_id = $1 AND shares > 0',
            [userId]
        );
        return parseInt(result?.count || '0', 10);
    }
}

export default PositionRepository;
