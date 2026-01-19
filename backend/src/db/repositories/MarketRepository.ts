/**
 * Market Repository
 * 
 * Data access layer for markets table with:
 * - Market queries with pagination
 * - Active/resolved market filtering
 * - Market statistics aggregation
 */

import { query, queryOne, queryMany } from '../connection';

// ============================================================================
// TYPES
// ============================================================================

export interface Market {
    id: number;
    public_id: string;
    contract_address: string;
    question_id: string;
    factory_address: string;
    title: string;
    description: string | null;
    category: string | null;
    market_type: string;
    outcome_tokens: any;
    collateral_token: string;
    resolution_timestamp: Date;
    resolved: boolean;
    winning_outcome: number | null;
    resolved_at: Date | null;
    total_volume: string;
    total_liquidity: string;
    outcome_reserves: any;
    created_at: Date;
    updated_at: Date;
}

export interface CreateMarketInput {
    contract_address: string;
    question_id: string;
    factory_address: string;
    title: string;
    description?: string;
    category?: string;
    market_type?: string;
    outcome_tokens: any;
    collateral_token: string;
    resolution_timestamp: Date;
    outcome_reserves?: any;
    total_liquidity?: string;
}

// ============================================================================
// REPOSITORY
// ============================================================================

export class MarketRepository {
    /**
     * Find market by ID
     */
    static async findById(id: number): Promise<Market | null> {
        return queryOne<Market>(
            'SELECT * FROM markets WHERE id = $1',
            [id]
        );
    }

    /**
     * Find market by public ID
     */
    static async findByPublicId(publicId: string): Promise<Market | null> {
        return queryOne<Market>(
            'SELECT * FROM markets WHERE public_id = $1',
            [publicId]
        );
    }

    /**
     * Find market by contract address
     */
    static async findByContractAddress(contractAddress: string): Promise<Market | null> {
        return queryOne<Market>(
            'SELECT * FROM markets WHERE contract_address = $1',
            [contractAddress.toLowerCase()]
        );
    }

    /**
     * Find market by question ID
     */
    static async findByQuestionId(questionId: string): Promise<Market | null> {
        return queryOne<Market>(
            'SELECT * FROM markets WHERE question_id = $1',
            [questionId.toLowerCase()]
        );
    }

    /**
     * Create a new market (idempotent - returns existing if contract address exists)
     */
    static async create(input: CreateMarketInput): Promise<Market> {
        const existing = await this.findByContractAddress(input.contract_address);
        if (existing) {
            return existing;
        }

        return queryOne<Market>(
            `INSERT INTO markets (
                contract_address, question_id, factory_address, title, description,
                category, market_type, outcome_tokens, collateral_token,
                resolution_timestamp, outcome_reserves, total_liquidity
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
             RETURNING *`,
            [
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
            ]
        ) as Promise<Market>;
    }

    /**
     * Update market reserves and liquidity
     */
    static async updateReserves(
        id: number,
        outcomeReserves: any,
        totalLiquidity: string
    ): Promise<Market | null> {
        return queryOne<Market>(
            `UPDATE markets 
             SET outcome_reserves = $1,
                 total_liquidity = $2
             WHERE id = $3
             RETURNING *`,
            [JSON.stringify(outcomeReserves), totalLiquidity, id]
        );
    }

    /**
     * Resolve market
     */
    static async resolve(id: number, winningOutcome: number): Promise<Market | null> {
        return queryOne<Market>(
            `UPDATE markets 
             SET resolved = TRUE,
                 winning_outcome = $1,
                 resolved_at = CURRENT_TIMESTAMP
             WHERE id = $2
             RETURNING *`,
            [winningOutcome, id]
        );
    }

    /**
     * Update market volume
     */
    static async updateVolume(id: number, volumeDelta: string): Promise<void> {
        await query(
            `UPDATE markets 
             SET total_volume = total_volume + $1
             WHERE id = $2`,
            [volumeDelta, id]
        );
    }

    /**
     * Get active markets (not resolved, not expired)
     */
    static async getActiveMarkets(limit: number = 50, offset: number = 0): Promise<Market[]> {
        return queryMany<Market>(
            `SELECT * FROM markets 
             WHERE resolved = FALSE 
               AND resolution_timestamp > CURRENT_TIMESTAMP
             ORDER BY total_volume DESC
             LIMIT $1 OFFSET $2`,
            [limit, offset]
        );
    }

    /**
     * Get resolved markets
     */
    static async getResolvedMarkets(limit: number = 50, offset: number = 0): Promise<Market[]> {
        return queryMany<Market>(
            `SELECT * FROM markets 
             WHERE resolved = TRUE
             ORDER BY resolved_at DESC
             LIMIT $1 OFFSET $2`,
            [limit, offset]
        );
    }

    /**
     * Get markets by category
     */
    static async getMarketsByCategory(
        category: string,
        limit: number = 50,
        offset: number = 0
    ): Promise<Market[]> {
        return queryMany<Market>(
            `SELECT * FROM markets 
             WHERE category = $1
             ORDER BY total_volume DESC
             LIMIT $2 OFFSET $3`,
            [category, limit, offset]
        );
    }

    /**
     * Get trending markets (highest volume in last 24h)
     */
    static async getTrendingMarkets(limit: number = 10): Promise<Market[]> {
        return queryMany<Market>(
            `SELECT m.* 
             FROM markets m
             WHERE m.resolved = FALSE
               AND m.created_at > CURRENT_TIMESTAMP - INTERVAL '7 days'
             ORDER BY m.total_volume DESC
             LIMIT $1`,
            [limit]
        );
    }

    /**
     * Search markets by title
     */
    static async searchMarkets(
        searchTerm: string,
        limit: number = 50,
        offset: number = 0
    ): Promise<Market[]> {
        return queryMany<Market>(
            `SELECT * FROM markets 
             WHERE title ILIKE $1
             ORDER BY total_volume DESC
             LIMIT $2 OFFSET $3`,
            [`%${searchTerm}%`, limit, offset]
        );
    }

    /**
     * Get market count
     */
    static async count(resolved?: boolean): Promise<number> {
        let sql = 'SELECT COUNT(*) as count FROM markets';
        const params: any[] = [];

        if (resolved !== undefined) {
            sql += ' WHERE resolved = $1';
            params.push(resolved);
        }

        const result = await queryOne<{ count: string }>(sql, params);
        return parseInt(result?.count || '0', 10);
    }

    /**
     * Get market statistics
     */
    static async getStatistics(marketId: number): Promise<any> {
        return queryOne(
            `SELECT * FROM view_market_stats WHERE market_id = $1`,
            [marketId]
        );
    }
}

export default MarketRepository;
