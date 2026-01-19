-- ============================================================================
-- DEVELOPMENT SEED DATA
-- ============================================================================
-- File: dev_seed.sql
-- Description: Seed database with test data for development
-- Author: Database Phase Implementation
-- Date: 2026-01-16
-- ============================================================================

-- Clear existing data (development only!)
TRUNCATE TABLE 
    audit_log,
    blockchain_events,
    protocol_fees,
    oracle_events,
    disputes,
    liquidity_events,
    liquidity_positions,
    trades,
    positions,
    markets,
    users
CASCADE;

-- Reset sequences
ALTER SEQUENCE users_id_seq RESTART WITH 1;
ALTER SEQUENCE markets_id_seq RESTART WITH 1;
ALTER SEQUENCE positions_id_seq RESTART WITH 1;
ALTER SEQUENCE trades_id_seq RESTART WITH 1;
ALTER SEQUENCE liquidity_positions_id_seq RESTART WITH 1;
ALTER SEQUENCE liquidity_events_id_seq RESTART WITH 1;
ALTER SEQUENCE disputes_id_seq RESTART WITH 1;
ALTER SEQUENCE oracle_events_id_seq RESTART WITH 1;
ALTER SEQUENCE protocol_fees_id_seq RESTART WITH 1;
ALTER SEQUENCE blockchain_events_id_seq RESTART WITH 1;
ALTER SEQUENCE audit_log_id_seq RESTART WITH 1;

-- ============================================================================
-- SEED USERS
-- ============================================================================

INSERT INTO users (wallet_address, username, total_volume, total_profit, created_at) VALUES
('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1', 'alice_trader', 0, 0, '2026-01-01 10:00:00+00'),
('0x5A0b54D5dc17e0AadC383d2db43B0a0D3E029c4c', 'bob_whale', 0, 0, '2026-01-02 11:00:00+00'),
('0x1234567890123456789012345678901234567890', 'charlie_lp', 0, 0, '2026-01-03 12:00:00+00'),
('0xabcdefabcdefabcdefabcdefabcdefabcdefabcd', 'dave_degen', 0, 0, '2026-01-04 13:00:00+00'),
('0x9876543210987654321098765432109876543210', 'eve_analyst', 0, 0, '2026-01-05 14:00:00+00');

-- ============================================================================
-- SEED MARKETS
-- ============================================================================

INSERT INTO markets (
    contract_address, 
    question_id, 
    factory_address,
    title, 
    description,
    category,
    market_type,
    outcome_tokens, 
    collateral_token,
    resolution_timestamp, 
    resolved,
    total_volume,
    total_liquidity,
    outcome_reserves,
    created_at
) VALUES
(
    '0x1111111111111111111111111111111111111111',
    '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    '0xfafafafafafafafafafafafafafafafafafafafa',
    'Will Bitcoin reach $100,000 by end of 2026?',
    'This market resolves to YES if Bitcoin (BTC) trades at or above $100,000 on any major exchange by December 31, 2026 23:59:59 UTC.',
    'Crypto',
    'BINARY',
    '["NO", "YES"]',
    '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    '2026-12-31 23:59:59+00',
    FALSE,
    0,
    10000000000000000000,
    '{"0": "10000000000000000000", "1": "10000000000000000000"}',
    '2026-01-10 08:00:00+00'
),
(
    '0x2222222222222222222222222222222222222222',
    '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    '0xfafafafafafafafafafafafafafafafafafafafa',
    'Will Ethereum merge to PoS be successful?',
    'Resolves YES if Ethereum successfully completes the merge to Proof of Stake without major issues.',
    'Crypto',
    'BINARY',
    '["NO", "YES"]',
    '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    '2026-06-30 23:59:59+00',
    FALSE,
    0,
    5000000000000000000,
    '{"0": "5000000000000000000", "1": "5000000000000000000"}',
    '2026-01-11 09:00:00+00'
),
(
    '0x3333333333333333333333333333333333333333',
    '0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
    '0xfafafafafafafafafafafafafafafafafafafafa',
    'Will AI surpass human intelligence by 2030?',
    'This market resolves to YES if a credible AI research organization declares AGI has been achieved by 2030.',
    'Technology',
    'BINARY',
    '["NO", "YES"]',
    '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    '2030-12-31 23:59:59+00',
    FALSE,
    0,
    20000000000000000000,
    '{"0": "20000000000000000000", "1": "20000000000000000000"}',
    '2026-01-12 10:00:00+00'
),
(
    '0x4444444444444444444444444444444444444444',
    '0xdddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd',
    '0xfafafafafafafafafafafafafafafafafafafafa',
    'Will SpaceX land humans on Mars by 2028?',
    'Resolves YES if SpaceX successfully lands humans on Mars surface by December 31, 2028.',
    'Space',
    'BINARY',
    '["NO", "YES"]',
    '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    '2028-12-31 23:59:59+00',
    FALSE,
    0,
    15000000000000000000,
    '{"0": "15000000000000000000", "1": "15000000000000000000"}',
    '2026-01-13 11:00:00+00'
),
(
    '0x5555555555555555555555555555555555555555',
    '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',
    '0xfafafafafafafafafafafafafafafafafafafafa',
    'Will global temperatures rise by 1.5°C by 2027?',
    'Resolves YES if global average temperature anomaly exceeds 1.5°C above pre-industrial levels.',
    'Climate',
    'BINARY',
    '["NO", "YES"]',
    '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    '2027-12-31 23:59:59+00',
    FALSE,
    0,
    8000000000000000000,
    '{"0": "8000000000000000000", "1": "8000000000000000000"}',
    '2026-01-14 12:00:00+00'
);

-- ============================================================================
-- SEED TRADES
-- ============================================================================

-- Alice buys YES on Bitcoin market
INSERT INTO trades (
    user_id, market_id, outcome_index, trade_type,
    collateral_amount, shares_amount, price, fee_amount,
    tx_hash, log_index, block_number, block_timestamp, created_at
) VALUES
(1, 1, 1, 'BUY', 
 1000000000000000000, 950000000000000000, 0.52, 50000000000000000,
 '0xabc1111111111111111111111111111111111111111111111111111111111111', 0,
 100001, '2026-01-15 10:00:00+00', '2026-01-15 10:00:00+00'),

-- Bob buys NO on Bitcoin market
(2, 1, 0, 'BUY',
 2000000000000000000, 1900000000000000000, 0.48, 100000000000000000,
 '0xabc2222222222222222222222222222222222222222222222222222222222222', 0,
 100002, '2026-01-15 11:00:00+00', '2026-01-15 11:00:00+00'),

-- Charlie buys YES on Ethereum market
(3, 2, 1, 'BUY',
 500000000000000000, 475000000000000000, 0.51, 25000000000000000,
 '0xabc3333333333333333333333333333333333333333333333333333333333333', 0,
 100003, '2026-01-15 12:00:00+00', '2026-01-15 12:00:00+00'),

-- Dave buys YES on AI market
(4, 3, 1, 'BUY',
 3000000000000000000, 2850000000000000000, 0.53, 150000000000000000,
 '0xabc4444444444444444444444444444444444444444444444444444444444444', 0,
 100004, '2026-01-15 13:00:00+00', '2026-01-15 13:00:00+00'),

-- Eve buys NO on SpaceX market
(5, 4, 0, 'BUY',
 1500000000000000000, 1425000000000000000, 0.49, 75000000000000000,
 '0xabc5555555555555555555555555555555555555555555555555555555555555', 0,
 100005, '2026-01-15 14:00:00+00', '2026-01-15 14:00:00+00');

-- ============================================================================
-- SEED POSITIONS
-- ============================================================================

INSERT INTO positions (user_id, market_id, outcome_index, shares, avg_entry_price, realized_profit, last_updated_at) VALUES
(1, 1, 1, 950000000000000000, 0.52, 0, '2026-01-15 10:00:00+00'),
(2, 1, 0, 1900000000000000000, 0.48, 0, '2026-01-15 11:00:00+00'),
(3, 2, 1, 475000000000000000, 0.51, 0, '2026-01-15 12:00:00+00'),
(4, 3, 1, 2850000000000000000, 0.53, 0, '2026-01-15 13:00:00+00'),
(5, 4, 0, 1425000000000000000, 0.49, 0, '2026-01-15 14:00:00+00');

-- ============================================================================
-- SEED LIQUIDITY POSITIONS
-- ============================================================================

INSERT INTO liquidity_positions (user_id, market_id, shares, collateral_deposited, collateral_withdrawn, fees_earned, created_at) VALUES
(3, 1, 10000000000000000000, 10000000000000000000, 0, 0, '2026-01-10 08:00:00+00'),
(3, 2, 5000000000000000000, 5000000000000000000, 0, 0, '2026-01-11 09:00:00+00');

-- ============================================================================
-- SEED LIQUIDITY EVENTS
-- ============================================================================

INSERT INTO liquidity_events (liquidity_position_id, event_type, collateral_amount, shares_amount, tx_hash, block_number, block_timestamp) VALUES
(1, 'ADD', 10000000000000000000, 10000000000000000000, 
 '0xdef1111111111111111111111111111111111111111111111111111111111111', 
 99001, '2026-01-10 08:00:00+00'),
(2, 'ADD', 5000000000000000000, 5000000000000000000,
 '0xdef2222222222222222222222222222222222222222222222222222222222222',
 99002, '2026-01-11 09:00:00+00');

-- ============================================================================
-- SEED BLOCKCHAIN EVENTS
-- ============================================================================

INSERT INTO blockchain_events (
    event_name, contract_address, tx_hash, log_index, 
    block_number, block_timestamp, event_data, processed
) VALUES
('MarketCreated', '0xfafafafafafafafafafafafafafafafafafafafa',
 '0x1111111111111111111111111111111111111111111111111111111111111111', 0,
 99000, '2026-01-10 08:00:00+00', 
 '{"market": "0x1111111111111111111111111111111111111111", "questionId": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}',
 TRUE),

('SharesBought', '0x1111111111111111111111111111111111111111',
 '0xabc1111111111111111111111111111111111111111111111111111111111111', 0,
 100001, '2026-01-15 10:00:00+00',
 '{"buyer": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1", "outcomeIndex": 1, "amountIn": "1000000000000000000", "sharesOut": "950000000000000000"}',
 TRUE),

('SharesBought', '0x1111111111111111111111111111111111111111',
 '0xabc2222222222222222222222222222222222222222222222222222222222222', 0,
 100002, '2026-01-15 11:00:00+00',
 '{"buyer": "0x5A0b54D5dc17e0AadC383d2db43B0a0D3E029c4c", "outcomeIndex": 0, "amountIn": "2000000000000000000", "sharesOut": "1900000000000000000"}',
 TRUE);

-- ============================================================================
-- SEED PROTOCOL FEES
-- ============================================================================

INSERT INTO protocol_fees (market_id, trade_id, fee_amount, fee_percentage, collected_at) VALUES
(1, 1, 50000000000000000, 500, '2026-01-15 10:00:00+00'),
(1, 2, 100000000000000000, 500, '2026-01-15 11:00:00+00'),
(2, 3, 25000000000000000, 500, '2026-01-15 12:00:00+00'),
(3, 4, 150000000000000000, 500, '2026-01-15 13:00:00+00'),
(4, 5, 75000000000000000, 500, '2026-01-15 14:00:00+00');

-- ============================================================================
-- REFRESH MATERIALIZED VIEWS
-- ============================================================================

REFRESH MATERIALIZED VIEW mview_leaderboard;
REFRESH MATERIALIZED VIEW mview_market_analytics;

-- ============================================================================
-- SEED COMPLETE
-- ============================================================================

SELECT 'Seed data loaded successfully!' AS status,
       (SELECT COUNT(*) FROM users) AS users_count,
       (SELECT COUNT(*) FROM markets) AS markets_count,
       (SELECT COUNT(*) FROM trades) AS trades_count,
       (SELECT COUNT(*) FROM positions) AS positions_count;
