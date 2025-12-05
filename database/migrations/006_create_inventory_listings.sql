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