/**
 * Blockchain Event Repository
 * 
 * Data access layer for blockchain_events table with:
 * - Idempotent event insertion (tx_hash + log_index uniqueness)
 * - Mark events as processed
 * - Query unprocessed events for indexer
 */

import { query, queryOne, queryMany } from '../connection';

// ============================================================================
// TYPES
// ============================================================================

export interface BlockchainEvent {
    id: number;
    event_name: string;
    contract_address: string;
    tx_hash: string;
    log_index: number;
    block_number: number;
    block_timestamp: Date;
    event_data: any;
    processed: boolean;
    processed_at: Date | null;
    created_at: Date;
}

export interface CreateEventInput {
    event_name: string;
    contract_address: string;
    tx_hash: string;
    log_index: number;
    block_number: number;
    block_timestamp: Date;
    event_data: any;
}

// ============================================================================
// REPOSITORY
// ============================================================================

export class BlockchainEventRepository {
    /**
     * Create a new blockchain event (idempotent - checks tx_hash + log_index)
     */
    static async create(input: CreateEventInput): Promise<BlockchainEvent> {
        // Check if event already exists
        const existing = await this.findByTxHashAndLogIndex(input.tx_hash, input.log_index);
        if (existing) {
            return existing;
        }

        return queryOne<BlockchainEvent>(
            `INSERT INTO blockchain_events (
                event_name, contract_address, tx_hash, log_index,
                block_number, block_timestamp, event_data
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *`,
            [
                input.event_name,
                input.contract_address.toLowerCase(),
                input.tx_hash.toLowerCase(),
                input.log_index,
                input.block_number,
                input.block_timestamp,
                JSON.stringify(input.event_data)
            ]
        ) as Promise<BlockchainEvent>;
    }

    /**
     * Batch insert events (idempotent)
     */
    static async createBatch(inputs: CreateEventInput[]): Promise<number> {
        if (inputs.length === 0) return 0;

        let insertedCount = 0;

        for (const input of inputs) {
            try {
                await this.create(input);
                insertedCount++;
            } catch (error: any) {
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
    static async findByTxHashAndLogIndex(
        txHash: string,
        logIndex: number
    ): Promise<BlockchainEvent | null> {
        return queryOne<BlockchainEvent>(
            'SELECT * FROM blockchain_events WHERE tx_hash = $1 AND log_index = $2',
            [txHash.toLowerCase(), logIndex]
        );
    }

    /**
     * Get unprocessed events (for indexer queue)
     */
    static async getUnprocessedEvents(limit: number = 100): Promise<BlockchainEvent[]> {
        return queryMany<BlockchainEvent>(
            `SELECT * FROM blockchain_events 
             WHERE processed = FALSE
             ORDER BY block_number ASC, log_index ASC
             LIMIT $1`,
            [limit]
        );
    }

    /**
     * Get events by contract address
     */
    static async getEventsByContract(
        contractAddress: string,
        limit: number = 100,
        offset: number = 0
    ): Promise<BlockchainEvent[]> {
        return queryMany<BlockchainEvent>(
            `SELECT * FROM blockchain_events 
             WHERE contract_address = $1
             ORDER BY block_number DESC, log_index DESC
             LIMIT $2 OFFSET $3`,
            [contractAddress.toLowerCase(), limit, offset]
        );
    }

    /**
     * Get events by event name
     */
    static async getEventsByName(
        eventName: string,
        limit: number = 100,
        offset: number = 0
    ): Promise<BlockchainEvent[]> {
        return queryMany<BlockchainEvent>(
            `SELECT * FROM blockchain_events 
             WHERE event_name = $1
             ORDER BY block_number DESC, log_index DESC
             LIMIT $2 OFFSET $3`,
            [eventName, limit, offset]
        );
    }

    /**
     * Mark event as processed
     */
    static async markAsProcessed(id: number): Promise<BlockchainEvent | null> {
        return queryOne<BlockchainEvent>(
            `UPDATE blockchain_events 
             SET processed = TRUE,
                 processed_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING *`,
            [id]
        );
    }

    /**
     * Mark multiple events as processed
     */
    static async markManyAsProcessed(ids: number[]): Promise<number> {
        if (ids.length === 0) return 0;

        const result = await query(
            `UPDATE blockchain_events 
             SET processed = TRUE,
                 processed_at = CURRENT_TIMESTAMP
             WHERE id = ANY($1)`,
            [ids]
        );

        return result.rowCount || 0;
    }

    /**
     * Get latest block number processed
     */
    static async getLatestBlockNumber(): Promise<number> {
        const result = await queryOne<{ max_block: number }>(
            'SELECT MAX(block_number) as max_block FROM blockchain_events'
        );
        return result?.max_block || 0;
    }

    /**
     * Get event count
     */
    static async count(processed?: boolean): Promise<number> {
        let sql = 'SELECT COUNT(*) as count FROM blockchain_events';
        const params: any[] = [];

        if (processed !== undefined) {
            sql += ' WHERE processed = $1';
            params.push(processed);
        }

        const result = await queryOne<{ count: string }>(sql, params);
        return parseInt(result?.count || '0', 10);
    }

    /**
     * Delete old processed events (for cleanup)
     */
    static async deleteOldProcessedEvents(daysOld: number = 30): Promise<number> {
        const result = await query(
            `DELETE FROM blockchain_events 
             WHERE processed = TRUE 
               AND processed_at < CURRENT_TIMESTAMP - INTERVAL '${daysOld} days'`
        );
        return result.rowCount || 0;
    }
}

export default BlockchainEventRepository;
