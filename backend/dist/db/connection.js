"use strict";
/**
 * Database Connection Pool
 *
 * Provides connection pooling and query utilities with:
 * - Parameterized queries for SQL injection protection
 * - Transaction support
 * - Proper error handling
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.pool = exports.closePool = exports.testConnection = exports.withTransaction = exports.queryMany = exports.queryOne = exports.query = void 0;
const pg_1 = require("pg");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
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
const pool = new pg_1.Pool(poolConfig);
exports.pool = pool;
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
const query = async (text, params) => {
    const start = Date.now();
    try {
        const res = await pool.query(text, params);
        const duration = Date.now() - start;
        if (process.env.NODE_ENV === 'development') {
            console.log('Executed query', { text, duration, rows: res.rowCount });
        }
        return res;
    }
    catch (error) {
        console.error('Query error:', { text, error });
        throw error;
    }
};
exports.query = query;
/**
 * Execute a query and return a single row or null
 */
const queryOne = async (text, params) => {
    const result = await (0, exports.query)(text, params);
    return result.rows.length > 0 ? result.rows[0] : null;
};
exports.queryOne = queryOne;
/**
 * Execute a query and return multiple rows
 */
const queryMany = async (text, params) => {
    const result = await (0, exports.query)(text, params);
    return result.rows;
};
exports.queryMany = queryMany;
/**
 * Execute a function within a transaction
 */
const withTransaction = async (callback) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
    }
    catch (error) {
        await client.query('ROLLBACK');
        throw error;
    }
    finally {
        client.release();
    }
};
exports.withTransaction = withTransaction;
/**
 * Test database connection
 */
const testConnection = async () => {
    try {
        const result = await (0, exports.query)('SELECT NOW()');
        console.log('Database connection successful:', result.rows[0]);
        return true;
    }
    catch (error) {
        console.error('Database connection failed:', error);
        return false;
    }
};
exports.testConnection = testConnection;
/**
 * Close all connections (for graceful shutdown)
 */
const closePool = async () => {
    await pool.end();
    console.log('Database pool closed');
};
exports.closePool = closePool;
exports.default = {
    query: exports.query,
    queryOne: exports.queryOne,
    queryMany: exports.queryMany,
    withTransaction: exports.withTransaction,
    testConnection: exports.testConnection,
    closePool: exports.closePool,
    pool
};
