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