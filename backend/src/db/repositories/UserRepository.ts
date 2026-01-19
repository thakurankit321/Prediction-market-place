/**
 * User Repository
 * 
 * Data access layer for users table with:
 * - CRUD operations
 * - Parameterized queries (SQL injection protection)
 * - Transaction support
 */

import { query, queryOne, queryMany, withTransaction } from '../connection';
import { PoolClient } from 'pg';

// ============================================================================
// TYPES
// ============================================================================

export interface User {
    id: number;
    public_id: string;
    wallet_address: string;
    username: string | null;
    email: string | null;
    total_volume: string;
    total_profit: string;
    created_at: Date;
    updated_at: Date;
}

export interface CreateUserInput {
    wallet_address: string;
    username?: string;
    email?: string;
}

export interface UpdateUserInput {
    username?: string;
    email?: string;
}

// ============================================================================
// REPOSITORY
// ============================================================================

export class UserRepository {
    /**
     * Find user by ID
     */
    static async findById(id: number): Promise<User | null> {
        return queryOne<User>(
            'SELECT * FROM users WHERE id = $1',
            [id]
        );
    }

    /**
     * Find user by public ID (UUID)
     */
    static async findByPublicId(publicId: string): Promise<User | null> {
        return queryOne<User>(
            'SELECT * FROM users WHERE public_id = $1',
            [publicId]
        );
    }

    /**
     * Find user by wallet address
     */
    static async findByWalletAddress(walletAddress: string): Promise<User | null> {
        return queryOne<User>(
            'SELECT * FROM users WHERE wallet_address = $1',
            [walletAddress.toLowerCase()]
        );
    }

    /**
     * Create a new user (idempotent - returns existing if wallet exists)
     */
    static async create(input: CreateUserInput): Promise<User> {
        const existing = await this.findByWalletAddress(input.wallet_address);
        if (existing) {
            return existing;
        }

        return queryOne<User>(
            `INSERT INTO users (wallet_address, username, email)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [input.wallet_address.toLowerCase(), input.username || null, input.email || null]
        ) as Promise<User>;
    }

    /**
     * Update user
     */
    static async update(id: number, input: UpdateUserInput): Promise<User | null> {
        const updates: string[] = [];
        const values: any[] = [];
        let paramIndex = 1;

        if (input.username !== undefined) {
            updates.push(`username = $${paramIndex++}`);
            values.push(input.username);
        }

        if (input.email !== undefined) {
            updates.push(`email = $${paramIndex++}`);
            values.push(input.email);
        }

        if (updates.length === 0) {
            return this.findById(id);
        }

        values.push(id);

        return queryOne<User>(
            `UPDATE users 
             SET ${updates.join(', ')}
             WHERE id = $${paramIndex}
             RETURNING *`,
            values
        );
    }

    /**
     * Delete user
     */
    static async delete(id: number): Promise<boolean> {
        const result = await query(
            'DELETE FROM users WHERE id = $1',
            [id]
        );
        return (result.rowCount || 0) > 0;
    }

    /**
     * Get all users with pagination
     */
    static async findAll(limit: number = 50, offset: number = 0): Promise<User[]> {
        return queryMany<User>(
            `SELECT * FROM users 
             ORDER BY created_at DESC 
             LIMIT $1 OFFSET $2`,
            [limit, offset]
        );
    }

    /**
     * Get user count
     */
    static async count(): Promise<number> {
        const result = await queryOne<{ count: string }>(
            'SELECT COUNT(*) as count FROM users'
        );
        return parseInt(result?.count || '0', 10);
    }

    /**
     * Get top traders by volume
     */
    static async getTopTradersByVolume(limit: number = 10): Promise<User[]> {
        return queryMany<User>(
            `SELECT * FROM users 
             WHERE total_volume > 0
             ORDER BY total_volume DESC 
             LIMIT $1`,
            [limit]
        );
    }

    /**
     * Get top traders by profit
     */
    static async getTopTradersByProfit(limit: number = 10): Promise<User[]> {
        return queryMany<User>(
            `SELECT * FROM users 
             WHERE total_profit > 0
             ORDER BY total_profit DESC 
             LIMIT $1`,
            [limit]
        );
    }

    /**
     * Update user stats (called by triggers, but can be manually invoked)
     */
    static async updateStats(userId: number, volumeDelta: string, profitDelta: string): Promise<void> {
        await query(
            `UPDATE users 
             SET total_volume = total_volume + $1,
                 total_profit = total_profit + $2
             WHERE id = $3`,
            [volumeDelta, profitDelta, userId]
        );
    }
}

export default UserRepository;
