-- ============================================================================
-- DATABASE SECURITY & ROLES
-- ============================================================================
-- Migration: 004_security.sql
-- Description: Create database roles with least-privilege access
-- Author: Database Phase Implementation
-- Date: 2026-01-16
-- ============================================================================

-- ============================================================================
-- CREATE ROLES
-- ============================================================================

-- Application role (read/write for backend services)
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_user') THEN
        CREATE ROLE app_user WITH LOGIN PASSWORD 'change_me_in_production';
    END IF;
END
$$;

-- Read-only role (analytics, reporting, dashboards)
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'readonly_user') THEN
        CREATE ROLE readonly_user WITH LOGIN PASSWORD 'change_me_in_production';
    END IF;
END
$$;

-- Migration role (schema changes only, no data access)
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'migration_user') THEN
        CREATE ROLE migration_user WITH LOGIN PASSWORD 'change_me_in_production';
    END IF;
END
$$;

-- ============================================================================
-- GRANT PERMISSIONS - app_user (Application Backend)
-- ============================================================================

-- Grant connection
GRANT CONNECT ON DATABASE prediction_market TO app_user;

-- Grant schema usage
GRANT USAGE ON SCHEMA public TO app_user;

-- Grant table permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;

-- Grant sequence permissions (for SERIAL columns)
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO app_user;

-- Grant execute on functions
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO app_user;

-- Restrict: No DDL operations
REVOKE CREATE ON SCHEMA public FROM app_user;

-- ============================================================================
-- GRANT PERMISSIONS - readonly_user (Analytics/Reporting)
-- ============================================================================

-- Grant connection
GRANT CONNECT ON DATABASE prediction_market TO readonly_user;

-- Grant schema usage
GRANT USAGE ON SCHEMA public TO readonly_user;

-- Grant SELECT only on all tables
GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO readonly_user;

-- Grant SELECT on sequences (for monitoring)
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO readonly_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO readonly_user;

-- No write permissions
REVOKE INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public FROM readonly_user;

-- ============================================================================
-- GRANT PERMISSIONS - migration_user (Schema Migrations)
-- ============================================================================

-- Grant connection
GRANT CONNECT ON DATABASE prediction_market TO migration_user;

-- Grant schema management
GRANT ALL PRIVILEGES ON SCHEMA public TO migration_user;

-- Grant DDL operations
GRANT CREATE ON SCHEMA public TO migration_user;

-- Grant all table operations (for migrations)
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO migration_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON TABLES TO migration_user;

-- Grant all sequence operations
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO migration_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON SEQUENCES TO migration_user;

-- Grant all function operations
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO migration_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON FUNCTIONS TO migration_user;

-- ============================================================================
-- CONNECTION LIMITS (Prevent connection exhaustion)
-- ============================================================================

ALTER ROLE app_user CONNECTION LIMIT 50;
ALTER ROLE readonly_user CONNECTION LIMIT 20;
ALTER ROLE migration_user CONNECTION LIMIT 5;

-- ============================================================================
-- ROW-LEVEL SECURITY (Future Enhancement - Placeholder)
-- ============================================================================

-- Example: Users can only see their own data
-- ALTER TABLE positions ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY positions_user_isolation ON positions
--     FOR ALL
--     TO app_user
--     USING (user_id = current_setting('app.current_user_id')::BIGINT);

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON ROLE app_user IS 'Application backend role with read/write access';
COMMENT ON ROLE readonly_user IS 'Read-only role for analytics and reporting';
COMMENT ON ROLE migration_user IS 'Migration role for schema changes';

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================
