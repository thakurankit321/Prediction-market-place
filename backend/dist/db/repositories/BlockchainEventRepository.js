"use strict";
/**
 * Blockchain Event Repository
 *
 * Data access layer for blockchain_events table with:
 * - Idempotent event insertion (tx_hash + log_index uniqueness)
 * - Mark events as processed
 * - Query unprocessed events for indexer
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.BlockchainEventRepository = void 0;
const connection_1 = require("../connection");
// ============================================================================
// REPOSITORY
// ============================================================================
class BlockchainEventRepository {
    /**
     * Create a new blockchain event (idempotent - checks tx_hash + log_index)
     */
    static async create(input) {
        // Check if event already exists
        const existing = await this.findByTxHashAndLogIndex(input.tx_hash, input.log_index);
        if (existing) {
            return existing;
        }
        return (0, connection_1.queryOne)(`INSERT INTO blockchain_events (
                event_name, contract_address, tx_hash, log_index,
                block_number, block_timestamp, event_data
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *`, [
            input.event_name,
            input.contract_address.toLowerCase(),
            input.tx_hash.toLowerCase(),
            input.log_index,
            input.block_number,
            input.block_timestamp,
            JSON.stringify(input.event_data)
        ]);
    }
    /**
     * Batch insert events (idempotent)
     */
    static async createBatch(inputs) {
        if (inputs.length === 0)
            return 0;
        let insertedCount = 0;
        for (const input of inputs) {
            try {
                await this.create(input);
                insertedCount++;
            }
            catch (error) {
                // Skip duplicates
                if (!error.message?.includes('duplicate key')) {
                    throw error;
                }
            }
        }
        return insertedCount;
    }
    /**
     * Find event by tx_hash and log_index
     */
    static async findByTxHashAndLogIndex(txHash, logIndex) {
        return (0, connection_1.queryOne)('SELECT * FROM blockchain_events WHERE tx_hash = $1 AND log_index = $2', [txHash.toLowerCase(), logIndex]);
    }
    /**
     * Get unprocessed events (for indexer queue)
     */
    static async getUnprocessedEvents(limit = 100) {
        return (0, connection_1.queryMany)(`SELECT * FROM blockchain_events 
             WHERE processed = FALSE
             ORDER BY block_number ASC, log_index ASC
             LIMIT $1`, [limit]);
    }
    /**
     * Get events by contract address
     */
    static async getEventsByContract(contractAddress, limit = 100, offset = 0) {
        return (0, connection_1.queryMany)(`SELECT * FROM blockchain_events 
             WHERE contract_address = $1
             ORDER BY block_number DESC, log_index DESC
             LIMIT $2 OFFSET $3`, [contractAddress.toLowerCase(), limit, offset]);
    }
    /**
     * Get events by event name
     */
    static async getEventsByName(eventName, limit = 100, offset = 0) {
        return (0, connection_1.queryMany)(`SELECT * FROM blockchain_events 
             WHERE event_name = $1
             ORDER BY block_number DESC, log_index DESC
             LIMIT $2 OFFSET $3`, [eventName, limit, offset]);
    }
    /**
     * Mark event as processed
     */
    static async markAsProcessed(id) {
        return (0, connection_1.queryOne)(`UPDATE blockchain_events 
             SET processed = TRUE,
                 processed_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING *`, [id]);
    }
    /**
     * Mark multiple events as processed
     */
    static async markManyAsProcessed(ids) {
        if (ids.length === 0)
            return 0;
        const result = await (0, connection_1.query)(`UPDATE blockchain_events 
             SET processed = TRUE,
                 processed_at = CURRENT_TIMESTAMP
             WHERE id = ANY($1)`, [ids]);
        return result.rowCount || 0;
    }
    /**
     * Get latest block number processed
     */
    static async getLatestBlockNumber() {
        const result = await (0, connection_1.queryOne)('SELECT MAX(block_number) as max_block FROM blockchain_events');
        return result?.max_block || 0;
    }
    /**
     * Get event count
     */
    static async count(processed) {
        let sql = 'SELECT COUNT(*) as count FROM blockchain_events';
        const params = [];
        if (processed !== undefined) {
            sql += ' WHERE processed = $1';
            params.push(processed);
        }
        const result = await (0, connection_1.queryOne)(sql, params);
        return parseInt(result?.count || '0', 10);
    }
    /**
     * Delete old processed events (for cleanup)
     */
    static async deleteOldProcessedEvents(daysOld = 30) {
        const result = await (0, connection_1.query)(`DELETE FROM blockchain_events 
             WHERE processed = TRUE 
               AND processed_at < CURRENT_TIMESTAMP - INTERVAL '${daysOld} days'`);
        return result.rowCount || 0;
    }
}
exports.BlockchainEventRepository = BlockchainEventRepository;
exports.default = BlockchainEventRepository;
