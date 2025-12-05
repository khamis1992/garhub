-- Migration: 011_enable_row_level_security
-- Description: Enable Row Level Security (RLS) and create security policies
-- Created: 2024-12-04
-- Checksum: rls789security123

BEGIN;

-- Enable Row Level Security on multi-tenant tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Create application roles
CREATE ROLE IF NOT EXISTS authenticated_users;
CREATE ROLE IF NOT EXISTS admin_users;
CREATE ROLE IF NOT EXISTS marketplace_admins;
CREATE ROLE IF NOT EXISTS catalog_managers;
CREATE ROLE IF NOT EXISTS read_only_users;

-- Grant basic read permissions
GRANT SELECT ON parts, parts_categories, parts_brands, vehicle_makes, vehicle_models,
       part_compatibility TO authenticated_users;

-- Grant order-related permissions
GRANT SELECT, INSERT, UPDATE ON orders, order_items, order_payments TO authenticated_users;
GRANT SELECT, INSERT, UPDATE ON shopping_carts, shopping_cart_items TO authenticated_users;

-- Grant inventory permissions (tenant-specific)
GRANT SELECT, INSERT, UPDATE, DELETE ON inventory_items TO authenticated_users;
GRANT SELECT, INSERT, UPDATE, DELETE ON marketplace_listings TO authenticated_users;
GRANT SELECT, INSERT, UPDATE, DELETE ON listing_images, bulk_pricing_tiers TO authenticated_users;

-- Grant user management permissions
GRANT SELECT, INSERT, UPDATE ON users, addresses, user_preferences TO authenticated_users;

-- Admin permissions
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO admin_users;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO admin_users;

-- Catalog manager permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON parts, parts_categories, parts_brands TO catalog_managers;
GRANT SELECT, INSERT, UPDATE, DELETE ON part_compatibility, parts_interchange TO catalog_managers;

-- Read-only permissions for reporting
GRANT SELECT ON parts_catalog_summary, seller_performance_metrics,
       product_performance_analytics, vin_compatibility_stats TO read_only_users;

-- RLS policy for users table - users can only see their own data
CREATE POLICY users_tenant_isolation ON users
    FOR ALL
    TO authenticated_users
    USING (tenant_id = current_setting('app.tenant_id')::UUID);

-- RLS policy for addresses - users can see addresses they own
CREATE POLICY addresses_user_access ON addresses
    FOR ALL
    TO authenticated_users
    USING (
        user_id = current_setting('app.current_user_id')::UUID OR
        tenant_id = current_setting('app.tenant_id')::UUID
    );

-- RLS policy for inventory items - tenant isolation
CREATE POLICY inventory_tenant_isolation ON inventory_items
    FOR ALL
    TO authenticated_users
    USING (tenant_id = current_setting('app.tenant_id')::UUID);

-- RLS policy for marketplace listings - public read access, tenant write access
CREATE POLICY listings_public_read ON marketplace_listings
    FOR SELECT
    TO public
    USING (status = 'active' AND quantity_available > 0);

CREATE POLICY listings_tenant_write ON marketplace_listings
    FOR ALL
    TO authenticated_users
    USING (tenant_id = current_setting('app.tenant_id')::UUID);

-- RLS policy for orders - users can see their own orders, admins can see all
CREATE POLICY orders_user_access ON orders
    FOR SELECT
    TO authenticated_users
    USING (
        user_id = current_setting('app.current_user_id')::UUID OR
        tenant_id = current_setting('app.tenant_id')::UUID
    );

CREATE POLICY orders_admin_access ON orders
    FOR SELECT
    TO admin_users
    USING (true);

-- RLS policy for parts catalog - read access for all, write access for admins
CREATE POLICY parts_read_all ON parts
    FOR SELECT
    TO public
    USING (status = 'active');

CREATE POLICY parts_write_admins ON parts
    FOR ALL
    TO admin_users
    USING (true);

-- Record migration
INSERT INTO schema_migrations (version, name, execution_time_ms, checksum)
VALUES ('011_enable_row_level_security', 'Enable Row Level Security and create policies', 0, 'rls789security123');

COMMIT;