"use strict";
/**
 * User Repository
 *
 * Data access layer for users table with:
 * - CRUD operations
 * - Parameterized queries (SQL injection protection)
 * - Transaction support
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserRepository = void 0;
const connection_1 = require("../connection");
// ============================================================================
// REPOSITORY
// ============================================================================
class UserRepository {
    /**
     * Find user by ID
     */
    static async findById(id) {
        return (0, connection_1.queryOne)('SELECT * FROM users WHERE id = $1', [id]);
    }
    /**
     * Find user by public ID (UUID)
     */
    static async findByPublicId(publicId) {
        return (0, connection_1.queryOne)('SELECT * FROM users WHERE public_id = $1', [publicId]);
    }
    /**
     * Find user by wallet address
     */
    static async findByWalletAddress(walletAddress) {
        return (0, connection_1.queryOne)('SELECT * FROM users WHERE wallet_address = $1', [walletAddress.toLowerCase()]);
    }
    /**
     * Create a new user (idempotent - returns existing if wallet exists)
     */
    static async create(input) {
        const existing = await this.findByWalletAddress(input.wallet_address);
        if (existing) {
            return existing;
        }
        return (0, connection_1.queryOne)(`INSERT INTO users (wallet_address, username, email)
             VALUES ($1, $2, $3)
             RETURNING *`, [input.wallet_address.toLowerCase(), input.username || null, input.email || null]);
    }
    /**
     * Update user
     */
    static async update(id, input) {
        const updates = [];
        const values = [];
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
        return (0, connection_1.queryOne)(`UPDATE users 
             SET ${updates.join(', ')}
             WHERE id = $${paramIndex}
             RETURNING *`, values);
    }
    /**
     * Delete user
     */
    static async delete(id) {
        const result = await (0, connection_1.query)('DELETE FROM users WHERE id = $1', [id]);
        return (result.rowCount || 0) > 0;
    }
    /**
     * Get all users with pagination
     */
    static async findAll(limit = 50, offset = 0) {
        return (0, connection_1.queryMany)(`SELECT * FROM users 
             ORDER BY created_at DESC 
             LIMIT $1 OFFSET $2`, [limit, offset]);
    }
    /**
     * Get user count
     */
    static async count() {
        const result = await (0, connection_1.queryOne)('SELECT COUNT(*) as count FROM users');
        return parseInt(result?.count || '0', 10);
    }
    /**
     * Get top traders by volume
     */
    static async getTopTradersByVolume(limit = 10) {
        return (0, connection_1.queryMany)(`SELECT * FROM users 
             WHERE total_volume > 0
             ORDER BY total_volume DESC 
             LIMIT $1`, [limit]);
    }
    /**
     * Get top traders by profit
     */
    static async getTopTradersByProfit(limit = 10) {
        return (0, connection_1.queryMany)(`SELECT * FROM users 
             WHERE total_profit > 0
             ORDER BY total_profit DESC 
             LIMIT $1`, [limit]);
    }
    /**
     * Update user stats (called by triggers, but can be manually invoked)
     */
    static async updateStats(userId, volumeDelta, profitDelta) {
        await (0, connection_1.query)(`UPDATE users 
             SET total_volume = total_volume + $1,
                 total_profit = total_profit + $2
             WHERE id = $3`, [volumeDelta, profitDelta, userId]);
    }
}
exports.UserRepository = UserRepository;
exports.default = UserRepository;
