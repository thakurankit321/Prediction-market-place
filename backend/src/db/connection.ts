/**
 * Database Connection Pool
 * 
 * Provides connection pooling and query utilities with:
 * - Parameterized queries for SQL injection protection
 * - Transaction support
 * - Proper error handling
 */

import { Pool, PoolClient, QueryResult } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// ============================================================================
// POOL CONFIGURATION
// ============================================================================

const poolConfig = process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
    }
    : {
        user: process.env.DB_USER || 'app_user',
        host: process.env.DB_HOST || 'localhost',
        database: process.env.DB_NAME || 'prediction_market',
        password: process.env.DB_PASSWORD || 'change_me_in_production',
        port: parseInt(process.env.DB_PORT || '5432'),
        min: parseInt(process.env.DB_POOL_MIN || '2'),
        max: parseInt(process.env.DB_POOL_MAX || '10'),
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 2000,
    };

const pool = new Pool(poolConfig);

// ============================================================================
// ERROR HANDLING
// ============================================================================

pool.on('error', (err) => {
    console.error('Unexpected error on idle client', err);
    process.exit(-1);
});

// ============================================================================
// QUERY UTILITIES
// ============================================================================

/**
 * Execute a query and return the full result
 */
export const query = async (text: string, params?: any[]): Promise<QueryResult> => {
    const start = Date.now();
    try {
        const res = await pool.query(text, params);
        const duration = Date.now() - start;

        if (process.env.NODE_ENV === 'development') {
            console.log('Executed query', { text, duration, rows: res.rowCount });
        }

        return res;
    } catch (error) {
        console.error('Query error:', { text, error });
        throw error;
    }
};

/**
 * Execute a query and return a single row or null
 */
export const queryOne = async <T>(text: string, params?: any[]): Promise<T | null> => {
    const result = await query(text, params);
    return result.rows.length > 0 ? result.rows[0] as T : null;
};

/**
 * Execute a query and return multiple rows
 */
export const queryMany = async <T>(text: string, params?: any[]): Promise<T[]> => {
    const result = await query(text, params);
    return result.rows as T[];
};

/**
 * Execute a function within a transaction
 */
export const withTransaction = async <T>(
    callback: (client: PoolClient) => Promise<T>
): Promise<T> => {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
};

/**
 * Test database connection
 */
export const testConnection = async (): Promise<boolean> => {
    try {
        const result = await query('SELECT NOW()');
        console.log('Database connection successful:', result.rows[0]);
        return true;
    } catch (error) {
        console.error('Database connection failed:', error);
        return false;
    }
};

/**
 * Close all connections (for graceful shutdown)
 */
export const closePool = async (): Promise<void> => {
    await pool.end();
    console.log('Database pool closed');
};

// ============================================================================
// EXPORTS
// ============================================================================

export { pool };

export default {
    query,
    queryOne,
    queryMany,
    withTransaction,
    testConnection,
    closePool,
    pool
};

// Execute test if run directly
if (require.main === module) {
    testConnection().then(success => {
        if (success) {
            console.log('Database connection test passed');
            process.exit(0);
        } else {
            console.error('Database connection test failed');
            process.exit(1);
        }
    });
}