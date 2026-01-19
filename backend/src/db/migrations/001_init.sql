-- ============================================================================
-- DECENTRALIZED PREDICTION MARKETPLACE - INITIAL MIGRATION
-- ============================================================================
-- Migration: 001_init.sql
-- Description: Create core tables, partitions, and primary constraints
-- Author: Database Phase Implementation
-- Date: 2026-01-16
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";

-- ============================================================================
-- CORE TABLES
-- ============================================================================

-- ----------------------------------------------------------------------------
-- USERS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    public_id UUID NOT NULL DEFAULT uuid_generate_v4() UNIQUE,
    wallet_address VARCHAR(42) NOT NULL UNIQUE,
    username VARCHAR(50),
    email VARCHAR(255),
    total_volume NUMERIC(30, 0) DEFAULT 0,
    total_profit NUMERIC(30, 0) DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT users_wallet_address_check CHECK (wallet_address ~ '^0x[a-fA-F0-9]{40}$')
);

CREATE INDEX idx_users_wallet_address ON users(wallet_address);
CREATE INDEX idx_users_created_at ON users(created_at);

COMMENT ON TABLE users IS 'Wallet-based user accounts';
COMMENT ON COLUMN users.public_id IS 'External-facing UUID for API exposure';
COMMENT ON COLUMN users.total_volume IS 'Cached total trading volume in wei';
COMMENT ON COLUMN users.total_profit IS 'Cached total P&L in wei';

-- ----------------------------------------------------------------------------
-- MARKETS TABLE (PARTITIONED)
-- ----------------------------------------------------------------------------
CREATE TABLE markets (
    id BIGSERIAL,
    public_id UUID NOT NULL DEFAULT uuid_generate_v4(),
    contract_address VARCHAR(42) NOT NULL,
    question_id VARCHAR(66) NOT NULL,
    factory_address VARCHAR(42) NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    category VARCHAR(50),
    market_type VARCHAR(20) NOT NULL DEFAULT 'BINARY',
    outcome_tokens JSONB,
    collateral_token VARCHAR(42) NOT NULL,
    resolution_timestamp TIMESTAMPTZ NOT NULL,
    resolved BOOLEAN DEFAULT FALSE,
    winning_outcome INTEGER,
    resolved_at TIMESTAMPTZ,
    total_volume NUMERIC(30, 0) DEFAULT 0,
    total_liquidity NUMERIC(30, 0) DEFAULT 0,
    outcome_reserves JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id, created_at),
    
    CONSTRAINT markets_contract_address_check CHECK (contract_address ~ '^0x[a-fA-F0-9]{40}$'),
    CONSTRAINT markets_question_id_check CHECK (question_id ~ '^0x[a-fA-F0-9]{64}$'),
    CONSTRAINT markets_market_type_check CHECK (market_type IN ('BINARY', 'MULTI_OUTCOME')),
    CONSTRAINT markets_winning_outcome_check CHECK (winning_outcome IS NULL OR winning_outcome >= 0)
) PARTITION BY RANGE (created_at);

-- Create initial partitions for markets (6 months)
CREATE TABLE markets_2026_01 PARTITION OF markets
    FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE markets_2026_02 PARTITION OF markets
    FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE markets_2026_03 PARTITION OF markets
    FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE markets_2026_04 PARTITION OF markets
    FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE markets_2026_05 PARTITION OF markets
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE markets_2026_06 PARTITION OF markets
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

-- Indexes on partitioned table
CREATE INDEX idx_markets_contract_address ON markets(contract_address);
CREATE INDEX idx_markets_question_id ON markets(question_id);
CREATE INDEX idx_markets_resolved ON markets(resolved);
CREATE INDEX idx_markets_resolution_timestamp ON markets(resolution_timestamp);
CREATE INDEX idx_markets_category ON markets(category);
CREATE INDEX idx_markets_created_at ON markets(created_at);

COMMENT ON TABLE markets IS 'Prediction market instances';
COMMENT ON COLUMN markets.outcome_reserves IS 'CPMM reserves: [reserve0, reserve1]';

-- ----------------------------------------------------------------------------
-- POSITIONS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE positions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    market_id BIGINT NOT NULL,
    outcome_index INTEGER NOT NULL,
    shares NUMERIC(30, 0) NOT NULL DEFAULT 0,
    avg_entry_price NUMERIC(10, 6),
    realized_profit NUMERIC(30, 0) DEFAULT 0,
    last_updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT positions_unique_user_market_outcome UNIQUE (user_id, market_id, outcome_index),
    CONSTRAINT positions_outcome_index_check CHECK (outcome_index >= 0),
    CONSTRAINT positions_shares_check CHECK (shares >= 0)
);

CREATE INDEX idx_positions_user_id ON positions(user_id);
CREATE INDEX idx_positions_market_id ON positions(market_id);
CREATE INDEX idx_positions_last_updated_at ON positions(last_updated_at);

COMMENT ON TABLE positions IS 'User holdings in prediction markets';
COMMENT ON COLUMN positions.shares IS 'Current balance in wei precision';

-- ----------------------------------------------------------------------------
-- TRADES TABLE (PARTITIONED)
-- ----------------------------------------------------------------------------
CREATE TABLE trades (
    id BIGSERIAL,
    public_id UUID NOT NULL DEFAULT uuid_generate_v4(),
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    market_id BIGINT NOT NULL,
    outcome_index INTEGER NOT NULL,
    trade_type VARCHAR(10) NOT NULL,
    collateral_amount NUMERIC(30, 0) NOT NULL,
    shares_amount NUMERIC(30, 0) NOT NULL,
    price NUMERIC(10, 6) NOT NULL,
    fee_amount NUMERIC(30, 0) DEFAULT 0,
    tx_hash VARCHAR(66) NOT NULL,
    log_index INTEGER NOT NULL,
    block_number BIGINT NOT NULL,
    block_timestamp TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id, created_at),
    
    CONSTRAINT trades_trade_type_check CHECK (trade_type IN ('BUY', 'SELL')),
    CONSTRAINT trades_tx_hash_check CHECK (tx_hash ~ '^0x[a-fA-F0-9]{64}$'),
    CONSTRAINT trades_price_check CHECK (price >= 0 AND price <= 1),
    CONSTRAINT trades_amounts_check CHECK (collateral_amount > 0 AND shares_amount > 0)
) PARTITION BY RANGE (created_at);

-- Create initial partitions for trades (6 months)
CREATE TABLE trades_2026_01 PARTITION OF trades
    FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE trades_2026_02 PARTITION OF trades
    FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE trades_2026_03 PARTITION OF trades
    FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE trades_2026_04 PARTITION OF trades
    FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE trades_2026_05 PARTITION OF trades
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE trades_2026_06 PARTITION OF trades
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

-- Indexes on partitioned table
CREATE INDEX idx_trades_user_id ON trades(user_id);
CREATE INDEX idx_trades_market_id ON trades(market_id);
CREATE INDEX idx_trades_tx_hash ON trades(tx_hash);
CREATE INDEX idx_trades_block_number ON trades(block_number);
CREATE INDEX idx_trades_created_at ON trades(created_at);
CREATE INDEX idx_trades_market_created ON trades(market_id, created_at);
CREATE INDEX idx_trades_user_created ON trades(user_id, created_at);

COMMENT ON TABLE trades IS 'Individual buy/sell transactions';

-- ----------------------------------------------------------------------------
-- LIQUIDITY_POSITIONS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE liquidity_positions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    market_id BIGINT NOT NULL,
    shares NUMERIC(30, 0) NOT NULL DEFAULT 0,
    collateral_deposited NUMERIC(30, 0) DEFAULT 0,
    collateral_withdrawn NUMERIC(30, 0) DEFAULT 0,
    fees_earned NUMERIC(30, 0) DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT liquidity_positions_unique_user_market UNIQUE (user_id, market_id),
    CONSTRAINT liquidity_positions_shares_check CHECK (shares >= 0)
);

CREATE INDEX idx_liquidity_positions_user_id ON liquidity_positions(user_id);
CREATE INDEX idx_liquidity_positions_market_id ON liquidity_positions(market_id);

COMMENT ON TABLE liquidity_positions IS 'Liquidity provider positions';

-- ----------------------------------------------------------------------------
-- LIQUIDITY_EVENTS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE liquidity_events (
    id BIGSERIAL PRIMARY KEY,
    liquidity_position_id BIGINT NOT NULL REFERENCES liquidity_positions(id) ON DELETE CASCADE,
    event_type VARCHAR(10) NOT NULL,
    collateral_amount NUMERIC(30, 0) NOT NULL,
    shares_amount NUMERIC(30, 0) NOT NULL,
    tx_hash VARCHAR(66) NOT NULL,
    block_number BIGINT NOT NULL,
    block_timestamp TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT liquidity_events_type_check CHECK (event_type IN ('ADD', 'REMOVE')),
    CONSTRAINT liquidity_events_tx_hash_check CHECK (tx_hash ~ '^0x[a-fA-F0-9]{64}$')
);

CREATE INDEX idx_liquidity_events_position_id ON liquidity_events(liquidity_position_id);
CREATE INDEX idx_liquidity_events_tx_hash ON liquidity_events(tx_hash);
CREATE INDEX idx_liquidity_events_block_timestamp ON liquidity_events(block_timestamp);

COMMENT ON TABLE liquidity_events IS 'Add/remove liquidity history';

-- ----------------------------------------------------------------------------
-- DISPUTES TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE disputes (
    id BIGSERIAL PRIMARY KEY,
    public_id UUID NOT NULL DEFAULT uuid_generate_v4() UNIQUE,
    market_id BIGINT NOT NULL,
    question_id VARCHAR(66) NOT NULL,
    requester_address VARCHAR(42) NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    ruling BOOLEAN,
    resolved_by VARCHAR(42),
    resolved_at TIMESTAMPTZ,
    tx_hash VARCHAR(66) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT disputes_status_check CHECK (status IN ('PENDING', 'RESOLVED', 'REJECTED')),
    CONSTRAINT disputes_question_id_check CHECK (question_id ~ '^0x[a-fA-F0-9]{64}$'),
    CONSTRAINT disputes_requester_check CHECK (requester_address ~ '^0x[a-fA-F0-9]{40}$'),
    CONSTRAINT disputes_tx_hash_check CHECK (tx_hash ~ '^0x[a-fA-F0-9]{64}$')
);

CREATE INDEX idx_disputes_market_id ON disputes(market_id);
CREATE INDEX idx_disputes_question_id ON disputes(question_id);
CREATE INDEX idx_disputes_status ON disputes(status);
CREATE INDEX idx_disputes_created_at ON disputes(created_at);

COMMENT ON TABLE disputes IS 'Market dispute records';

-- ----------------------------------------------------------------------------
-- ORACLE_EVENTS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE oracle_events (
    id BIGSERIAL PRIMARY KEY,
    question_id VARCHAR(66) NOT NULL,
    market_id BIGINT NOT NULL,
    outcome INTEGER NOT NULL,
    resolved BOOLEAN NOT NULL DEFAULT TRUE,
    resolver_address VARCHAR(42),
    tx_hash VARCHAR(66) NOT NULL,
    block_number BIGINT NOT NULL,
    block_timestamp TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT oracle_events_question_id_check CHECK (question_id ~ '^0x[a-fA-F0-9]{64}$'),
    CONSTRAINT oracle_events_tx_hash_check CHECK (tx_hash ~ '^0x[a-fA-F0-9]{64}$')
);

CREATE INDEX idx_oracle_events_question_id ON oracle_events(question_id);
CREATE INDEX idx_oracle_events_market_id ON oracle_events(market_id);
CREATE INDEX idx_oracle_events_tx_hash ON oracle_events(tx_hash);
CREATE INDEX idx_oracle_events_block_number ON oracle_events(block_number);

COMMENT ON TABLE oracle_events IS 'Oracle resolution tracking';

-- ----------------------------------------------------------------------------
-- PROTOCOL_FEES TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE protocol_fees (
    id BIGSERIAL PRIMARY KEY,
    market_id BIGINT NOT NULL,
    trade_id BIGINT NOT NULL,
    fee_amount NUMERIC(30, 0) NOT NULL,
    fee_percentage INTEGER NOT NULL,
    collected_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT protocol_fees_amount_check CHECK (fee_amount >= 0),
    CONSTRAINT protocol_fees_percentage_check CHECK (fee_percentage >= 0 AND fee_percentage <= 10000)
);

CREATE INDEX idx_protocol_fees_market_id ON protocol_fees(market_id);
CREATE INDEX idx_protocol_fees_trade_id ON protocol_fees(trade_id);
CREATE INDEX idx_protocol_fees_collected_at ON protocol_fees(collected_at);

COMMENT ON TABLE protocol_fees IS 'Fee collection tracking';
COMMENT ON COLUMN protocol_fees.fee_percentage IS 'Fee in basis points (1 bps = 0.01%)';

-- ----------------------------------------------------------------------------
-- BLOCKCHAIN_EVENTS TABLE (PARTITIONED)
-- ----------------------------------------------------------------------------
CREATE TABLE blockchain_events (
    id BIGSERIAL,
    event_name VARCHAR(50) NOT NULL,
    contract_address VARCHAR(42) NOT NULL,
    tx_hash VARCHAR(66) NOT NULL,
    log_index INTEGER NOT NULL,
    block_number BIGINT NOT NULL,
    block_timestamp TIMESTAMPTZ NOT NULL,
    event_data JSONB,
    processed BOOLEAN DEFAULT FALSE,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id, block_number),
    
    CONSTRAINT blockchain_events_contract_check CHECK (contract_address ~ '^0x[a-fA-F0-9]{40}$'),
    CONSTRAINT blockchain_events_tx_hash_check CHECK (tx_hash ~ '^0x[a-fA-F0-9]{64}$')
) PARTITION BY RANGE (block_number);

-- Create initial partitions for blockchain_events (100k blocks each)
CREATE TABLE blockchain_events_0000 PARTITION OF blockchain_events
    FOR VALUES FROM (0) TO (100000);
CREATE TABLE blockchain_events_0001 PARTITION OF blockchain_events
    FOR VALUES FROM (100000) TO (200000);
CREATE TABLE blockchain_events_0002 PARTITION OF blockchain_events
    FOR VALUES FROM (200000) TO (300000);
CREATE TABLE blockchain_events_0003 PARTITION OF blockchain_events
    FOR VALUES FROM (300000) TO (400000);
CREATE TABLE blockchain_events_0004 PARTITION OF blockchain_events
    FOR VALUES FROM (400000) TO (500000);

-- Indexes on partitioned table
CREATE INDEX idx_blockchain_events_contract ON blockchain_events(contract_address);
CREATE INDEX idx_blockchain_events_block_number ON blockchain_events(block_number);
CREATE INDEX idx_blockchain_events_event_name ON blockchain_events(event_name);
CREATE INDEX idx_blockchain_events_processed ON blockchain_events(processed) WHERE processed = FALSE;
CREATE INDEX idx_blockchain_events_tx_hash ON blockchain_events(tx_hash);
CREATE INDEX idx_blockchain_events_block_log ON blockchain_events(block_number, log_index);

COMMENT ON TABLE blockchain_events IS 'Raw blockchain event log for idempotent processing';
COMMENT ON COLUMN blockchain_events.processed IS 'Flag for indexer queue management';

-- ----------------------------------------------------------------------------
-- AUDIT_LOG TABLE (PARTITIONED)
-- ----------------------------------------------------------------------------
CREATE TABLE audit_log (
    id BIGSERIAL,
    table_name VARCHAR(50) NOT NULL,
    record_id BIGINT NOT NULL,
    operation VARCHAR(10) NOT NULL,
    old_data JSONB,
    new_data JSONB,
    changed_by VARCHAR(100),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id, changed_at),
    
    CONSTRAINT audit_log_operation_check CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE'))
) PARTITION BY RANGE (changed_at);

-- Create initial partitions for audit_log (6 months)
CREATE TABLE audit_log_2026_01 PARTITION OF audit_log
    FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE audit_log_2026_02 PARTITION OF audit_log
    FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE audit_log_2026_03 PARTITION OF audit_log
    FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE audit_log_2026_04 PARTITION OF audit_log
    FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE audit_log_2026_05 PARTITION OF audit_log
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE audit_log_2026_06 PARTITION OF audit_log
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

-- Indexes on partitioned table
CREATE INDEX idx_audit_log_table_name ON audit_log(table_name);
CREATE INDEX idx_audit_log_record_id ON audit_log(record_id);
CREATE INDEX idx_audit_log_changed_at ON audit_log(changed_at);

COMMENT ON TABLE audit_log IS 'Audit trail for critical table changes';

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================
