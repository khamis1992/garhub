-- Migration: 001_initial_setup
-- Description: Initialize database with migration tracking and basic setup
-- Created: 2024-12-04
-- Checksum: abc123def456789

BEGIN;

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- Create migration tracking table
CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    execution_time_ms INTEGER,
    checksum VARCHAR(64),
    notes TEXT
);

-- Create database users and roles
CREATE ROLE garhub_app WITH LOGIN PASSWORD 'secure_password_here';
CREATE ROLE garhub_readonly;
CREATE ROLE garhub_admin;

-- Grant basic permissions
GRANT garhub_app TO garhub_admin;
GRANT garhub_readonly TO garhub_admin;

-- Record this migration
INSERT INTO schema_migrations (version, name, execution_time_ms, checksum)
VALUES ('001_initial_setup', 'Initial database setup', 0, 'abc123def456789');

COMMIT;