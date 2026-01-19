-- ============================================================================
-- VIEWS, MATERIALIZED VIEWS & TRIGGERS
-- ============================================================================
-- Migration: 003_views_triggers.sql
-- Description: Create views, materialized views, and triggers
-- Author: Database Phase Implementation
-- Date: 2026-01-16
-- ============================================================================

-- ============================================================================
-- REGULAR VIEWS
-- ============================================================================

-- ----------------------------------------------------------------------------
-- VIEW: User Portfolio
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW view_user_portfolio AS
SELECT 
    u.id AS user_id,
    u.public_id AS user_public_id,
    u.wallet_address,
    u.username,
    COUNT(DISTINCT p.market_id) AS active_markets_count,
    SUM(p.shares * p.avg_entry_price) AS total_invested,
    u.total_volume,
    u.total_profit,
    COALESCE(SUM(p.realized_profit), 0) AS total_realized_profit,
    u.created_at AS user_since
FROM users u
LEFT JOIN positions p ON u.id = p.user_id AND p.shares > 0
GROUP BY u.id, u.public_id, u.wallet_address, u.username, u.total_volume, u.total_profit, u.created_at;

COMMENT ON VIEW view_user_portfolio IS 'User portfolio summary with positions and P&L';

-- ----------------------------------------------------------------------------
-- VIEW: Market Statistics
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW view_market_stats AS
SELECT 
    m.id AS market_id,
    m.public_id AS market_public_id,
    m.contract_address,
    m.title,
    m.category,
    m.market_type,
    m.total_volume,
    m.total_liquidity,
    m.resolved,
    m.winning_outcome,
    m.resolution_timestamp,
    m.outcome_reserves,
    -- Calculate current prices from reserves
    CASE 
        WHEN m.outcome_reserves IS NOT NULL AND 
             (m.outcome_reserves->0)::numeric > 0 AND 
             (m.outcome_reserves->1)::numeric > 0
        THEN ROUND(
            (m.outcome_reserves->1)::numeric / 
            ((m.outcome_reserves->0)::numeric + (m.outcome_reserves->1)::numeric),
            6
        )
        ELSE 0.5
    END AS current_price_outcome_0,
    COUNT(DISTINCT t.user_id) AS unique_traders,
    COUNT(t.id) AS trade_count,
    MAX(t.block_timestamp) AS last_trade_at,
    m.created_at
FROM markets m
LEFT JOIN trades t ON m.id = t.market_id
GROUP BY m.id, m.public_id, m.contract_address, m.title, m.category, m.market_type,
         m.total_volume, m.total_liquidity, m.resolved, m.winning_outcome, 
         m.resolution_timestamp, m.outcome_reserves, m.created_at;

COMMENT ON VIEW view_market_stats IS 'Market statistics with current prices and activity metrics';

-- ----------------------------------------------------------------------------
-- VIEW: Active Markets
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW view_active_markets AS
SELECT 
    m.id,
    m.public_id,
    m.contract_address,
    m.title,
    m.description,
    m.category,
    m.total_volume,
    m.total_liquidity,
    m.resolution_timestamp,
    m.outcome_tokens,
    m.created_at,
    -- Days until resolution
    EXTRACT(EPOCH FROM (m.resolution_timestamp - CURRENT_TIMESTAMP)) / 86400 AS days_until_resolution
FROM markets m
WHERE m.resolved = FALSE 
  AND m.resolution_timestamp > CURRENT_TIMESTAMP
ORDER BY m.total_volume DESC;

COMMENT ON VIEW view_active_markets IS 'Active markets sorted by volume';

-- ----------------------------------------------------------------------------
-- VIEW: User Trade History
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW view_user_trades AS
SELECT 
    t.id,
    t.public_id,
    t.user_id,
    u.wallet_address,
    t.market_id,
    m.title AS market_title,
    t.outcome_index,
    t.trade_type,
    t.collateral_amount,
    t.shares_amount,
    t.price,
    t.fee_amount,
    t.tx_hash,
    t.block_timestamp,
    t.created_at
FROM trades t
JOIN users u ON t.user_id = u.id
JOIN markets m ON t.market_id = m.id
ORDER BY t.created_at DESC;

COMMENT ON VIEW view_user_trades IS 'User trade history with market details';

-- ============================================================================
-- MATERIALIZED VIEWS (Refreshed periodically)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- MATERIALIZED VIEW: Leaderboard
-- ----------------------------------------------------------------------------
CREATE MATERIALIZED VIEW mview_leaderboard AS
SELECT 
    u.id AS user_id,
    u.public_id AS user_public_id,
    u.wallet_address,
    u.username,
    u.total_volume,
    u.total_profit,
    COUNT(DISTINCT t.market_id) AS markets_traded,
    COUNT(t.id) AS total_trades,
    -- Win rate calculation (positions with profit)
    ROUND(
        100.0 * COUNT(DISTINCT CASE WHEN p.realized_profit > 0 THEN p.id END) / 
        NULLIF(COUNT(DISTINCT p.id), 0),
        2
    ) AS win_rate_percent,
    -- ROI calculation
    CASE 
        WHEN u.total_volume > 0 
        THEN ROUND(100.0 * u.total_profit / u.total_volume, 2)
        ELSE 0
    END AS roi_percent,
    MAX(t.block_timestamp) AS last_trade_at,
    u.created_at
FROM users u
LEFT JOIN trades t ON u.id = t.user_id
LEFT JOIN positions p ON u.id = p.user_id
WHERE u.total_volume > 0
GROUP BY u.id, u.public_id, u.wallet_address, u.username, u.total_volume, u.total_profit, u.created_at
ORDER BY u.total_profit DESC;

CREATE UNIQUE INDEX idx_mview_leaderboard_user_id ON mview_leaderboard(user_id);
CREATE INDEX idx_mview_leaderboard_profit ON mview_leaderboard(total_profit DESC);
CREATE INDEX idx_mview_leaderboard_volume ON mview_leaderboard(total_volume DESC);

COMMENT ON MATERIALIZED VIEW mview_leaderboard IS 'Top traders by profit, volume, win rate - refresh every 5 minutes';

-- ----------------------------------------------------------------------------
-- MATERIALIZED VIEW: Market Analytics (Hourly aggregates)
-- ----------------------------------------------------------------------------
CREATE MATERIALIZED VIEW mview_market_analytics AS
SELECT 
    m.id AS market_id,
    m.public_id AS market_public_id,
    m.title,
    DATE_TRUNC('hour', t.block_timestamp) AS hour,
    COUNT(t.id) AS trade_count,
    SUM(t.collateral_amount) AS volume,
    AVG(t.price) AS avg_price,
    MIN(t.price) AS min_price,
    MAX(t.price) AS max_price,
    COUNT(DISTINCT t.user_id) AS unique_traders
FROM markets m
JOIN trades t ON m.id = t.market_id
GROUP BY m.id, m.public_id, m.title, DATE_TRUNC('hour', t.block_timestamp)
ORDER BY m.id, hour DESC;

CREATE INDEX idx_mview_market_analytics_market_hour ON mview_market_analytics(market_id, hour DESC);

COMMENT ON MATERIALIZED VIEW mview_market_analytics IS 'Hourly market analytics - refresh every 15 minutes';

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- ----------------------------------------------------------------------------
-- TRIGGER: Auto-update updated_at timestamp
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at_users
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_updated_at_liquidity_positions
    BEFORE UPDATE ON liquidity_positions
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_updated_at();

COMMENT ON FUNCTION trigger_set_updated_at IS 'Auto-updates updated_at column on row modification';

-- ----------------------------------------------------------------------------
-- TRIGGER: Audit Log (Track changes to critical tables)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trigger_audit_log()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO audit_log (table_name, record_id, operation, new_data, changed_by)
        VALUES (TG_TABLE_NAME, NEW.id, 'INSERT', row_to_json(NEW), current_user);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO audit_log (table_name, record_id, operation, old_data, new_data, changed_by)
        VALUES (TG_TABLE_NAME, NEW.id, 'UPDATE', row_to_json(OLD), row_to_json(NEW), current_user);
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO audit_log (table_name, record_id, operation, old_data, changed_by)
        VALUES (TG_TABLE_NAME, OLD.id, 'DELETE', row_to_json(OLD), current_user);
        RETURN OLD;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Apply audit logging to critical tables
CREATE TRIGGER audit_markets
    AFTER INSERT OR UPDATE OR DELETE ON markets
    FOR EACH ROW
    EXECUTE FUNCTION trigger_audit_log();

CREATE TRIGGER audit_trades
    AFTER INSERT OR UPDATE OR DELETE ON trades
    FOR EACH ROW
    EXECUTE FUNCTION trigger_audit_log();

CREATE TRIGGER audit_positions
    AFTER INSERT OR UPDATE OR DELETE ON positions
    FOR EACH ROW
    EXECUTE FUNCTION trigger_audit_log();

COMMENT ON FUNCTION trigger_audit_log IS 'Automatically logs changes to critical tables';

-- ----------------------------------------------------------------------------
-- TRIGGER: Update user stats on trade
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trigger_update_user_stats()
RETURNS TRIGGER AS $$
BEGIN
    -- Update user total volume
    UPDATE users
    SET total_volume = total_volume + NEW.collateral_amount
    WHERE id = NEW.user_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_user_stats_on_trade
    AFTER INSERT ON trades
    FOR EACH ROW
    EXECUTE FUNCTION trigger_update_user_stats();

COMMENT ON FUNCTION trigger_update_user_stats IS 'Updates denormalized user statistics on trade';

-- ----------------------------------------------------------------------------
-- TRIGGER: Update market stats on trade
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trigger_update_market_stats()
RETURNS TRIGGER AS $$
BEGIN
    -- Update market total volume
    UPDATE markets
    SET total_volume = total_volume + NEW.collateral_amount
    WHERE id = NEW.market_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_market_stats_on_trade
    AFTER INSERT ON trades
    FOR EACH ROW
    EXECUTE FUNCTION trigger_update_market_stats();

COMMENT ON FUNCTION trigger_update_market_stats IS 'Updates denormalized market statistics on trade';

-- ----------------------------------------------------------------------------
-- TRIGGER: Validate market state transitions
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trigger_validate_market_state()
RETURNS TRIGGER AS $$
BEGIN
    -- Prevent trading after resolution
    IF OLD.resolved = TRUE AND NEW.resolved = TRUE THEN
        IF NEW.total_volume != OLD.total_volume THEN
            RAISE EXCEPTION 'Cannot modify volume on resolved market';
        END IF;
    END IF;
    
    -- Ensure winning_outcome is set when resolved
    IF NEW.resolved = TRUE AND NEW.winning_outcome IS NULL THEN
        RAISE EXCEPTION 'winning_outcome must be set when market is resolved';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER validate_market_state
    BEFORE UPDATE ON markets
    FOR EACH ROW
    EXECUTE FUNCTION trigger_validate_market_state();

COMMENT ON FUNCTION trigger_validate_market_state IS 'Prevents invalid market state transitions';

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================
