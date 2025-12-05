-- Seed Data: Test Data for Development
-- Created: 2024-12-04
-- Description: Seed test users, tenants, and sample inventory

BEGIN;

-- Create test tenant
INSERT INTO tenants (id, tenant_name, tenant_slug, tenant_type, company_name, contact_email, default_currency, status) VALUES
('550e8400-e29b-41d4-a716-446655440001', 'Test Auto Parts LLC', 'test-auto-parts-llc', 'small_business', 'Test Auto Parts LLC', 'admin@testautoparts.com', 'AED', 'active')
RETURNING id INTO test_tenant_id;

-- Create test tenant settings
INSERT INTO tenant_settings (tenant_id, commission_rate, features_enabled, pricing_rules) VALUES
(test_tenant_id, 0.0800, '{"bulk_orders": true, "b2b_pricing": true}', '{"bulk_discount_tier_1": {"min_quantity": 10, "discount_percent": 5}, "bulk_discount_tier_2": {"min_quantity": 50, "discount_percent": 10}}');

-- Create test users
INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, business_type, status, email_verified) VALUES
-- Admin user
('550e8400-e29b-41d4-a716-446655440010', test_tenant_id, 'admin@testautoparts.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6hsZYmFmMa', 'Admin', 'User', 'parts_seller', 'corporation', 'active', true),
-- Sales manager
('550e8400-e29b-41d4-a716-446655440011', test_tenant_id, 'sales@testautoparts.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6hsZYmFmMa', 'Sales', 'Manager', 'parts_seller', 'corporation', 'active', true),
-- Inventory manager
('550e8400-e29b-41d4-a716-446655440012', test_tenant_id, 'inventory@testautoparts.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6hsZYmFmMa', 'Inventory', 'Manager', 'parts_seller', 'corporation', 'active', true);

-- Create test customer tenant and user
INSERT INTO tenants (id, tenant_name, tenant_slug, tenant_type, company_name, contact_email, default_currency, status) VALUES
('550e8400-e29b-41d4-a716-446655440002', 'Test Garage', 'test-garage', 'small_business', 'Test Garage', 'owner@testgarage.com', 'AED', 'active')
RETURNING id INTO customer_tenant_id;

INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, business_type, status, email_verified) VALUES
('550e8400-e29b-41d4-a716-446655440020', customer_tenant_id, 'owner@testgarage.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6hsZYmFmMa', 'Garage', 'Owner', 'repair_shop', 'llc', 'active', true);

-- Create sample parts inventory
-- Get category and brand IDs for common parts
WITH engine_parts AS (
    SELECT pc.id as category_id, pb.id as brand_id
    FROM parts_categories pc, parts_brands pb
    WHERE pc.slug = 'engine-oil' AND pb.slug = 'mobil'
),
filters AS (
    SELECT pc.id as category_id, pb.id as brand_id
    FROM parts_categories pc, parts_brands pb
    WHERE pc.slug = 'oil-filters' AND pb.slug = 'bosch'
),
brake_parts AS (
    SELECT pc.id as category_id, pb.id as brand_id
    FROM parts_categories pc, parts_brands pb
    WHERE pc.slug = 'brakes' AND pb.slug = 'brembo'
)
INSERT INTO parts (id, category_id, brand_id, part_number, name, name_ar, description, description_ar, specifications, msrp, weight, condition, status, featured)
SELECT
    gen_random_uuid(),
    parts_data.category_id,
    parts_data.brand_id,
    parts_data.part_number,
    parts_data.name,
    parts_data.name_ar,
    parts_data.description,
    parts_data.description_ar,
    parts_data.specifications,
    parts_data.msrp,
    parts_data.weight,
    parts_data.condition,
    parts_data.status,
    parts_data.featured
FROM (VALUES
    -- Engine Oil
    (SELECT category_id, brand_id FROM engine_parts),
    'MOBIL-1-5W30',
    'Mobil 1 Synthetic Engine Oil 5W-30',
    'زيت محرك موبيل 1 صناعي 5W-30',
    'Premium full synthetic motor oil providing exceptional thermal stability and wear protection',
    'زيت محرك صناعي ممتاز يوفر استقرارًا حراريًا استثنائيًا وحماية من التآكل',
    '{"viscosity": "5W-30", "type": "full_synthetic", "volume": "1L", "api_rating": "SN", "acea_rating": "A3/B4"}',
    45.00,
    0.95,
    'new',
    'active',
    true,

    -- Oil Filter
    (SELECT category_id, brand_id FROM filters),
    'BOSCH-OIL-3323',
    'Bosch Premium Oil Filter',
    'فلتر زيت بوش الممتاز',
    'High-efficiency oil filter with advanced filtration media',
    'فلتر زيت عالي الكفاءة بوسائل ترشيح متقدمة',
    '{"type": "spin-on", "height": "65mm", "diameter": "76mm", "thread": "3/4-16 UNF"}',
    35.00,
    0.25,
    'new',
    'active',
    false,

    -- Brake Pads
    (SELECT category_id, brand_id FROM brake_parts),
    'BREMBO-P08-020',
    'Brembo Premium Brake Pads',
    'وسادات فرامل بريمبو الممتازة',
    'High-performance brake pads with superior stopping power',
    'وسادات فرامل عالية الأداء بقوة توقف فائقة',
    '{"type": "front_brake_pads", "material": "ceramic", "thickness": "12mm", "position": "front_axle"}',
    280.00,
    1.2,
    'new',
    'active',
    true
) AS parts_data(category_id, brand_id, part_number, name, name_ar, description, description_ar, specifications, msrp, weight, condition, status, featured);

-- Create sample inventory items
INSERT INTO inventory_items (id, tenant_id, part_id, sku, quantity_on_hand, quantity_available, unit_cost, list_price, minimum_price, condition, location, lead_time_days, reorder_level)
SELECT
    gen_random_uuid(),
    test_tenant_id,
    p.id,
    'INV-' || UPPER(p.part_number),
    FLOOR(RANDOM() * 100) + 10, -- Random quantity between 10-110
    FLOOR(RANDOM() * 80) + 10, -- Random available quantity between 10-90
    p.msrp * 0.6, -- 40% margin
    p.msrp,
    p.msrp * 0.85, -- 15% discount threshold
    p.condition,
    'Warehouse-A-Shelf-' || (FLOOR(RANDOM() * 20) + 1)::TEXT,
    FLOOR(RANDOM() * 7) + 1, -- 1-7 days lead time
    20
FROM parts p
WHERE p.status = 'active'
LIMIT 10;

-- Create sample marketplace listings
INSERT INTO marketplace_listings (id, tenant_id, part_id, listing_number, title, title_ar, base_price, base_currency, quantity_available, minimum_order_quantity, condition, free_shipping_threshold, status, visibility)
SELECT
    gen_random_uuid(),
    test_tenant_id,
    p.id,
    'LST-' || LPAD((FLOOR(RANDOM() * 999999) + 1)::TEXT, 6, '0'),
    p.name || ' - Premium Quality',
    p.name_ar || ' - جودة ممتازة',
    p.msrp,
    'AED',
    FLOOR(RANDOM() * 50) + 5, -- 5-55 available
    1,
    p.condition,
    p.msrp * 2, -- Free shipping for 2x price
    'active',
    'public'
FROM parts p
WHERE p.status = 'active'
LIMIT 10;

COMMIT;