-- Migration: 009_create_indexes_views
-- Description: Create performance indexes and business intelligence views
-- Created: 2024-12-04
-- Checksum: indexes789views123

BEGIN;

-- Composite indexes for common query patterns
CREATE INDEX CONCURRENTLY idx_users_search ON users(status, role, created_at)
    INCLUDE (id, email, first_name, last_name, company_name);

CREATE INDEX CONCURRENTLY idx_parts_search_filter ON parts(status, category_id, brand_id, featured)
    INCLUDE (id, name, part_number, msrp, created_at);

CREATE INDEX CONCURRENTLY idx_compatibility_vin_lookup ON part_compatibility(
    vehicle_id, part_id, compatibility_confidence
) WHERE vehicle_id IS NOT NULL AND status = 'confirmed';

CREATE INDEX CONCURRENTLY idx_compatibility_make_model ON part_compatibility(
    make_id, model_id, part_id, compatibility_confidence
) WHERE vehicle_id IS NULL AND status = 'confirmed';

CREATE INDEX CONCURRENTLY idx_listings_marketplace_search ON marketplace_listings(
    status, featured, quantity_available
) WHERE quantity_available > 0;

CREATE INDEX CONCURRENTLY idx_orders_analytics ON orders(
    created_at, status, tenant_id
) INCLUDE (id, order_number, total_amount, user_id);

CREATE INDEX CONCURRENTLY idx_orders_fulfillment ON orders(
    fulfillment_status, created_at
) WHERE fulfillment_status IN ('pending', 'processing');

CREATE INDEX CONCURRENTLY idx_inventory_reorder ON inventory_items(
    quantity_available, reorder_level
) WHERE quantity_available <= reorder_level;

-- Full-text search indexes
CREATE INDEX CONCURRENTLY idx_parts_fulltext ON parts USING gin(
    to_tsvector('english', name || ' ' || COALESCE(description, '') || ' ' || COALESCE(array_to_string(search_keywords, ' '), ''))
);

CREATE INDEX CONCURRENTLY idx_parts_fulltext_arabic ON parts USING gin(
    to_tsvector('arabic', COALESCE(name_ar, '') || ' ' || COALESCE(description_ar, ''))
);

-- Geospatial index for location-based searches
CREATE INDEX CONCURRENTLY idx_addresses_location ON addresses USING GIST(
    point(longitude, latitude)
) WHERE longitude IS NOT NULL AND latitude IS NOT NULL;

-- Partial indexes for active records
CREATE INDEX CONCURRENTLY idx_parts_active ON parts(id, name, part_number) WHERE status = 'active';
CREATE INDEX CONCURRENTLY idx_listings_active ON marketplace_listings(id, title, base_price)
    WHERE status = 'active' AND quantity_available > 0;

-- Time-based indexes for analytics
CREATE INDEX CONCURRENTLY idx_audit_log_created_at ON audit_log(created_at DESC);
CREATE INDEX CONCURRENTLY idx_audit_log_user_entity ON audit_log(user_id, entity_type, created_at DESC)
    WHERE user_id IS NOT NULL;

-- Business Intelligence Views
CREATE VIEW parts_catalog_summary AS
SELECT
    p.id,
    p.name,
    p.part_number,
    p.status,
    c.name as category_name,
    b.name as brand_name,
    p.msrp,
    p.created_at,
    COUNT(DISTINCT pc.id) as compatibility_count,
    COUNT(DISTINCT ml.id) as listing_count,
    COALESCE(ml.min_price, p.msrp) as current_min_price,
    COALESCE(ml.max_price, p.msrp) as current_max_price,
    COALESCE(ml.total_quantity, 0) as total_available_quantity
FROM parts p
LEFT JOIN parts_categories c ON p.category_id = c.id
LEFT JOIN parts_brands b ON p.brand_id = b.id
LEFT JOIN part_compatibility pc ON p.id = pc.part_id AND pc.status = 'confirmed'
LEFT JOIN (
    SELECT
        part_id,
        MIN(base_price) as min_price,
        MAX(base_price) as max_price,
        SUM(quantity_available) as total_quantity
    FROM marketplace_listings
    WHERE status = 'active' AND quantity_available > 0
    GROUP BY part_id
) ml ON p.id = ml.part_id
GROUP BY p.id, c.name, b.name, ml.min_price, ml.max_price, ml.total_quantity;

CREATE VIEW seller_performance_metrics AS
SELECT
    t.id as tenant_id,
    t.tenant_name as seller_name,
    COUNT(DISTINCT ml.id) as total_listings,
    SUM(ml.quantity_available) as total_inventory,
    COUNT(DISTINCT o.id) as total_orders,
    SUM(o.total_amount) as total_revenue,
    AVG(o.total_amount) as average_order_value,
    COUNT(DISTINCT CASE WHEN o.status = 'delivered' THEN o.id END) as completed_orders,
    COUNT(DISTINCT CASE WHEN o.rating >= 4 THEN o.id END) as high_rated_orders,
    AVG(CASE WHEN o.rating IS NOT NULL THEN o.rating END) as average_rating,
    MIN(o.created_at) as first_order_date,
    MAX(o.created_at) as last_order_date
FROM tenants t
LEFT JOIN marketplace_listings ml ON t.id = ml.tenant_id AND ml.status = 'active'
LEFT JOIN orders o ON t.id = o.tenant_id
GROUP BY t.id, t.tenant_name;

CREATE VIEW product_performance_analytics AS
SELECT
    p.id as part_id,
    p.name as part_name,
    p.part_number,
    c.name as category_name,
    b.name as brand_name,
    COUNT(DISTINCT oi.order_id) as order_count,
    SUM(oi.quantity) as total_quantity_sold,
    SUM(oi.line_total) as total_revenue,
    AVG(oi.unit_price) as average_selling_price,
    MIN(oi.unit_price) as minimum_selling_price,
    MAX(oi.unit_price) as maximum_selling_price,
    COUNT(DISTINCT oi.order_id) FILTER (WHERE o.created_at >= NOW() - INTERVAL '30 days') as orders_last_30_days,
    COUNT(DISTINCT oi.order_id) FILTER (WHERE o.created_at >= NOW() - INTERVAL '90 days') as orders_last_90_days,
    COUNT(DISTINCT CASE WHEN o.rating >= 4 THEN o.id END) as high_rated_orders,
    AVG(CASE WHEN o.rating IS NOT NULL THEN o.rating END) as average_rating
FROM parts p
LEFT JOIN parts_categories c ON p.category_id = c.id
LEFT JOIN parts_brands b ON p.brand_id = b.id
LEFT JOIN order_items oi ON p.id = oi.part_id
LEFT JOIN orders o ON oi.order_id = o.id
GROUP BY p.id, p.name, p.part_number, c.name, b.name;

CREATE VIEW vin_compatibility_stats AS
SELECT
    vm.name as make_name,
    vmo.name as model_name,
    v.year,
    COUNT(DISTINCT pc.id) as compatible_parts_count,
    COUNT(DISTINCT pc.category_id) as categories_covered,
    COUNT(DISTINCT pb.id) as brands_covered,
    AVG(pc.compatibility_confidence) as average_confidence,
    COUNT(DISTINCT ml.id) as available_listings
FROM vehicles v
JOIN vehicle_makes vm ON v.make_id = vm.id
JOIN vehicle_models vmo ON v.model_id = vmo.id
LEFT JOIN part_compatibility pc ON v.id = pc.vehicle_id AND pc.status = 'confirmed'
LEFT JOIN parts p ON pc.part_id = p.id
LEFT JOIN parts_categories c ON p.category_id = c.id
LEFT JOIN parts_brands pb ON p.brand_id = pb.id
LEFT JOIN marketplace_listings ml ON p.id = ml.part_id AND ml.status = 'active'
GROUP BY vm.name, vmo.name, v.year
ORDER BY compatible_parts_count DESC;

-- Record migration
INSERT INTO schema_migrations (version, name, execution_time_ms, checksum)
VALUES ('009_create_indexes_views', 'Create performance indexes and business intelligence views', 0, 'indexes789views123');

COMMIT;