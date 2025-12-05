# Database Migration Scripts

## Migration Framework Setup

### 001_initial_setup.sql
```sql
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
```

### 002_create_enums.sql
```sql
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
```

### 003_create_core_tables.sql
```sql
-- Migration: 003_create_core_tables
-- Description: Create core user and tenant tables
-- Created: 2024-12-04
-- Checksum: core123tables456789

BEGIN;

-- Tenants table for multi-tenant architecture
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_name VARCHAR(255) NOT NULL,
    tenant_slug VARCHAR(100) UNIQUE NOT NULL,

    -- Tenant configuration
    tenant_type tenant_type_enum NOT NULL DEFAULT 'standard',
    subscription_tier subscription_tier_enum DEFAULT 'basic',

    -- Business information
    company_name VARCHAR(255) NOT NULL,
    industry VARCHAR(100),
    company_size VARCHAR(50),
    website VARCHAR(255),

    -- Contact information
    contact_email VARCHAR(255) NOT NULL,
    contact_phone VARCHAR(20),

    -- Localization
    default_language language_enum DEFAULT 'en',
    default_currency VARCHAR(3) DEFAULT 'AED',
    timezone VARCHAR(50) DEFAULT 'UTC',

    -- Billing and limits
    billing_plan VARCHAR(100),
    monthly_transaction_limit INTEGER DEFAULT 1000,
    user_limit INTEGER DEFAULT 100,
    api_rate_limit INTEGER DEFAULT 10000,

    -- Status and metadata
    status tenant_status_enum DEFAULT 'active',
    configuration JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT tenants_slug_format CHECK (tenant_slug ~* '^[a-z0-9-]+$')
);

-- Tenant settings
CREATE TABLE tenant_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,

    -- Feature flags
    features_enabled JSONB DEFAULT '{}',
    features_disabled JSONB DEFAULT '{}',

    -- Business rules
    pricing_rules JSONB DEFAULT '{}',
    commission_rate DECIMAL(5,4) DEFAULT 0.0800, -- 8%
    payment_terms JSONB DEFAULT '{}',

    -- Integration settings
    api_keys JSONB DEFAULT '{}',
    webhook_endpoints JSONB DEFAULT '{}',
    integrations JSONB DEFAULT '{}',

    -- Compliance and security
    compliance_requirements JSONB DEFAULT '{}',
    security_policies JSONB DEFAULT '{}',

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE(tenant_id)
);

-- Users table with multi-tenant architecture
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,

    -- User role and permissions
    role user_role_enum NOT NULL DEFAULT 'individual_buyer',
    permissions JSONB DEFAULT '{}',

    -- Profile information
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    preferred_language language_enum DEFAULT 'en',
    timezone VARCHAR(50) DEFAULT 'UTC',

    -- Business information (for B2B users)
    company_name VARCHAR(255),
    business_type business_type_enum,
    tax_id VARCHAR(50),
    registration_number VARCHAR(100),

    -- Verification status
    email_verified BOOLEAN DEFAULT false,
    phone_verified BOOLEAN DEFAULT false,
    business_verified BOOLEAN DEFAULT false,
    verification_documents JSONB DEFAULT '[]',

    -- Account status
    status user_status_enum DEFAULT 'active',
    last_login_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Constraints
    CONSTRAINT users_email_check CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    CONSTRAINT users_phone_check CHECK (phone IS NULL OR phone ~* '^\+?[1-9]\d{1,14}$')
);

-- Addresses table
CREATE TABLE addresses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    address_type address_type_enum NOT NULL DEFAULT 'shipping',
    is_default BOOLEAN DEFAULT false,

    -- Address fields with Arabic support
    street_line_1 VARCHAR(255) NOT NULL,
    street_line_2 VARCHAR(255),
    city VARCHAR(100) NOT NULL,
    state_province VARCHAR(100),
    postal_code VARCHAR(20),
    country_code CHAR(2) NOT NULL DEFAULT 'AE',

    -- Geolocation
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),

    -- Localized address fields
    street_line_1_ar VARCHAR(255),
    street_line_2_ar VARCHAR(255),
    city_ar VARCHAR(100),
    state_province_ar VARCHAR(100),

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT addresses_unique_default UNIQUE(user_id, address_type) WHERE is_default = true
);

-- User preferences and settings
CREATE TABLE user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    -- Notification preferences
    email_notifications BOOLEAN DEFAULT true,
    sms_notifications BOOLEAN DEFAULT false,
    push_notifications BOOLEAN DEFAULT true,

    -- Communication preferences
    preferred_language language_enum DEFAULT 'en',
    preferred_currency VARCHAR(3) DEFAULT 'AED',

    -- UI preferences
    timezone VARCHAR(50) DEFAULT 'UTC',
    date_format VARCHAR(20) DEFAULT 'YYYY-MM-DD',
    units_system VARCHAR(10) DEFAULT 'metric',

    -- Business preferences (for B2B users)
    default_payment_method UUID,
    default_shipping_address UUID REFERENCES addresses(id),
    quote_preferences JSONB DEFAULT '{}',

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE(user_id)
);

-- Create basic indexes
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_addresses_user_id ON addresses(user_id);
CREATE INDEX idx_addresses_country_code ON addresses(country_code);

-- Record migration
INSERT INTO schema_migrations (version, name, execution_time_ms, checksum)
VALUES ('003_create_core_tables', 'Create core user and tenant tables', 0, 'core123tables456789');

COMMIT;
```

### 004_create_vehicle_catalog.sql
```sql
-- Migration: 004_create_vehicle_catalog
-- Description: Create vehicle catalog tables
-- Created: 2024-12-04
-- Checksum: vehicle456catalog789

BEGIN;

-- Vehicle makes
CREATE TABLE vehicle_makes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    name_ar VARCHAR(100),
    slug VARCHAR(100) UNIQUE NOT NULL,
    country_code CHAR(2),
    logo_url VARCHAR(255),
    website VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Vehicle models
CREATE TABLE vehicle_models (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    make_id UUID NOT NULL REFERENCES vehicle_makes(id),
    name VARCHAR(100) NOT NULL,
    name_ar VARCHAR(100),
    slug VARCHAR(100) NOT NULL,
    model_code VARCHAR(50),
    vehicle_type vehicle_type_enum NOT NULL,

    -- Production years
    year_start INTEGER NOT NULL,
    year_end INTEGER, -- NULL if still in production

    -- Regional information
    gcc_specific BOOLEAN DEFAULT false,
    market_regions TEXT[],

    -- Model metadata
    generation VARCHAR(50),
    body_style VARCHAR(50),
    drive_type VARCHAR(50),

    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE(make_id, slug)
);

-- Vehicle trims
CREATE TABLE vehicle_trims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model_id UUID NOT NULL REFERENCES vehicle_models(id),
    name VARCHAR(100) NOT NULL,
    name_ar VARCHAR(100),
    trim_code VARCHAR(50),

    -- Production details
    year_start INTEGER NOT NULL,
    year_end INTEGER,

    -- Trim specifications
    engine_type VARCHAR(100),
    transmission_type VARCHAR(100),
    drivetrain VARCHAR(50),
    fuel_type VARCHAR(50),

    -- Performance specifications
    horsepower INTEGER,
    torque INTEGER,
    fuel_capacity DECIMAL(5,2),
    towing_capacity INTEGER,

    -- Dimensions
    length DECIMAL(6,2),
    width DECIMAL(6,2),
    height DECIMAL(6,2),
    wheelbase DECIMAL(6,2),
    curb_weight DECIMAL(7,2),

    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE(model_id, name)
);

-- Vehicle database with VIN support
CREATE TABLE vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vin VARCHAR(17) UNIQUE,

    -- Vehicle identification
    make_id UUID REFERENCES vehicle_makes(id),
    model_id UUID REFERENCES vehicle_models(id),
    trim_id UUID REFERENCES vehicle_trims(id),

    -- Vehicle details
    year INTEGER NOT NULL,
    color VARCHAR(50),
    color_ar VARCHAR(50),
    interior_color VARCHAR(50),

    -- Engine and transmission
    engine_code VARCHAR(50),
    engine_size DECIMAL(3,1), -- Liters
    transmission_code VARCHAR(50),

    -- Regional and market data
    market_country CHAR(2) DEFAULT 'AE',
    gcc_specifications BOOLEAN DEFAULT false,

    -- Owner information
    owner_id UUID REFERENCES users(id),
    fleet_id UUID,

    -- Status and metadata
    status vehicle_status_enum DEFAULT 'active',
    metadata JSONB DEFAULT '{}',

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT vehicles_vin_format CHECK (vin IS NULL OR vin ~* '^[A-HJ-NPR-Z0-9]{17}$'),
    CONSTRAINT vehicles_year_check CHECK (year BETWEEN 1900 AND EXTRACT(YEAR FROM NOW()) + 1)
);

-- VIN decoding cache
CREATE TABLE vin_decoding_cache (
    vin VARCHAR(17) PRIMARY KEY,
    decoded_data JSONB NOT NULL,
    confidence_score DECIMAL(3,2) CHECK (confidence_score BETWEEN 0.0 AND 1.0),
    source VARCHAR(100) NOT NULL,
    decoded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE,
    access_count INTEGER DEFAULT 0,
    last_accessed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for vehicle catalog
CREATE INDEX idx_vehicle_makes_slug ON vehicle_makes(slug);
CREATE INDEX idx_vehicle_models_make_id ON vehicle_models(make_id);
CREATE INDEX idx_vehicle_models_slug ON vehicle_models(slug);
CREATE INDEX idx_vehicle_models_vehicle_type ON vehicle_models(vehicle_type);
CREATE INDEX idx_vehicle_trims_model_id ON vehicle_trims(model_id);
CREATE INDEX idx_vehicles_vin ON vehicles(vin) WHERE vin IS NOT NULL;
CREATE INDEX idx_vehicles_make_id ON vehicles(make_id);
CREATE INDEX idx_vehicles_model_id ON vehicles(model_id);
CREATE INDEX idx_vehicles_year ON vehicles(year);
CREATE INDEX idx_vehicles_owner_id ON vehicles(owner_id) WHERE owner_id IS NOT NULL;

-- Record migration
INSERT INTO schema_migrations (version, name, execution_time_ms, checksum)
VALUES ('004_create_vehicle_catalog', 'Create vehicle catalog tables', 0, 'vehicle456catalog789');

COMMIT;
```

### 005_create_parts_catalog.sql
```sql
-- Migration: 005_create_parts_catalog
-- Description: Create parts catalog and compatibility tables
-- Created: 2024-12-04
-- Checksum: parts789catalog123

BEGIN;

-- Parts categories (hierarchical)
CREATE TABLE parts_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parent_id UUID REFERENCES parts_categories(id),
    name VARCHAR(255) NOT NULL,
    name_ar VARCHAR(255),
    slug VARCHAR(255) NOT NULL,
    description TEXT,
    description_ar TEXT,
    icon_url VARCHAR(255),
    image_url VARCHAR(255),

    -- Category metadata
    level INTEGER NOT NULL DEFAULT 1,
    path TEXT[], -- Materialized path for hierarchical queries
    position INTEGER DEFAULT 0,

    is_active BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT categories_no_self_reference CHECK (id != parent_id),
    UNIQUE(slug),
    UNIQUE(parent_id, name) WHERE parent_id IS NOT NULL,
    UNIQUE(slug, parent_id) WHERE parent_id IS NULL
);

-- Parts brands
CREATE TABLE parts_brands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    name_ar VARCHAR(255),
    slug VARCHAR(255) UNIQUE NOT NULL,
    logo_url VARCHAR(255),
    website VARCHAR(255),
    description TEXT,
    description_ar TEXT,

    -- Brand classification
    brand_type brand_type_enum NOT NULL DEFAULT 'aftermarket',
    country_origin CHAR(2),
    quality_rating quality_rating_enum,

    -- Market information
    gcc_presence BOOLEAN DEFAULT false,
    authorized_distributors JSONB DEFAULT '[]',

    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Parts master catalog
CREATE TABLE parts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES parts_categories(id),
    brand_id UUID NOT NULL REFERENCES parts_brands(id),

    -- Part identification
    part_number VARCHAR(100) NOT NULL,
    oem_number VARCHAR(100),
    alternative_numbers TEXT[], -- Array of alternative part numbers
    upc VARCHAR(20),
    isbn VARCHAR(20),

    -- Part information
    name VARCHAR(255) NOT NULL,
    name_ar VARCHAR(255),
    description TEXT,
    description_ar TEXT,

    -- Technical specifications
    specifications JSONB DEFAULT '{}', -- Flexible specification storage
    attributes JSONB DEFAULT '{}', -- Searchable attributes

    -- Physical properties
    weight DECIMAL(8,3), -- kg
    dimensions JSONB, -- {length, width, height, unit}
    material VARCHAR(100),
    color VARCHAR(50),

    -- Compatibility and interchange
    interchange_data JSONB DEFAULT '{}',
    position_vehicle VARCHAR(50), -- e.g., 'front_left', 'rear', 'engine'
    quantity_required INTEGER DEFAULT 1,

    -- Quality and warranty
    condition part_condition_enum DEFAULT 'new',
    warranty_months INTEGER,
    warranty_miles INTEGER,
    quality_certifications TEXT[],

    -- Pricing and market data
    msrp DECIMAL(12,2),
    market_price_min DECIMAL(12,2),
    market_price_max DECIMAL(12,2),
    cost_price DECIMAL(12,2),

    -- Images and media
    images JSONB DEFAULT '[]', -- Array of image URLs with metadata
    documents JSONB DEFAULT '[]', -- Array of document URLs
    videos JSONB DEFAULT '[]',

    -- Status and metadata
    status part_status_enum DEFAULT 'active',
    featured BOOLEAN DEFAULT false,
    verified BOOLEAN DEFAULT false,
    verification_source VARCHAR(100),

    -- SEO and marketing
    slug VARCHAR(255),
    meta_title VARCHAR(255),
    meta_description TEXT,
    search_keywords TEXT[],

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT parts_part_number_unique UNIQUE(category_id, brand_id, part_number),
    CONSTRAINT parts_oem_number_unique UNIQUE(oem_number) WHERE oem_number IS NOT NULL,
    CONSTRAINT parts_weight_positive CHECK (weight IS NULL OR weight > 0),
    CONSTRAINT parts_msrp_positive CHECK (msrp IS NULL OR msrp > 0)
);

-- Part compatibility matrix
CREATE TABLE part_compatibility (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    part_id UUID NOT NULL REFERENCES parts(id),
    vehicle_id UUID REFERENCES vehicles(id),
    make_id UUID REFERENCES vehicle_makes(id),
    model_id UUID REFERENCES vehicle_models(id),
    trim_id UUID REFERENCES vehicle_trims(id),

    -- Compatibility details
    fitment_notes TEXT,
    fitment_notes_ar TEXT,
    position VARCHAR(50),
    quantity_required INTEGER DEFAULT 1,

    -- Compatibility verification
    compatibility_confidence DECIMAL(3,2) CHECK (compatibility_confidence BETWEEN 0.0 AND 1.0),
    verification_source compatibility_source_enum NOT NULL DEFAULT 'manufacturer',
    verified_by UUID REFERENCES users(id),
    verified_at TIMESTAMP WITH TIME ZONE,

    -- Fitment details
    additional_parts_required JSONB DEFAULT '[]', -- Related parts needed
    modifications_required JSONB DEFAULT '[]', -- Modifications needed
    tool_requirements TEXT[],

    -- Compatibility status
    status compatibility_status_enum DEFAULT 'confirmed',

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT compatibility_unique UNIQUE(part_id, COALESCE(vehicle_id, make_id, model_id, trim_id))
);

-- Vehicle parts cross-reference (interchange)
CREATE TABLE parts_interchange (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    primary_part_id UUID NOT NULL REFERENCES parts(id),
    interchangeable_part_id UUID NOT NULL REFERENCES parts(id),

    -- Interchange relationship
    interchange_type interchange_type_enum NOT NULL DEFAULT 'direct',
    confidence_score DECIMAL(3,2) CHECK (confidence_score BETWEEN 0.0 AND 1.0),

    -- Interchange details
    notes TEXT,
    modification_required BOOLEAN DEFAULT false,
    modification_details TEXT,

    -- Source and verification
    source VARCHAR(100),
    verified BOOLEAN DEFAULT false,
    verified_by UUID REFERENCES users(id),
    verified_at TIMESTAMP WITH TIME ZONE,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT interchange_no_self_reference CHECK (primary_part_id != interchangeable_part_id),
    CONSTRAINT interchange_unique UNIQUE(primary_part_id, interchangeable_part_id)
);

-- Create indexes for parts catalog
CREATE INDEX idx_parts_categories_slug ON parts_categories(slug);
CREATE INDEX idx_parts_categories_parent_id ON parts_categories(parent_id);
CREATE INDEX idx_parts_categories_level ON parts_categories(level);
CREATE INDEX idx_parts_brands_slug ON parts_brands(slug);
CREATE INDEX idx_parts_brands_brand_type ON parts_brands(brand_type);
CREATE INDEX idx_parts_category_id ON parts(category_id);
CREATE INDEX idx_parts_brand_id ON parts(brand_id);
CREATE INDEX idx_parts_part_number ON parts(part_number);
CREATE INDEX idx_parts_oem_number ON parts(oem_number) WHERE oem_number IS NOT NULL;
CREATE INDEX idx_parts_status ON parts(status);
CREATE INDEX idx_parts_featured ON parts(featured) WHERE featured = true;
CREATE INDEX idx_parts_name_trgm ON parts USING gin(name gin_trgm_ops);
CREATE INDEX idx_parts_attributes ON parts USING gin(attributes);

CREATE INDEX idx_compatibility_part_id ON part_compatibility(part_id);
CREATE INDEX idx_compatibility_vehicle_id ON part_compatibility(vehicle_id) WHERE vehicle_id IS NOT NULL;
CREATE INDEX idx_compatibility_make_id ON part_compatibility(make_id) WHERE make_id IS NOT NULL;
CREATE INDEX idx_compatibility_model_id ON part_compatibility(model_id) WHERE model_id IS NOT NULL;
CREATE INDEX idx_compatibility_confidence ON part_compatibility(compatibility_confidence);
CREATE INDEX idx_compatibility_status ON part_compatibility(status);

-- Record migration
INSERT INTO schema_migrations (version, name, execution_time_ms, checksum)
VALUES ('005_create_parts_catalog', 'Create parts catalog and compatibility tables', 0, 'parts789catalog123');

COMMIT;
```

### 006_create_inventory_listings.sql
```sql
-- Migration: 006_create_inventory_listings
-- Description: Create inventory management and marketplace listings tables
-- Created: 2024-12-04
-- Checksum: inventory123listings456

BEGIN;

-- Supplier/Seller inventory
CREATE TABLE inventory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    part_id UUID NOT NULL REFERENCES parts(id),
    location_id UUID, -- Reference to warehouse/location

    -- Inventory identification
    sku VARCHAR(100) NOT NULL,
    batch_number VARCHAR(100),
    lot_number VARCHAR(100),
    serial_number VARCHAR(100),

    -- Stock information
    quantity_on_hand INTEGER NOT NULL DEFAULT 0,
    quantity_available INTEGER NOT NULL DEFAULT 0, -- Available for sale
    quantity_reserved INTEGER NOT NULL DEFAULT 0, -- Reserved for orders
    quantity_committed INTEGER NOT NULL DEFAULT 0, -- Committed but not yet shipped
    quantity_on_order INTEGER NOT NULL DEFAULT 0, -- On order from supplier

    -- Cost and pricing
    unit_cost DECIMAL(12,2),
    list_price DECIMAL(12,2),
    minimum_price DECIMAL(12,2),

    -- Supplier information
    supplier_id UUID,
    supplier_part_number VARCHAR(100),
    supplier_code VARCHAR(50),

    -- Quality and condition
    condition part_condition_enum DEFAULT 'new',
    quality_grade VARCHAR(50),
    inspection_required BOOLEAN DEFAULT false,
    inspection_date DATE,

    -- Location and tracking
    location VARCHAR(255),
    bin_location VARCHAR(100),
    shelf_location VARCHAR(100),

    -- Lead time and availability
    lead_time_days INTEGER DEFAULT 0,
    reorder_level INTEGER DEFAULT 0,
    reorder_quantity INTEGER DEFAULT 0,

    -- Metadata
    metadata JSONB DEFAULT '{}',
    notes TEXT,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT inventory_tenant_part_unique UNIQUE(tenant_id, part_id, sku),
    CONSTRAINT inventory_quantity_check CHECK (
        quantity_on_hand >= 0 AND
        quantity_available >= 0 AND
        quantity_reserved >= 0 AND
        quantity_committed >= 0
    )
);

-- Marketplace listings
CREATE TABLE marketplace_listings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    inventory_item_id UUID REFERENCES inventory_items(id),
    part_id UUID NOT NULL REFERENCES parts(id),

    -- Listing identification
    listing_number VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    description_ar TEXT,

    -- Pricing information (multi-currency)
    base_price DECIMAL(12,2) NOT NULL,
    base_currency VARCHAR(3) NOT NULL DEFAULT 'AED',
    pricing JSONB DEFAULT '{}', -- Multi-currency pricing

    -- B2B pricing
    wholesale_price DECIMAL(12,2),
    dealer_price DECIMAL(12,2),
    bulk_pricing JSONB DEFAULT '[]', -- Array of bulk pricing tiers

    -- Quantity and availability
    quantity_available INTEGER NOT NULL DEFAULT 0,
    quantity_sold INTEGER DEFAULT 0,
    minimum_order_quantity INTEGER DEFAULT 1,
    maximum_order_quantity INTEGER,

    -- Listing condition and quality
    condition part_condition_enum DEFAULT 'new',
    condition_description TEXT,
    condition_images JSONB DEFAULT '[]',

    -- Shipping and fulfillment
    shipping_options JSONB DEFAULT '{}',
    shipping_weight DECIMAL(8,3),
    shipping_dimensions JSONB,
    free_shipping BOOLEAN DEFAULT false,
    free_shipping_threshold DECIMAL(12,2),

    -- Return policy
    return_policy return_policy_enum DEFAULT 'standard',
    return_period_days INTEGER DEFAULT 30,
    restocking_fee_percent DECIMAL(5,2) DEFAULT 0.00,

    -- Marketplace features
    featured BOOLEAN DEFAULT false,
    featured_until TIMESTAMP WITH TIME ZONE,
    promoted BOOLEAN DEFAULT false,
    promotion_details JSONB DEFAULT '{}',

    -- Status and visibility
    status listing_status_enum DEFAULT 'active',
    visibility listing_visibility_enum DEFAULT 'public',

    -- SEO and marketing
    slug VARCHAR(255),
    search_keywords TEXT[],
    meta_title VARCHAR(255),
    meta_description TEXT,

    -- Analytics
    view_count INTEGER DEFAULT 0,
    inquiry_count INTEGER DEFAULT 0,
    conversion_count INTEGER DEFAULT 0,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT listings_base_price_positive CHECK (base_price > 0),
    CONSTRAINT listings_quantity_check CHECK (
        quantity_available >= 0 AND
        quantity_sold >= 0 AND
        minimum_order_quantity > 0
    )
);

-- Listing images
CREATE TABLE listing_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id UUID NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,

    -- Image information
    url VARCHAR(500) NOT NULL,
    alt_text VARCHAR(255),
    alt_text_ar VARCHAR(255),

    -- Image metadata
    file_size INTEGER, -- bytes
    width INTEGER,
    height INTEGER,
    format VARCHAR(10), -- jpg, png, etc.

    -- Display order
    sort_order INTEGER DEFAULT 0,
    is_primary BOOLEAN DEFAULT false,

    -- Image type
    image_type image_type_enum DEFAULT 'product',

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT listing_images_unique_url UNIQUE(listing_id, url)
);

-- Bulk pricing tiers
CREATE TABLE bulk_pricing_tiers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id UUID NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,

    -- Tier definition
    minimum_quantity INTEGER NOT NULL,
    maximum_quantity INTEGER,
    discount_type discount_type_enum NOT NULL DEFAULT 'percentage',
    discount_value DECIMAL(12,4) NOT NULL,

    -- Pricing calculation
    tier_price DECIMAL(12,2),

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT bulk_pricing_unique_quantity UNIQUE(listing_id, minimum_quantity),
    CONSTRAINT bulk_pricing_quantity_check CHECK (
        minimum_quantity > 0 AND
        (maximum_quantity IS NULL OR maximum_quantity > minimum_quantity)
    ),
    CONSTRAINT bulk_pricing_discount_value_check CHECK (
        discount_value > 0 AND
        CASE
            WHEN discount_type = 'percentage' THEN discount_value <= 100
            ELSE true
        END
    )
);

-- Create indexes for inventory and listings
CREATE INDEX idx_inventory_tenant_id ON inventory_items(tenant_id);
CREATE INDEX idx_inventory_part_id ON inventory_items(part_id);
CREATE INDEX idx_inventory_sku ON inventory_items(sku);
CREATE INDEX idx_inventory_quantity_available ON inventory_items(quantity_available) WHERE quantity_available > 0;

CREATE INDEX idx_listings_tenant_id ON marketplace_listings(tenant_id);
CREATE INDEX idx_listings_part_id ON marketplace_listings(part_id);
CREATE INDEX idx_listings_status ON marketplace_listings(status);
CREATE INDEX idx_listings_featured ON marketplace_listings(featured) WHERE featured = true;
CREATE INDEX idx_listings_base_price ON marketplace_listings(base_price);
CREATE INDEX idx_listings_quantity_available ON marketplace_listings(quantity_available) WHERE quantity_available > 0;
CREATE INDEX idx_listings_created_at ON marketplace_listings(created_at);

-- Record migration
INSERT INTO schema_migrations (version, name, execution_time_ms, checksum)
VALUES ('006_create_inventory_listings', 'Create inventory management and marketplace listings', 0, 'inventory123listings456');

COMMIT;
```

### 007_create_order_processing.sql
```sql
-- Migration: 007_create_order_processing
-- Description: Create shopping cart and order processing tables
-- Created: 2024-12-04
-- Checksum: order456processing789

BEGIN;

-- Shopping carts
CREATE TABLE shopping_carts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    session_id VARCHAR(255),

    -- Cart metadata
    cart_type cart_type_enum DEFAULT 'standard',
    currency VARCHAR(3) DEFAULT 'AED',

    -- Cart totals
    subtotal DECIMAL(12,2) DEFAULT 0.00,
    tax_amount DECIMAL(12,2) DEFAULT 0.00,
    shipping_amount DECIMAL(12,2) DEFAULT 0.00,
    discount_amount DECIMAL(12,2) DEFAULT 0.00,
    total_amount DECIMAL(12,2) DEFAULT 0.00,

    -- Status and lifecycle
    status cart_status_enum DEFAULT 'active',
    expires_at TIMESTAMP WITH TIME ZONE,
    converted_to_order_at TIMESTAMP WITH TIME ZONE,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT carts_user_or_session CHECK (user_id IS NOT NULL OR session_id IS NOT NULL),
    CONSTRAINT carts_totals_positive CHECK (
        subtotal >= 0 AND
        tax_amount >= 0 AND
        shipping_amount >= 0 AND
        discount_amount >= 0 AND
        total_amount >= 0
    )
);

-- Shopping cart items
CREATE TABLE shopping_cart_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id UUID NOT NULL REFERENCES shopping_carts(id) ON DELETE CASCADE,
    listing_id UUID NOT NULL REFERENCES marketplace_listings(id),
    part_id UUID NOT NULL REFERENCES parts(id),

    -- Item details (snapshot at time of addition)
    part_name VARCHAR(255) NOT NULL,
    part_number VARCHAR(100) NOT NULL,
    brand_name VARCHAR(255),
    unit_price DECIMAL(12,2) NOT NULL,

    -- Quantity and pricing
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_tax DECIMAL(12,2) DEFAULT 0.00,
    unit_shipping DECIMAL(12,2) DEFAULT 0.00,
    unit_discount DECIMAL(12,2) DEFAULT 0.00,

    -- Line totals
    line_total DECIMAL(12,2) NOT NULL,
    line_tax DECIMAL(12,2) DEFAULT 0.00,
    line_shipping DECIMAL(12,2) DEFAULT 0.00,
    line_discount DECIMAL(12,2) DEFAULT 0.00,
    line_total_with_tax DECIMAL(12,2) NOT NULL,

    -- Compatibility snapshot
    vehicle_info JSONB, -- Vehicle information for compatibility checking

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT cart_items_unique UNIQUE(cart_id, listing_id),
    CONSTRAINT cart_items_quantity_positive CHECK (quantity > 0),
    CONSTRAINT cart_items_unit_price_positive CHECK (unit_price > 0),
    CONSTRAINT cart_items_totals_check CHECK (
        line_total >= 0 AND
        line_tax >= 0 AND
        line_shipping >= 0 AND
        line_discount >= 0 AND
        line_total_with_tax >= 0
    )
);

-- Orders
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(50) UNIQUE NOT NULL,

    -- Customer information
    user_id UUID REFERENCES users(id),
    tenant_id UUID REFERENCES tenants(id),
    guest_email VARCHAR(255),

    -- Order type and source
    order_type order_type_enum DEFAULT 'standard',
    order_source order_source_enum DEFAULT 'web',

    -- Financial information
    currency VARCHAR(3) NOT NULL DEFAULT 'AED',
    exchange_rate DECIMAL(12,6) DEFAULT 1.000000,

    -- Order totals
    subtotal DECIMAL(12,2) NOT NULL,
    tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    shipping_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    total_amount DECIMAL(12,2) NOT NULL,

    -- B2B specific fields
    purchase_order_number VARCHAR(100),
    payment_terms VARCHAR(100),
    delivery_terms VARCHAR(100),

    -- Shipping information
    shipping_address_id UUID REFERENCES addresses(id),
    billing_address_id UUID REFERENCES addresses(id),
    shipping_method shipping_method_enum,
    shipping_carrier VARCHAR(100),
    tracking_number VARCHAR(100),

    -- Order status and timeline
    status order_status_enum DEFAULT 'pending',
    priority order_priority_enum DEFAULT 'normal',

    -- Payment information
    payment_status payment_status_enum DEFAULT 'pending',
    payment_method payment_method_enum,
    paid_at TIMESTAMP WITH TIME ZONE,

    -- Fulfillment information
    fulfillment_status fulfillment_status_enum DEFAULT 'pending',
    shipped_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,

    -- Metadata and notes
    notes TEXT,
    customer_notes TEXT,
    internal_notes TEXT,
    metadata JSONB DEFAULT '{}',

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT orders_email_format CHECK (
        user_id IS NOT NULL OR
        guest_email IS NOT NULL AND
        guest_email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
    ),
    CONSTRAINT orders_total_amount_check CHECK (total_amount > 0),
    CONSTRAINT orders_subtotal_check CHECK (subtotal >= 0),
    CONSTRAINT orders_order_number_format CHECK (order_number ~* '^[A-Z0-9-]+$')
);

-- Order items
CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    listing_id UUID NOT NULL REFERENCES marketplace_listings(id),
    part_id UUID NOT NULL REFERENCES parts(id),

    -- Item snapshot (at time of order)
    part_name VARCHAR(255) NOT NULL,
    part_number VARCHAR(100) NOT NULL,
    brand_name VARCHAR(255),
    sku VARCHAR(100),
    listing_title VARCHAR(255),

    -- Pricing snapshot
    unit_price DECIMAL(12,2) NOT NULL,
    unit_tax DECIMAL(12,2) DEFAULT 0.00,
    unit_shipping DECIMAL(12,2) DEFAULT 0.00,
    unit_discount DECIMAL(12,2) DEFAULT 0.00,

    -- Quantity and totals
    quantity INTEGER NOT NULL DEFAULT 1,
    line_total DECIMAL(12,2) NOT NULL,
    line_tax DECIMAL(12,2) DEFAULT 0.00,
    line_shipping DECIMAL(12,2) DEFAULT 0.00,
    line_discount DECIMAL(12,2) DEFAULT 0.00,
    line_total_with_tax DECIMAL(12,2) NOT NULL,

    -- Item status
    status order_item_status_enum DEFAULT 'pending',
    fulfillment_status fulfillment_status_enum DEFAULT 'pending',

    -- Supplier information
    supplier_id UUID,
    supplier_name VARCHAR(255),

    -- Compatibility and vehicle info
    vehicle_info JSONB,
    compatibility_notes TEXT,

    -- Warranty and returns
    warranty_applies BOOLEAN DEFAULT true,
    warranty_period_months INTEGER,
    return_eligible BOOLEAN DEFAULT true,
    return_deadline DATE,

    -- Item-specific metadata
    metadata JSONB DEFAULT '{}',
    notes TEXT,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT order_items_unique UNIQUE(order_id, listing_id),
    CONSTRAINT order_items_quantity_positive CHECK (quantity > 0),
    CONSTRAINT order_items_unit_price_positive CHECK (unit_price > 0)
);

-- Order status history
CREATE TABLE order_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,

    -- Status change information
    from_status order_status_enum,
    to_status order_status_enum NOT NULL,

    -- Change details
    reason VARCHAR(255),
    notes TEXT,

    -- Who made the change
    changed_by UUID REFERENCES users(id),
    system_generated BOOLEAN DEFAULT false,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT order_status_history_no_duplicate UNIQUE(order_id, to_status, created_at)
);

-- Order payments
CREATE TABLE order_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,

    -- Payment identification
    payment_reference VARCHAR(100) UNIQUE,
    transaction_id VARCHAR(100),

    -- Payment details
    amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    payment_method payment_method_enum NOT NULL,

    -- Payment gateway information
    gateway VARCHAR(50),
    gateway_response JSONB,

    -- Payment status
    status payment_status_enum NOT NULL,

    -- Payment processing
    processed_at TIMESTAMP WITH TIME ZONE,
    processor_id UUID REFERENCES users(id),

    -- Refund information
    refund_amount DECIMAL(12,2) DEFAULT 0.00,
    refund_reason TEXT,
    refund_reference VARCHAR(100),

    -- Metadata
    metadata JSONB DEFAULT '{}',
    notes TEXT,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT order_payments_amount_positive CHECK (amount > 0)
);

-- Create indexes for order processing
CREATE INDEX idx_shopping_carts_user_id ON shopping_carts(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_shopping_carts_session_id ON shopping_carts(session_id) WHERE session_id IS NOT NULL;
CREATE INDEX idx_shopping_carts_status ON shopping_carts(status);

CREATE INDEX idx_cart_items_cart_id ON shopping_cart_items(cart_id);
CREATE INDEX idx_cart_items_listing_id ON shopping_cart_items(listing_id);
CREATE INDEX idx_cart_items_part_id ON shopping_cart_items(part_id);

CREATE INDEX idx_orders_user_id ON orders(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_orders_tenant_id ON orders(tenant_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_payment_status ON orders(payment_status);
CREATE INDEX idx_orders_fulfillment_status ON orders(fulfillment_status);
CREATE INDEX idx_orders_created_at ON orders(created_at);
CREATE INDEX idx_orders_total_amount ON orders(total_amount);
CREATE INDEX idx_orders_order_number ON orders(order_number);

CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_order_items_listing_id ON order_items(listing_id);
CREATE INDEX idx_order_items_part_id ON order_items(part_id);
CREATE INDEX idx_order_items_status ON order_items(status);

-- Record migration
INSERT INTO schema_migrations (version, name, execution_time_ms, checksum)
VALUES ('007_create_order_processing', 'Create shopping cart and order processing tables', 0, 'order456processing789');

COMMIT;
```

### 008_create_audit_compliance.sql
```sql
-- Migration: 008_create_audit_compliance
-- Description: Create audit trail and compliance tables
-- Created: 2024-12-04
-- Checksum: audit123compliance456

BEGIN;

-- Audit trail for all data changes
CREATE TABLE audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Entity information
    table_name VARCHAR(100) NOT NULL,
    entity_id UUID NOT NULL,
    entity_type VARCHAR(100) NOT NULL,

    -- Operation details
    operation audit_operation_enum NOT NULL,
    old_values JSONB,
    new_values JSONB,

    -- User and session information
    user_id UUID REFERENCES users(id),
    tenant_id UUID REFERENCES tenants(id),
    session_id VARCHAR(255),

    -- Request information
    ip_address INET,
    user_agent TEXT,
    request_id VARCHAR(100),

    -- System information
    service_name VARCHAR(100),
    api_endpoint VARCHAR(255),

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT audit_log_table_name_check CHECK (table_name ~* '^[a-z_][a-z0-9_]*$')
);

-- Data privacy requests (GDPR/PDPL compliance)
CREATE TABLE data_privacy_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    request_type privacy_request_type_enum NOT NULL,

    -- Request details
    status privacy_request_status_enum DEFAULT 'pending',
    request_data JSONB DEFAULT '{}',

    -- Processing information
    processed_by UUID REFERENCES users(id),
    processed_at TIMESTAMP WITH TIME ZONE,
    processing_notes TEXT,

    -- Completion details
    completed_at TIMESTAMP WITH TIME ZONE,
    completion_report JSONB,

    -- Request metadata
    ip_address INET,
    user_agent TEXT,
    request_reference VARCHAR(100) UNIQUE,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Compliance events logging
CREATE TABLE compliance_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Event classification
    event_type compliance_event_type_enum NOT NULL,
    severity compliance_severity_enum NOT NULL,

    -- Event details
    title VARCHAR(255) NOT NULL,
    description TEXT,

    -- Associated entities
    user_id UUID REFERENCES users(id),
    tenant_id UUID REFERENCES tenants(id),
    entity_id UUID,
    entity_type VARCHAR(100),

    -- Event data
    event_data JSONB DEFAULT '{}',
    affected_data JSONB DEFAULT '[]',

    -- Response and resolution
    status compliance_status_enum DEFAULT 'open',
    assigned_to UUID REFERENCES users(id),
    resolution_steps TEXT[],
    resolution_notes TEXT,

    -- Regulatory information
    regulatory_framework VARCHAR(100),
    compliance_requirement VARCHAR(255),

    -- Timeline
    detected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    resolved_at TIMESTAMP WITH TIME ZONE,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for audit and compliance
CREATE INDEX idx_audit_log_table_name ON audit_log(table_name);
CREATE INDEX idx_audit_log_entity_id ON audit_log(entity_id);
CREATE INDEX idx_audit_log_user_id ON audit_log(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_audit_log_tenant_id ON audit_log(tenant_id) WHERE tenant_id IS NOT NULL;
CREATE INDEX idx_audit_log_operation ON audit_log(operation);
CREATE INDEX idx_audit_log_created_at ON audit_log(created_at DESC);

CREATE INDEX idx_privacy_requests_user_id ON data_privacy_requests(user_id);
CREATE INDEX idx_privacy_requests_status ON data_privacy_requests(status);
CREATE INDEX idx_privacy_requests_type ON data_privacy_requests(request_type);
CREATE INDEX idx_privacy_requests_created_at ON data_privacy_requests(created_at);

CREATE INDEX idx_compliance_events_type ON compliance_events(event_type);
CREATE INDEX idx_compliance_events_severity ON compliance_events(severity);
CREATE INDEX idx_compliance_events_status ON compliance_events(status);
CREATE INDEX idx_compliance_events_user_id ON compliance_events(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_compliance_events_tenant_id ON compliance_events(tenant_id) WHERE tenant_id IS NOT NULL;
CREATE INDEX idx_compliance_events_detected_at ON compliance_events(detected_at DESC);

-- Record migration
INSERT INTO schema_migrations (version, name, execution_time_ms, checksum)
VALUES ('008_create_audit_compliance', 'Create audit trail and compliance tables', 0, 'audit123compliance456');

COMMIT;
```

### 009_create_indexes_views.sql
```sql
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
```

### 010_create_functions_triggers.sql
```sql
-- Migration: 010_create_functions_triggers
-- Description: Create database functions and triggers
-- Created: 2024-12-04
-- Checksum: functions456triggers789

BEGIN;

-- Function to validate VIN format
CREATE OR REPLACE FUNCTION validate_vin_format(vin_text VARCHAR)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN vin_text ~* '^[A-HJ-NPR-Z0-9]{17}$';
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to calculate order totals with tax and shipping
CREATE OR REPLACE FUNCTION calculate_order_totals(
    p_subtotal DECIMAL,
    p_tax_rate DECIMAL DEFAULT 0.05, -- 5% VAT for UAE
    p_shipping_amount DECIMAL DEFAULT 0.00,
    p_discount_amount DECIMAL DEFAULT 0.00
) RETURNS TABLE(total_amount DECIMAL, tax_amount DECIMAL) AS $$
BEGIN
    RETURN QUERY
    SELECT
        GREATEST(0, p_subtotal + (p_subtotal * p_tax_rate) + p_shipping_amount - p_discount_amount),
        GREATEST(0, p_subtotal * p_tax_rate);
END;
$$ LANGUAGE plpgsql;

-- Function to get compatibility confidence score
CREATE OR REPLACE FUNCTION get_compatibility_confidence(
    p_part_id UUID,
    p_vehicle_id UUID DEFAULT NULL,
    p_make_id UUID DEFAULT NULL,
    p_model_id UUID DEFAULT NULL
) RETURNS DECIMAL(3,2) AS $$
DECLARE
    v_confidence DECIMAL(3,2);
BEGIN
    -- Exact vehicle match has highest confidence
    IF p_vehicle_id IS NOT NULL THEN
        SELECT COALESCE(AVG(compatibility_confidence), 0.0)
        INTO v_confidence
        FROM part_compatibility
        WHERE part_id = p_part_id
        AND vehicle_id = p_vehicle_id
        AND status = 'confirmed';

        IF v_confidence > 0 THEN
            RETURN v_confidence;
        END IF;
    END IF;

    -- Make/model match fallback
    IF p_make_id IS NOT NULL AND p_model_id IS NOT NULL THEN
        SELECT COALESCE(AVG(compatibility_confidence), 0.0)
        INTO v_confidence
        FROM part_compatibility
        WHERE part_id = p_part_id
        AND make_id = p_make_id
        AND model_id = p_model_id
        AND status = 'confirmed';

        IF v_confidence > 0 THEN
            RETURN v_confidence * 0.9; -- Slightly lower confidence for make/model only
        END IF;
    END IF;

    -- Make-only match with lowest confidence
    IF p_make_id IS NOT NULL THEN
        SELECT COALESCE(AVG(compatibility_confidence), 0.0)
        INTO v_confidence
        FROM part_compatibility
        WHERE part_id = p_part_id
        AND make_id = p_make_id
        AND status = 'confirmed';

        IF v_confidence > 0 THEN
            RETURN v_confidence * 0.7; -- Lower confidence for make only
        END IF;
    END IF;

    RETURN 0.0; -- No compatibility found
END;
$$ LANGUAGE plpgsql;

-- Function to generate unique order number
CREATE OR REPLACE FUNCTION generate_order_number() RETURNS VARCHAR AS $$
DECLARE
    v_order_number VARCHAR;
    v_timestamp TEXT := EXTRACT(EPOCH FROM NOW())::TEXT;
    v_random_number TEXT := LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
BEGIN
    v_order_number := 'ORD' || v_timestamp || v_random_number;

    -- Ensure uniqueness
    WHILE EXISTS (SELECT 1 FROM orders WHERE order_number = v_order_number) LOOP
        v_random_number := LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
        v_order_number := 'ORD' || v_timestamp || v_random_number;
    END LOOP;

    RETURN v_order_number;
END;
$$ LANGUAGE plpgsql;

-- Function to update inventory levels
CREATE OR REPLACE FUNCTION update_inventory_levels(
    p_inventory_item_id UUID,
    p_quantity_change INTEGER,
    p_operation VARCHAR DEFAULT 'reserve' -- 'reserve', 'release', 'adjust'
) RETURNS BOOLEAN AS $$
DECLARE
    v_current_available INTEGER;
    v_current_on_hand INTEGER;
BEGIN
    SELECT quantity_available, quantity_on_hand
    INTO v_current_available, v_current_on_hand
    FROM inventory_items
    WHERE id = p_inventory_item_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Inventory item not found';
    END IF;

    CASE p_operation
        WHEN 'reserve' THEN
            IF v_current_available < p_quantity_change THEN
                RAISE EXCEPTION 'Insufficient inventory available';
            END IF;
            UPDATE inventory_items
            SET
                quantity_available = quantity_available - p_quantity_change,
                quantity_reserved = quantity_reserved + p_quantity_change,
                updated_at = NOW()
            WHERE id = p_inventory_item_id;

        WHEN 'release' THEN
            IF v_current_reserved < p_quantity_change THEN
                RAISE EXCEPTION 'Insufficient reserved inventory';
            END IF;
            UPDATE inventory_items
            SET
                quantity_available = quantity_available + p_quantity_change,
                quantity_reserved = quantity_reserved - p_quantity_change,
                updated_at = NOW()
            WHERE id = p_inventory_item_id;

        WHEN 'adjust' THEN
            IF v_current_on_hand + p_quantity_change < 0 THEN
                RAISE EXCEPTION 'Inventory cannot go negative';
            END IF;
            UPDATE inventory_items
            SET
                quantity_on_hand = quantity_on_hand + p_quantity_change,
                quantity_available = quantity_available + p_quantity_change,
                updated_at = NOW()
            WHERE id = p_inventory_item_id;

        ELSE
            RAISE EXCEPTION 'Invalid operation: %', p_operation;
    END CASE;

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate seller commission
CREATE OR REPLACE FUNCTION calculate_seller_commission(
    p_order_total DECIMAL,
    p_tenant_id UUID,
    p_product_category UUID DEFAULT NULL
) RETURNS DECIMAL(12,2) AS $$
DECLARE
    v_commission_rate DECIMAL(5,4);
    v_commission_amount DECIMAL(12,2);
BEGIN
    -- Get tenant-specific commission rate
    SELECT COALESCE(commission_rate, 0.0800) -- Default 8%
    INTO v_commission_rate
    FROM tenant_settings
    WHERE tenant_id = p_tenant_id;

    v_commission_amount := p_order_total * v_commission_rate;
    RETURN ROUND(v_commission_amount, 2);
END;
$$ LANGUAGE plpgsql;

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to maintain inventory consistency
CREATE OR REPLACE FUNCTION maintain_inventory_consistency()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
        -- Ensure quantity_available never exceeds quantity_on_hand
        IF NEW.quantity_available > NEW.quantity_on_hand THEN
            NEW.quantity_available := NEW.quantity_on_hand;
        END IF;

        -- Ensure quantities are not negative
        NEW.quantity_on_hand := GREATEST(0, NEW.quantity_on_hand);
        NEW.quantity_available := GREATEST(0, NEW.quantity_available);
        NEW.quantity_reserved := GREATEST(0, NEW.quantity_reserved);
        NEW.quantity_committed := GREATEST(0, NEW.quantity_committed);

        RETURN NEW;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Function to audit data changes
CREATE OR REPLACE FUNCTION audit_data_changes()
RETURNS TRIGGER AS $$
DECLARE
    v_old_data JSONB;
    v_new_data JSONB;
    v_operation VARCHAR(10);
    v_user_id UUID;
BEGIN
    -- Get current user from application context
    v_user_id := current_setting('app.current_user_id', true)::UUID;

    IF TG_OP = 'INSERT' THEN
        v_operation := 'INSERT';
        v_new_data := to_jsonb(NEW);

        INSERT INTO audit_log (
            table_name,
            entity_id,
            entity_type,
            operation,
            old_values,
            new_values,
            user_id,
            ip_address,
            user_agent
        ) VALUES (
            TG_TABLE_NAME,
            NEW.id,
            TG_TABLE_NAME,
            v_operation,
            NULL,
            v_new_data,
            v_user_id,
            inet_client_addr(),
            current_setting('app.user_agent', true)
        );

    ELSIF TG_OP = 'UPDATE' THEN
        v_operation := 'UPDATE';
        v_old_data := to_jsonb(OLD);
        v_new_data := to_jsonb(NEW);

        -- Only log if data actually changed
        IF v_old_data != v_new_data THEN
            INSERT INTO audit_log (
                table_name,
                entity_id,
                entity_type,
                operation,
                old_values,
                new_values,
                user_id,
                ip_address,
                user_agent
            ) VALUES (
                TG_TABLE_NAME,
                NEW.id,
                TG_TABLE_NAME,
                v_operation,
                v_old_data,
                v_new_data,
                v_user_id,
                inet_client_addr(),
                current_setting('app.user_agent', true)
            );
        END IF;

    ELSIF TG_OP = 'DELETE' THEN
        v_operation := 'DELETE';
        v_old_data := to_jsonb(OLD);

        INSERT INTO audit_log (
            table_name,
            entity_id,
            entity_type,
            operation,
            old_values,
            new_values,
            user_id,
            ip_address,
            user_agent
        ) VALUES (
            TG_TABLE_NAME,
            OLD.id,
            TG_TABLE_NAME,
            v_operation,
            v_old_data,
            NULL,
            v_user_id,
            inet_client_addr(),
            current_setting('app.user_agent', true)
        );
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Apply timestamp triggers to relevant tables
CREATE TRIGGER users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER addresses_updated_at BEFORE UPDATE ON addresses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER parts_updated_at BEFORE UPDATE ON parts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER marketplace_listings_updated_at BEFORE UPDATE ON marketplace_listings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER orders_updated_at BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Apply inventory consistency trigger
CREATE TRIGGER inventory_consistency_trigger BEFORE INSERT OR UPDATE ON inventory_items
    FOR EACH ROW EXECUTE FUNCTION maintain_inventory_consistency();

-- Apply audit triggers to critical tables
CREATE TRIGGER users_audit_trigger AFTER INSERT OR UPDATE OR DELETE ON users
    FOR EACH ROW EXECUTE FUNCTION audit_data_changes();

CREATE TRIGGER orders_audit_trigger AFTER INSERT OR UPDATE OR DELETE ON orders
    FOR EACH ROW EXECUTE FUNCTION audit_data_changes();

CREATE TRIGGER marketplace_listings_audit_trigger AFTER INSERT OR UPDATE OR DELETE ON marketplace_listings
    FOR EACH ROW EXECUTE FUNCTION audit_data_changes();

-- Record migration
INSERT INTO schema_migrations (version, name, execution_time_ms, checksum)
VALUES ('010_create_functions_triggers', 'Create database functions and triggers', 0, 'functions456triggers789');

COMMIT;
```

### 011_enable_row_level_security.sql
```sql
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
```

---

## Migration Execution Guide

### Running Migrations

1. **Install PostgreSQL Extensions:**
   ```sql
   CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
   CREATE EXTENSION IF NOT EXISTS "pg_trgm";
   CREATE EXTENSION IF NOT EXISTS "btree_gin";
   CREATE EXTENSION IF NOT EXISTS "btree_gist";
   ```

2. **Execute migrations in order:**
   ```bash
   # Using psql
   psql -h localhost -U garhub_app -d garhub_db -f 001_initial_setup.sql
   psql -h localhost -U garhub_app -d garhub_db -f 002_create_enums.sql
   # ... continue with all migrations in order
   ```

3. **Verify migration status:**
   ```sql
   SELECT version, name, applied_at FROM schema_migrations ORDER BY applied_at;
   ```

### Rollback Strategy

Each migration is designed to be reversible where possible. Create corresponding rollback scripts for critical migrations:

```sql
-- Example rollback script for 003_create_core_tables.sql
BEGIN;
DROP TABLE IF EXISTS user_preferences CASCADE;
DROP TABLE IF EXISTS addresses CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS tenant_settings CASCADE;
DROP TABLE IF EXISTS tenants CASCADE;
DELETE FROM schema_migrations WHERE version = '003_create_core_tables';
COMMIT;
```

### Production Deployment Checklist

- [ ] Test migrations on staging environment
- [ ] Create database backups before migration
- [ ] Review migration dependencies
- [ ] Plan for sufficient maintenance window
- [ ] Monitor migration performance and errors
- [ ] Verify application compatibility after migration

### Post-Migration Validation

```sql
-- Validate table creation
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';

-- Validate index creation
SELECT indexname FROM pg_indexes WHERE schemaname = 'public';

-- Validate foreign key constraints
SELECT conname, conrelid::regclass, confrelid::regclass
FROM pg_constraint
WHERE contype = 'f';

-- Check data integrity
SELECT COUNT(*) FROM users;
SELECT COUNT(*) FROM parts;
SELECT COUNT(*) FROM orders;
```

This comprehensive migration system ensures safe, trackable database schema evolution for the automotive parts marketplace platform.