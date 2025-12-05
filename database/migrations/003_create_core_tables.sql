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
    tenant_type tenant_type_enum NOT NULL DEFAULT 'individual',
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