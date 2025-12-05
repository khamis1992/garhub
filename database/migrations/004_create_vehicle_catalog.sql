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