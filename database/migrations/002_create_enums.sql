-- Migration: 002_create_enums
-- Description: Create all enumeration types for the database
-- Created: 2024-12-04
-- Checksum: xyz789abc456123

BEGIN;

-- User and role enumerations
CREATE TYPE user_role_enum AS ENUM (
    'individual_buyer',
    'professional_buyer',
    'repair_shop',
    'fleet_manager',
    'parts_seller',
    'wholesaler',
    'distributor',
    'marketplace_admin',
    'system_admin'
);

CREATE TYPE business_type_enum AS ENUM (
    'individual',
    'sole_proprietorship',
    'partnership',
    'llc',
    'corporation',
    'government'
);

CREATE TYPE language_enum AS ENUM (
    'en', 'ar', 'ur', 'fa', 'hi'
);

CREATE TYPE user_status_enum AS ENUM (
    'pending_verification',
    'active',
    'suspended',
    'restricted',
    'closed'
);

CREATE TYPE address_type_enum AS ENUM (
    'billing',
    'shipping',
    'business',
    'warehouse'
);

-- Multi-tenant enumerations
CREATE TYPE tenant_type_enum AS ENUM (
    'individual',
    'small_business',
    'enterprise',
    'partner',
    'marketplace'
);

CREATE TYPE subscription_tier_enum AS ENUM (
    'basic',
    'professional',
    'enterprise',
    'custom'
);

CREATE TYPE tenant_status_enum AS ENUM (
    'trial',
    'active',
    'suspended',
    'restricted',
    'closed'
);

-- Vehicle enumerations
CREATE TYPE vehicle_type_enum AS ENUM (
    'sedan',
    'suv',
    'coupe',
    'convertible',
    'hatchback',
    'pickup',
    'van',
    'truck',
    'bus',
    'motorcycle',
    'atv',
    'industrial'
);

CREATE TYPE vehicle_status_enum AS ENUM (
    'active',
    'sold',
    'scrapped',
    'exported',
    'stolen',
    'archived'
);

-- Parts catalog enumerations
CREATE TYPE brand_type_enum AS ENUM (
    'oem',
    'oem_specified',
    'aftermarket',
    'remanufactured',
    'used',
    'performance'
);

CREATE TYPE quality_rating_enum AS ENUM (
    'economy',
    'standard',
    'premium',
    'oem_equivalent',
    'oem'
);

CREATE TYPE part_condition_enum AS ENUM (
    'new',
    'refurbished',
    'remanufactured',
    'used',
    'oem_takeoff',
    'core'
);

CREATE TYPE part_status_enum AS ENUM (
    'active',
    'inactive',
    'discontinued',
    'superseded',
    'restricted'
);

CREATE TYPE compatibility_source_enum AS ENUM (
    'manufacturer',
    'interchange_manual',
    'aftermarket_catalog',
    'community_verified',
    'ai_predicted'
);

CREATE TYPE compatibility_status_enum AS ENUM (
    'confirmed',
    'provisional',
    'reported',
    'disputed',
    'invalid'
);

CREATE TYPE interchange_type_enum AS ENUM (
    'direct',
    'modified',
    'alternative',
    'upgrade'
);

-- Marketplace enumerations
CREATE TYPE cart_type_enum AS ENUM (
    'standard',
    'b2b_quote',
    'bulk_order',
    'recurring_order'
);

CREATE TYPE cart_status_enum AS ENUM (
    'active',
    'abandoned',
    'converted',
    'expired'
);

CREATE TYPE listing_status_enum AS ENUM (
    'draft',
    'active',
    'sold_out',
    'expired',
    'suspended',
    'removed'
);

CREATE TYPE listing_visibility_enum AS ENUM (
    'public',
    'private',
    'b2b_only',
    'b2c_only'
);

CREATE TYPE return_policy_enum AS ENUM (
    'no_returns',
    'exchange_only',
    'standard',
    'extended',
    'lifetime'
);

CREATE TYPE discount_type_enum AS ENUM (
    'fixed_amount',
    'percentage',
    'fixed_price'
);

CREATE TYPE image_type_enum AS ENUM (
    'product',
    'condition',
    'packaging',
    'compatibility',
    'measurement',
    'installation'
);

-- Order processing enumerations
CREATE TYPE order_type_enum AS ENUM (
    'standard',
    'b2b_quote',
    'bulk_order',
    'recurring_order',
    'exchange',
    'warranty_claim'
);

CREATE TYPE order_source_enum AS ENUM (
    'web',
    'mobile',
    'api',
    'phone',
    'email',
    'admin'
);

CREATE TYPE order_status_enum AS ENUM (
    'pending',
    'confirmed',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
    'refunded',
    'returned',
    'disputed'
);

CREATE TYPE order_priority_enum AS ENUM (
    'low',
    'normal',
    'high',
    'urgent'
);

CREATE TYPE order_item_status_enum AS ENUM (
    'pending',
    'confirmed',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
    'refunded',
    'returned'
);

CREATE TYPE payment_status_enum AS ENUM (
    'pending',
    'processing',
    'paid',
    'failed',
    'refunded',
    'partially_refunded',
    'cancelled'
);

CREATE TYPE payment_method_enum AS ENUM (
    'credit_card',
    'debit_card',
    'bank_transfer',
    'cash_on_delivery',
    'digital_wallet',
    'credit_line',
    'cryptocurrency'
);

CREATE TYPE shipping_method_enum AS ENUM (
    'standard',
    'express',
    'overnight',
    'pickup',
    'freight'
);

CREATE TYPE fulfillment_status_enum AS ENUM (
    'pending',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
    'returned'
);

-- Audit and compliance enumerations
CREATE TYPE audit_operation_enum AS ENUM (
    'INSERT',
    'UPDATE',
    'DELETE',
    'SELECT'
);

CREATE TYPE privacy_request_type_enum AS ENUM (
    'data_export',
    'data_deletion',
    'data_rectification',
    'processing_restriction',
    'data_portability'
);

CREATE TYPE privacy_request_status_enum AS ENUM (
    'pending',
    'processing',
    'completed',
    'rejected',
    'cancelled'
);

CREATE TYPE compliance_event_type_enum AS ENUM (
    'data_breach',
    'unauthorized_access',
    'policy_violation',
    'security_incident',
    'privacy_complaint',
    'audit_finding',
    'regulatory_violation'
);

CREATE TYPE compliance_severity_enum AS ENUM (
    'low',
    'medium',
    'high',
    'critical'
);

CREATE TYPE compliance_status_enum AS ENUM (
    'open',
    'investigating',
    'resolved',
    'escalated',
    'closed'
);

-- Record migration
INSERT INTO schema_migrations (version, name, execution_time_ms, checksum)
VALUES ('002_create_enums', 'Create database enumeration types', 0, 'xyz789abc456123');

COMMIT;