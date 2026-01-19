/**
 * Database Health Check Module
 * 
 * Provides health monitoring for:
 * - Database connectivity
 * - Connection pool metrics
 * - Slow query detection
 * - Lock monitoring
 */

import { pool } from './connection';

// ============================================================================
// HEALTH CHECK TYPES
// ============================================================================

export interface HealthCheckResult {
    status: 'healthy' | 'degraded' | 'unhealthy';
    latency_ms: number;
    pool_stats: {
        total_connections: number;
        idle_connections: number;
        waiting_requests: number;
    };
    checks: {
        connectivity: boolean;
        query_performance: boolean;
        locks: boolean;
    };
    errors?: string[];
}

// ============================================================================
// HEALTH CHECK FUNCTIONS
// ============================================================================

/**
 * Perform comprehensive database health check
 */
export async function checkDatabaseHealth(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    const errors: string[] = [];
    const checks = {
        connectivity: false,
        query_performance: false,
        locks: false,
    };

    try {
        const poolInstance = pool;

        // Test connectivity
        try {
            await poolInstance.query('SELECT 1');
            checks.connectivity = true;
        } catch (error: any) {
            errors.push(`Connectivity failed: ${error.message}`);
        }

        // Check query performance
        try {
            const slowQueries = await getSlowQueries();
            checks.query_performance = slowQueries.length === 0;
            if (slowQueries.length > 0) {
                errors.push(`${slowQueries.length} slow queries detected`);
            }
        } catch (error: any) {
            errors.push(`Query performance check failed: ${error.message}`);
        }

        // Check for locks
        try {
            const locks = await getActiveLocks();
            checks.locks = locks.length === 0;
            if (locks.length > 0) {
                errors.push(`${locks.length} active locks detected`);
            }
        } catch (error: any) {
            errors.push(`Lock check failed: ${error.message}`);
        }

        // Get pool stats
        const poolStats = {
            total_connections: poolInstance.totalCount,
            idle_connections: poolInstance.idleCount,
            waiting_requests: poolInstance.waitingCount,
        };

        const latency = Date.now() - startTime;

        // Determine overall status
        let status: 'healthy' | 'degraded' | 'unhealthy';
        if (errors.length === 0) {
            status = 'healthy';
        } else if (checks.connectivity) {
            status = 'degraded';
        } else {
            status = 'unhealthy';
        }

        return {
            status,
            latency_ms: latency,
            pool_stats: poolStats,
            checks,
            errors: errors.length > 0 ? errors : undefined,
        };

    } catch (error: any) {
        return {
            status: 'unhealthy',
            latency_ms: Date.now() - startTime,
            pool_stats: {
                total_connections: 0,
                idle_connections: 0,
                waiting_requests: 0,
            },
            checks,
            errors: [`Health check failed: ${error.message}`],
        };
    }
}

/**
 * Get slow queries (queries running longer than 1 second)
 */
export async function getSlowQueries(): Promise<any[]> {
    const poolInstance = pool;

    const result = await poolInstance.query(`
        SELECT 
            pid,
            now() - query_start AS duration,
            state,
            query
        FROM pg_stat_activity
        WHERE state != 'idle'
          AND now() - query_start > interval '1 second'
        ORDER BY duration DESC
        LIMIT 10
    `);

    return result.rows;
}

/**
 * Get active locks
 */
export async function getActiveLocks(): Promise<any[]> {
    const poolInstance = pool;

    const result = await poolInstance.query(`
        SELECT 
            l.pid,
            l.mode,
            l.granted,
            a.query,
            now() - a.query_start AS duration
        FROM pg_locks l
        JOIN pg_stat_activity a ON l.pid = a.pid
        WHERE NOT l.granted
        ORDER BY a.query_start
        LIMIT 10
    `);

    return result.rows;
}

/**
 * Get connection pool statistics
 */
export async function getPoolStatistics(): Promise<any> {
    const poolInstance = pool;

    return {
        total_connections: poolInstance.totalCount,
        idle_connections: poolInstance.idleCount,
        waiting_requests: poolInstance.waitingCount,
        max_connections: poolInstance.options.max,
        min_connections: poolInstance.options.min,
    };
}

/**
 * Get database size and table statistics
 */
export async function getDatabaseStatistics(): Promise<any> {
    const poolInstance = pool;

    // Database size
    const sizeResult = await poolInstance.query(`
        SELECT pg_size_pretty(pg_database_size(current_database())) as database_size
    `);

    // Table sizes
    const tablesResult = await poolInstance.query(`
        SELECT 
            schemaname,
            tablename,
            pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size,
            pg_total_relation_size(schemaname||'.'||tablename) AS size_bytes
        FROM pg_tables
        WHERE schemaname = 'public'
        ORDER BY size_bytes DESC
        LIMIT 10
    `);

    // Row counts
    const countsResult = await poolInstance.query(`
        SELECT 
            schemaname,
            tablename,
            n_live_tup AS row_count
        FROM pg_stat_user_tables
        WHERE schemaname = 'public'
        ORDER BY n_live_tup DESC
        LIMIT 10
    `);

    return {
        database_size: sizeResult.rows[0].database_size,
        largest_tables: tablesResult.rows,
        table_row_counts: countsResult.rows,
    };
}

/**
 * Get index usage statistics
 */
export async function getIndexStatistics(): Promise<any[]> {
    const poolInstance = pool;

    const result = await poolInstance.query(`
        SELECT 
            schemaname,
            tablename,
            indexname,
            idx_scan,
            idx_tup_read,
            idx_tup_fetch,
            pg_size_pretty(pg_relation_size(indexrelid)) AS index_size
        FROM pg_stat_user_indexes
        WHERE schemaname = 'public'
        ORDER BY idx_scan DESC
        LIMIT 20
    `);

    return result.rows;
}

/**
 * Get unused indexes (never scanned)
 */
export async function getUnusedIndexes(): Promise<any[]> {
    const poolInstance = pool;

    const result = await poolInstance.query(`
        SELECT 
            schemaname,
            tablename,
            indexname,
            pg_size_pretty(pg_relation_size(indexrelid)) AS index_size
        FROM pg_stat_user_indexes
        WHERE schemaname = 'public'
          AND idx_scan = 0
          AND indexrelname NOT LIKE '%_pkey'
        ORDER BY pg_relation_size(indexrelid) DESC
    `);

    return result.rows;
}

/**
 * Check if materialized views need refresh
 */
export async function checkMaterializedViewFreshness(): Promise<any[]> {
    const poolInstance = pool;

    // Get last refresh time from pg_stat_user_tables
    const result = await poolInstance.query(`
        SELECT 
            schemaname,
            matviewname,
            last_vacuum,
            last_autovacuum,
            last_analyze,
            last_autoanalyze
        FROM pg_stat_user_tables
        WHERE schemaname = 'public'
          AND relname LIKE 'mview_%'
    `);

    return result.rows;
}

// ============================================================================
// EXPORTS
// ============================================================================

export default {
    checkDatabaseHealth,
    getSlowQueries,
    getActiveLocks,
    getPoolStatistics,
    getDatabaseStatistics,
    getIndexStatistics,
    getUnusedIndexes,
    checkMaterializedViewFreshness,
};
