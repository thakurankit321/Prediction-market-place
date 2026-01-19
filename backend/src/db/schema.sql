-- Users
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    wallet_address VARCHAR(42) UNIQUE NOT NULL,
    username VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Markets
CREATE TABLE IF NOT EXISTS markets (
    id SERIAL PRIMARY KEY,
    question_id VARCHAR(66) UNIQUE NOT NULL, -- bytes32 hex string
    contract_address VARCHAR(42) NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    outcome_tokens JSONB, -- ["YES", "NO"]
    resolution_timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
    resolved BOOLEAN DEFAULT FALSE,
    winning_outcome INTEGER,
    volume_usd NUMERIC(20, 2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Positions (User holdings)
CREATE TABLE IF NOT EXISTS positions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER,
    market_id BIGINT,
    outcome_index INTEGER NOT NULL,
    shares NUMERIC(20, 0) NOT NULL DEFAULT 0,
    avg_price NUMERIC(10, 4),
    last_updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, market_id, outcome_index)
);

-- Activity / Event Log
CREATE TABLE IF NOT EXISTS market_activity (
    id SERIAL PRIMARY KEY,
    market_id BIGINT,
    user_id INTEGER,
    activity_type VARCHAR(20) NOT NULL, -- 'BUY', 'SELL', 'ADD_LIQUIDITY', 'CLAIM'
    outcome_index INTEGER,
    amount NUMERIC(20, 0),
    price NUMERIC(10, 4),
    tx_hash VARCHAR(66) NOT NULL,
    block_number INTEGER NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
