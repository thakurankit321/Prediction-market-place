-- ============================================================================
-- ADVANCED INDEXES & OPTIMIZATION
-- ============================================================================
-- Migration: 002_indexes.sql
-- Description: Composite indexes, partial indexes, GIN indexes for JSONB
-- Author: Database Phase Implementation
-- Date: 2026-01-16
-- ============================================================================

-- ============================================================================
-- COMPOSITE INDEXES (Multi-column queries)
-- ============================================================================

-- Markets: Active markets sorted by volume
CREATE INDEX idx_markets_resolved_volume ON markets(resolved, total_volume DESC) 
    WHERE resolved = FALSE;

-- Markets: Upcoming resolutions
CREATE INDEX idx_markets_resolved_resolution_time ON markets(resolved, resolution_timestamp)
    WHERE resolved = FALSE;

-- Trades: Market trade history with pagination
CREATE INDEX idx_trades_market_block ON trades(market_id, block_number DESC, log_index DESC);

-- Trades: User trade history with pagination
CREATE INDEX idx_trades_user_block ON trades(user_id, block_timestamp DESC);

-- Blockchain Events: Event processing queue
CREATE INDEX idx_blockchain_events_process_queue ON blockchain_events(block_number, log_index)
    WHERE processed = FALSE;

-- ============================================================================
-- GIN INDEXES (JSONB columns for flexible queries)
-- ============================================================================

-- Markets: Search by outcome tokens
CREATE INDEX idx_markets_outcome_tokens_gin ON markets USING GIN (outcome_tokens);

-- Markets: Search by outcome reserves
CREATE INDEX idx_markets_outcome_reserves_gin ON markets USING GIN (outcome_reserves);

-- Blockchain Events: Query event parameters
CREATE INDEX idx_blockchain_events_data_gin ON blockchain_events USING GIN (event_data);

-- Audit Log: Search old/new data
CREATE INDEX idx_audit_log_old_data_gin ON audit_log USING GIN (old_data);
CREATE INDEX idx_audit_log_new_data_gin ON audit_log USING GIN (new_data);

-- ============================================================================
-- PARTIAL INDEXES (Filtered for specific query patterns)
-- ============================================================================

-- Active markets only (most common query)
CREATE INDEX idx_markets_active_only ON markets(total_volume DESC, created_at DESC)
    WHERE resolved = FALSE;

-- Pending disputes
CREATE INDEX idx_disputes_pending ON disputes(created_at DESC)
    WHERE status = 'PENDING';

-- Unprocessed blockchain events (indexer queue)
CREATE INDEX idx_blockchain_events_unprocessed ON blockchain_events(contract_address, block_number, log_index)
    WHERE processed = FALSE;

-- ============================================================================
-- TEXT SEARCH INDEXES (Optional - for market search)
-- ============================================================================

-- Full-text search on market titles and descriptions
CREATE INDEX idx_markets_title_search ON markets USING GIN (to_tsvector('english', title));
CREATE INDEX idx_markets_description_search ON markets USING GIN (to_tsvector('english', COALESCE(description, '')));

-- ============================================================================
-- COVERING INDEXES (Include columns for index-only scans)
-- ============================================================================

-- User positions with all needed data
CREATE INDEX idx_positions_user_covering ON positions(user_id) 
    INCLUDE (market_id, outcome_index, shares, avg_entry_price);

-- Market summary data
CREATE INDEX idx_markets_summary_covering ON markets(id)
    INCLUDE (title, total_volume, total_liquidity, resolved, resolution_timestamp);

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

COMMENT ON INDEX idx_markets_active_only IS 'Partial index for active markets query optimization';
COMMENT ON INDEX idx_blockchain_events_unprocessed IS 'Indexer queue for unprocessed events';
