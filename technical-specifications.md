# Automotive Parts Marketplace - Technical Specifications

## Executive Summary

**Architecture**: Microservices-based platform with containerized deployment, event-driven architecture, and API-first design.

**Technology Stack**: Node.js/TypeScript for backend services, React/TypeScript for frontend, PostgreSQL for transactional data, Redis for caching, Elasticsearch for search.

**Key Technical Challenges**: VIN-based parts compatibility matching, real-time inventory management, multi-currency payment processing, Arabic language support (RTL), and B2B bulk operations.

**Performance Targets**: <500ms API response times, 99.9% uptime, support for 10,000+ concurrent users, and 1M+ parts catalog.

---

## 1. System Architecture Overview

### 1.1 Microservices Architecture

```mermaid
graph TB
    subgraph "Frontend Layer"
        WEB[React Web App]
        MOBILE[React Native Apps]
        ADMIN[Admin Dashboard]
    end

    subgraph "API Gateway"
        GATEWAY[API Gateway<br/>Kong/Express Gateway]
        AUTH_MW[Authentication Middleware]
        RATE_MW[Rate Limiting Middleware]
        LOG_MW[Logging Middleware]
    end

    subgraph "Core Business Services"
        AUTH_SVC[Authentication Service]
        USER_SVC[User Management Service]
        CATALOG_SVC[Catalog Service]
        SEARCH_SVC[Search Service]
        ORDER_SVC[Order Service]
        PAYMENT_SVC[Payment Service]
        INVENTORY_SVC[Inventory Service]
        NOTIFICATION_SVC[Notification Service]
    end

    subgraph "Support Services"
        FILE_SVC[File Upload Service]
        VIN_SVC[VIN Decoder Service]
        EMAIL_SVC[Email Service]
        ANALYTICS_SVC[Analytics Service]
        AUDIT_SVC[Audit Service]
    end

    subgraph "Data Layer"
        POSTGRES[(PostgreSQL<br/>Primary DB)]
        REDIS[(Redis<br/>Cache)]
        ELASTICSEARCH[(Elasticsearch<br/>Search)]
        S3[(S3 Storage)]
    end

    subgraph "External Services"
        PAYMENT_API[Payment Gateways<br/>Stripe/Moyasar]
        VIN_API[VIN Decoder APIs]
        SHIPPING_API[Shipping APIs]
        SMS_API[SMS/Twilio]
    end

    WEB --> GATEWAY
    MOBILE --> GATEWAY
    ADMIN --> GATEWAY

    GATEWAY --> AUTH_MW
    AUTH_MW --> RATE_MW
    RATE_MW --> LOG_MW

    LOG_MW --> AUTH_SVC
    LOG_MW --> USER_SVC
    LOG_MW --> CATALOG_SVC
    LOG_MW --> SEARCH_SVC
    LOG_MW --> ORDER_SVC
    LOG_MW --> PAYMENT_SVC
    LOG_MW --> INVENTORY_SVC
    LOG_MW --> NOTIFICATION_SVC

    AUTH_SVC --> POSTGRES
    USER_SVC --> POSTGRES
    CATALOG_SVC --> POSTGRES
    ORDER_SVC --> POSTGRES
    INVENTORY_SVC --> POSTGRES

    AUTH_SVC --> REDIS
    SEARCH_SVC --> REDIS
    SEARCH_SVC --> ELASTICSEARCH

    CATALOG_SVC --> S3
    FILE_SVC --> S3

    PAYMENT_SVC --> PAYMENT_API
    CATALOG_SVC --> VIN_API
    ORDER_SVC --> SHIPPING_API
    NOTIFICATION_SVC --> SMS_API
    NOTIFICATION_SVC --> EMAIL_SVC
```

### 1.2 Service Specifications

```typescript
// Service Interface Definitions
interface Microservice {
  name: string;
  port: number;
  health_check: string;
  replicas: number;
  resources: {
    cpu: string;
    memory: string;
  };
}

const services: Microservice[] = [
  {
    name: 'auth-service',
    port: 3001,
    health_check: '/health',
    replicas: 2,
    resources: { cpu: '0.5', memory: '1Gi' }
  },
  {
    name: 'user-service',
    port: 3002,
    health_check: '/health',
    replicas: 3,
    resources: { cpu: '1', memory: '2Gi' }
  },
  {
    name: 'catalog-service',
    port: 3003,
    health_check: '/health',
    replicas: 4,
    resources: { cpu: '2', memory: '4Gi' }
  },
  {
    name: 'search-service',
    port: 3004,
    health_check: '/health',
    replicas: 4,
    resources: { cpu: '2', memory: '4Gi' }
  },
  {
    name: 'order-service',
    port: 3005,
    health_check: '/health',
    replicas: 3,
    resources: { cpu: '1', memory: '2Gi' }
  },
  {
    name: 'payment-service',
    port: 3006,
    health_check: '/health',
    replicas: 2,
    resources: { cpu: '0.5', memory: '1Gi' }
  },
  {
    name: 'inventory-service',
    port: 3007,
    health_check: '/health',
    replicas: 3,
    resources: { cpu: '1', memory: '2Gi' }
  },
  {
    name: 'notification-service',
    port: 3008,
    health_check: '/health',
    replicas: 2,
    resources: { cpu: '0.5', memory: '1Gi' }
  }
];
```

---

## 2. Database Schema Design

### 2.1 PostgreSQL Schema

```sql
-- Users and Authentication
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('buyer', 'seller', 'admin')),
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),

    -- Profile Information
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    company_name VARCHAR(255),
    business_type VARCHAR(50),
    tax_id VARCHAR(50),

    -- Verification
    email_verified BOOLEAN DEFAULT FALSE,
    phone_verified BOOLEAN DEFAULT FALSE,
    business_verified BOOLEAN DEFAULT FALSE,
    verification_documents TEXT[], -- JSON array of file paths

    -- Preferences
    language VARCHAR(10) DEFAULT 'en',
    currency VARCHAR(3) DEFAULT 'AED',
    timezone VARCHAR(50) DEFAULT 'Asia/Dubai',

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_company ON users(company_name) WHERE company_name IS NOT NULL;
CREATE INDEX idx_users_status ON users(status);

-- Vehicle Information
CREATE TABLE vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    vin VARCHAR(17) UNIQUE NOT NULL,

    -- Vehicle Identification
    make VARCHAR(100) NOT NULL,
    model VARCHAR(100) NOT NULL,
    year INTEGER NOT NULL CHECK (year >= 1900 AND year <= EXTRACT(YEAR FROM CURRENT_DATE) + 1),
    trim VARCHAR(100),
    submodel VARCHAR(100),
    body_style VARCHAR(50),
    drivetrain VARCHAR(50),
    engine VARCHAR(100),
    transmission VARCHAR(100),
    fuel_type VARCHAR(50),

    -- Regional Information
    market VARCHAR(10) DEFAULT 'GCC',
    specifications JSONB, -- Market-specific specifications

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_vehicles_vin ON vehicles(vin);
CREATE INDEX idx_vehicles_user_id ON vehicles(user_id);
CREATE INDEX idx_vehicles_make_model ON vehicles(make, model, year);
CREATE INDEX idx_vehicles_specifications ON vehicles USING GIN(specifications);

-- Parts Catalog
CREATE TABLE parts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    part_number VARCHAR(100) NOT NULL,
    oem_number VARCHAR(100),

    -- Basic Information
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category_id UUID REFERENCES categories(id),
    subcategory_id UUID REFERENCES subcategories(id),
    brand VARCHAR(100) NOT NULL,

    -- Specifications
    specifications JSONB, -- Technical specifications
    material VARCHAR(100),
    color VARCHAR(50),
    weight DECIMAL(10,3),
    dimensions JSONB, -- {length, width, height}

    -- Media
    images TEXT[], -- Array of image URLs
    technical_documents TEXT[], -- Array of document URLs

    -- Warranty and Compatibility
    warranty_months INTEGER DEFAULT 12,
    warranty_miles INTEGER,
    warranty_coverage TEXT[],
    compatibility_notes TEXT,

    -- Metadata
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'discontinued')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_parts_part_number ON parts(part_number);
CREATE INDEX idx_parts_oem_number ON parts(oem_number) WHERE oem_number IS NOT NULL;
CREATE INDEX idx_parts_brand ON parts(brand);
CREATE INDEX idx_parts_category ON parts(category_id);
CREATE INDEX idx_parts_specifications ON parts USING GIN(specifications);
CREATE INDEX idx_parts_status ON parts(status);

-- Parts Compatibility Matrix
CREATE TABLE part_compatibility (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    part_id UUID NOT NULL REFERENCES parts(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,

    -- Fitment Information
    position VARCHAR(50), -- front, rear, left, right, driver, passenger
    quantity_required INTEGER DEFAULT 1,
    additional_parts UUID[], -- Required hardware or related parts
    fitment_notes TEXT,

    -- Compatibility Confidence
    confidence_score DECIMAL(3,2) CHECK (confidence_score >= 0 AND confidence_score <= 1),
    confirmation_source VARCHAR(50) CHECK (confirmation_source IN ('manufacturer', 'interchange', 'community', 'ai')),
    confirmed BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(part_id, vehicle_id)
);

CREATE INDEX idx_compatibility_part_id ON part_compatibility(part_id);
CREATE INDEX idx_compatibility_vehicle_id ON part_compatibility(vehicle_id);
CREATE INDEX idx_compatibility_confidence ON part_compatibility(confidence_score);
CREATE INDEX idx_compatibility_confirmed ON part_compatibility(confirmed);

-- Suppliers and Inventory
CREATE TABLE suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    business_name VARCHAR(255) NOT NULL,
    business_registration VARCHAR(100),

    -- Contact Information
    contact_name VARCHAR(100) NOT NULL,
    contact_email VARCHAR(255),
    contact_phone VARCHAR(20),

    -- Business Information
    business_type VARCHAR(50), -- distributor, manufacturer, retailer
    established_year INTEGER,
    product_categories TEXT[],

    -- Location
    country VARCHAR(50) DEFAULT 'UAE',
    city VARCHAR(100),
    address TEXT,
    coordinates POINT, -- PostGIS for location data

    -- Verification and Rating
    verified BOOLEAN DEFAULT FALSE,
    verification_date TIMESTAMP WITH TIME ZONE,
    rating DECIMAL(3,2) CHECK (rating >= 0 AND rating <= 5),
    review_count INTEGER DEFAULT 0,

    -- Business Metrics
    total_orders INTEGER DEFAULT 0,
    total_revenue DECIMAL(15,2) DEFAULT 0,
    average_fulfillment_time INTERVAL DEFAULT '24 hours',

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_suppliers_user_id ON suppliers(user_id);
CREATE INDEX idx_suppliers_business_name ON suppliers(business_name);
CREATE INDEX idx_suppliers_verified ON suppliers(verified);
CREATE INDEX idx_suppliers_rating ON suppliers(rating);
CREATE INDEX idx_suppliers_location ON suppliers USING GIST(coordinates);

-- Listings (Marketplace Items)
CREATE TABLE listings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_id UUID NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    part_id UUID NOT NULL REFERENCES parts(id) ON DELETE CASCADE,

    -- Listing Information
    title VARCHAR(255) NOT NULL,
    description TEXT,
    sku VARCHAR(100) UNIQUE,
    condition VARCHAR(20) NOT NULL CHECK (condition IN ('new', 'used', 'refurbished', 'oem', 'aftermarket')),

    -- Pricing
    price DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'AED',
    original_price DECIMAL(12,2),

    -- Inventory
    quantity_available INTEGER DEFAULT 0,
    quantity_reserved INTEGER DEFAULT 0,
    minimum_order_quantity INTEGER DEFAULT 1,

    -- Bulk Pricing
    bulk_pricing JSONB, -- Array of {quantity, price} objects

    -- Availability and Shipping
    availability VARCHAR(20) DEFAULT 'in_stock' CHECK (availability IN ('in_stock', 'limited', 'out_of_stock', 'special_order', 'dropship')),
    lead_time_days INTEGER DEFAULT 0,
    shipping_options JSONB, -- Array of shipping options

    -- Return Policy
    return_policy JSONB, -- {days, conditions, process}

    -- Media
    images TEXT[], -- Override default part images
    videos TEXT[],

    -- Metadata
    featured BOOLEAN DEFAULT FALSE,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'sold', 'draft')),
    view_count INTEGER DEFAULT 0,

    -- SEO
    meta_title VARCHAR(255),
    meta_description TEXT,
    keywords TEXT[],

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_updated_by UUID REFERENCES users(id)
);

CREATE INDEX idx_listings_supplier_id ON listings(supplier_id);
CREATE INDEX idx_listings_part_id ON listings(part_id);
CREATE INDEX idx_listings_price ON listings(price);
CREATE INDEX idx_listings_condition ON listings(condition);
CREATE INDEX idx_listings_availability ON listings(availability);
CREATE INDEX idx_listings_status ON listings(status);
CREATE INDEX idx_listings_featured ON listings(featured) WHERE featured = TRUE;
CREATE INDEX idx_listings_created_at ON listings(created_at DESC);

-- Orders
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    -- Order Information
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
    total_amount DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'AED',

    -- Pricing Breakdown
    subtotal DECIMAL(12,2) NOT NULL,
    tax_amount DECIMAL(12,2) DEFAULT 0,
    shipping_amount DECIMAL(12,2) DEFAULT 0,
    discount_amount DECIMAL(12,2) DEFAULT 0,

    -- Shipping Information
    shipping_address JSONB NOT NULL,
    billing_address JSONB,
    shipping_method VARCHAR(100),
    tracking_number VARCHAR(100),

    -- Payment Information
    payment_method VARCHAR(50),
    payment_status VARCHAR(20) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded', 'partially_refunded')),
    payment_reference VARCHAR(255),
    payment_gateway VARCHAR(50),

    -- Timestamps
    confirmed_at TIMESTAMP WITH TIME ZONE,
    shipped_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    cancelled_at TIMESTAMP WITH TIME ZONE,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_payment_status ON orders(payment_status);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX idx_orders_total_amount ON orders(total_amount);

-- Order Items
CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    listing_id UUID NOT NULL REFERENCES listings(id),
    supplier_id UUID NOT NULL REFERENCES suppliers(id),
    part_id UUID NOT NULL REFERENCES parts(id),

    -- Item Details
    title VARCHAR(255) NOT NULL,
    part_number VARCHAR(100) NOT NULL,
    condition VARCHAR(20) NOT NULL,

    -- Pricing
    unit_price DECIMAL(12,2) NOT NULL,
    quantity INTEGER NOT NULL,
    total_price DECIMAL(12,2) NOT NULL,

    -- Status
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'refunded')),

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_order_items_supplier_id ON order_items(supplier_id);
CREATE INDEX idx_order_items_part_id ON order_items(part_id);
CREATE INDEX idx_order_items_status ON order_items(status);

-- Categories
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    parent_id UUID REFERENCES categories(id),
    level INTEGER DEFAULT 0,

    -- SEO
    meta_title VARCHAR(255),
    meta_description TEXT,
    image_url VARCHAR(500),

    -- Display
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_categories_parent_id ON categories(parent_id);
CREATE INDEX idx_categories_level ON categories(level);
CREATE INDEX idx_categories_slug ON categories(slug);
CREATE INDEX idx_categories_active ON categories(is_active) WHERE is_active = TRUE;

-- Search Logs and Analytics
CREATE TABLE search_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    session_id VARCHAR(255),

    -- Search Query
    query TEXT NOT NULL,
    filters JSONB, -- Applied filters
    results_count INTEGER,

    -- User Behavior
    clicked_listing_id UUID REFERENCES listings(id),
    position_clicked INTEGER,
    search_duration_ms INTEGER,

    -- Context
    ip_address INET,
    user_agent TEXT,
    referrer TEXT,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_search_logs_user_id ON search_logs(user_id);
CREATE INDEX idx_search_logs_created_at ON search_logs(created_at DESC);
CREATE INDEX idx_search_logs_query ON search_logs USING GIN(to_tsvector('english', query));

-- Audit Logs
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    table_name VARCHAR(100),
    record_id UUID,

    -- Change Details
    old_values JSONB,
    new_values JSONB,

    -- Context
    ip_address INET,
    user_agent TEXT,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_table_name ON audit_logs(table_name);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
```

### 2.2 Redis Cache Strategy

```typescript
// Redis Cache Configuration
interface CacheStrategy {
  key: string;
  ttl: number; // Time to live in seconds
  strategy: 'cache-aside' | 'write-through' | 'write-behind' | 'refresh-ahead';
}

const cacheStrategies: CacheStrategy[] = [
  // User sessions
  { key: 'session:{userId}', ttl: 86400, strategy: 'cache-aside' }, // 24 hours

  // Search results
  { key: 'search:{queryHash}', ttl: 900, strategy: 'cache-aside' }, // 15 minutes

  // VIN compatibility cache
  { key: 'vin:compatibility:{vin}', ttl: 86400, strategy: 'refresh-ahead' }, // 24 hours

  // Parts catalog
  { key: 'part:{partId}', ttl: 3600, strategy: 'cache-aside' }, // 1 hour

  // Listings cache
  { key: 'listing:{listingId}', ttl: 1800, strategy: 'cache-aside' }, // 30 minutes

  // User preferences
  { key: 'user:preferences:{userId}', ttl: 86400, strategy: 'write-through' }, // 24 hours

  // Popular searches
  { key: 'searches:popular', ttl: 7200, strategy: 'refresh-ahead' }, // 2 hours

  // Market prices
  { key: 'market:price:{partId}', ttl: 14400, strategy: 'refresh-ahead' }, // 4 hours

  // Supplier ratings
  { key: 'supplier:rating:{supplierId}', ttl: 3600, strategy: 'write-behind' }, // 1 hour

  // API rate limiting
  { key: 'rate_limit:{userId}:{endpoint}', ttl: 60, strategy: 'cache-aside' }, // 1 minute
];

// Redis Client Configuration
const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  db: 0,
  retryDelayOnFailover: 100,
  maxRetriesPerRequest: 3,
  lazyConnect: true,
  keyPrefix: 'garhub:',
};
```

### 2.3 Elasticsearch Index Configuration

```json
{
  "mappings": {
    "properties": {
      "listing_id": { "type": "keyword" },
      "title": {
        "type": "text",
        "analyzer": "english",
        "fields": {
          "keyword": { "type": "keyword" },
          "arabic": { "type": "text", "analyzer": "arabic" }
        }
      },
      "description": {
        "type": "text",
        "analyzer": "english",
        "fields": {
          "arabic": { "type": "text", "analyzer": "arabic" }
        }
      },
      "part_number": { "type": "keyword" },
      "oem_number": { "type": "keyword" },
      "brand": {
        "type": "text",
        "fields": {
          "keyword": { "type": "keyword" }
        }
      },
      "category": {
        "type": "text",
        "fields": {
          "keyword": { "type": "keyword" }
        }
      },
      "subcategory": {
        "type": "text",
        "fields": {
          "keyword": { "type": "keyword" }
        }
      },
      "condition": { "type": "keyword" },
      "price": { "type": "double" },
      "currency": { "type": "keyword" },
      "quantity_available": { "type": "integer" },
      "availability": { "type": "keyword" },
      "supplier_name": {
        "type": "text",
        "fields": {
          "keyword": { "type": "keyword" }
        }
      },
      "supplier_rating": { "type": "double" },
      "supplier_city": { "type": "keyword" },
      "compatible_vehicles": {
        "type": "nested",
        "properties": {
          "make": { "type": "keyword" },
          "model": { "type": "keyword" },
          "year": { "type": "integer" },
          "confidence": { "type": "double" }
        }
      },
      "specifications": {
        "type": "object",
        "dynamic": true
      },
      "images": { "type": "keyword" },
      "featured": { "type": "boolean" },
      "view_count": { "type": "integer" },
      "location": {
        "type": "geo_point"
      },
      "created_at": { "type": "date" },
      "updated_at": { "type": "date" }
    }
  },
  "settings": {
    "analysis": {
      "analyzer": {
        "arabic": {
          "tokenizer": "keyword",
          "filter": ["lowercase", "arabic_normalization"]
        }
      }
    }
  }
}
```

---

## 3. API Design Specifications

### 3.1 REST API Standards

```typescript
// API Response Standards
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  meta?: {
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    timestamp: string;
    requestId: string;
  };
}

// Standard HTTP Status Codes
const HttpStatus = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  VALIDATION_ERROR: 422,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503
};

// Error Response Format
interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: {
      field?: string;
      reason?: string;
      value?: any;
    }[];
  };
  meta: {
    timestamp: string;
    requestId: string;
  };
}
```

### 3.2 API Endpoint Specifications

```typescript
// Authentication API
interface AuthAPI {
  'POST /api/v1/auth/register': {
    requestBody: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      phone?: string;
      companyName?: string;
      businessType?: 'individual' | 'repair_shop' | 'fleet' | 'dealer';
      language?: 'en' | 'ar';
    };
    response: ApiResponse<{
      user: User;
      token: string;
      refreshToken: string;
    }>;
  };

  'POST /api/v1/auth/login': {
    requestBody: {
      email: string;
      password: string;
      rememberMe?: boolean;
    };
    response: ApiResponse<{
      user: User;
      token: string;
      refreshToken: string;
    }>;
  };

  'POST /api/v1/auth/refresh': {
    requestBody: {
      refreshToken: string;
    };
    response: ApiResponse<{
      token: string;
      refreshToken: string;
    }>;
  };

  'POST /api/v1/auth/logout': {
    response: ApiResponse<null>;
  };
}

// Parts Catalog API
interface CatalogAPI {
  'GET /api/v1/parts': {
    query: {
      search?: string;
      category?: string;
      subcategory?: string;
      brand?: string;
      condition?: string;
      minPrice?: number;
      maxPrice?: number;
      availability?: string;
      sort?: 'price_asc' | 'price_desc' | 'name_asc' | 'name_desc' | 'created_desc';
      page?: number;
      limit?: number;
    };
    response: ApiResponse<{
      parts: Part[];
      filters: {
        categories: Category[];
        brands: string[];
        conditions: string[];
        priceRange: { min: number; max: number };
      };
    }>;
  };

  'GET /api/v1/parts/{partId}': {
    params: { partId: string };
    response: ApiResponse<PartDetail>;
  };

  'GET /api/v1/parts/compatible/{vin}': {
    params: { vin: string };
    query: {
      category?: string;
      limit?: number;
    };
    response: ApiResponse<CompatiblePart[]>;
  };

  'POST /api/v1/parts/compatibility/check': {
    requestBody: {
      vin: string;
      partNumber: string;
    };
    response: ApiResponse<{
      compatible: boolean;
      confidence: number;
      fitmentNotes?: string;
      requiredParts?: string[];
    }>;
  };
}

// Search API
interface SearchAPI {
  'GET /api/v1/search': {
    query: {
      q: string; // Search query
      vin?: string;
      make?: string;
      model?: string;
      year?: number;
      category?: string;
      brand?: string;
      condition?: string;
      minPrice?: number;
      maxPrice?: number;
      location?: string;
      radius?: number; // in km
      availability?: string;
      features?: string[];
      sort?: 'relevance' | 'price_asc' | 'price_desc' | 'distance' | 'rating' | 'newest';
      page?: number;
      limit?: number;
    };
    response: ApiResponse<{
      results: SearchResult[];
      totalCount: number;
      searchTime: number; // in milliseconds
      suggestions?: string[];
      facets: {
        categories: { name: string; count: number }[];
        brands: { name: string; count: number }[];
        conditions: { name: string; count: number }[];
        priceRanges: { range: string; count: number }[];
      };
    }>;
  };

  'GET /api/v1/search/suggestions': {
    query: {
      q: string;
      limit?: number;
      type?: 'part' | 'brand' | 'category';
    };
    response: ApiResponse<SearchSuggestion[]>;
  };

  'POST /api/v1/search/history': {
    requestBody: {
      query: string;
      filters?: any;
      resultClicked?: string;
    };
    response: ApiResponse<null>;
  };
}

// Orders API
interface OrderAPI {
  'POST /api/v1/orders': {
    requestBody: {
      items: {
        listingId: string;
        quantity: number;
      }[];
      shippingAddress: Address;
      billingAddress?: Address;
      shippingMethod?: string;
      paymentMethod: {
        type: 'card' | 'wallet' | 'bank_transfer';
        token?: string;
      };
      notes?: string;
    };
    response: ApiResponse<Order>;
  };

  'GET /api/v1/orders': {
    query: {
      status?: string;
      page?: number;
      limit?: number;
      sortBy?: 'created_desc' | 'created_asc' | 'total_desc';
    };
    response: ApiResponse<{
      orders: Order[];
      totalCount: number;
    }>;
  };

  'GET /api/v1/orders/{orderId}': {
    params: { orderId: string };
    response: ApiResponse<OrderDetail>;
  };

  'PUT /api/v1/orders/{orderId}/cancel': {
    params: { orderId: string };
    requestBody: {
      reason?: string;
    };
    response: ApiResponse<Order>;
  };
}

// Payments API
interface PaymentAPI {
  'POST /api/v1/payments/intent': {
    requestBody: {
      orderId: string;
      amount: number;
      currency?: string;
      paymentMethod: {
        type: 'card' | 'apple_pay' | 'google_pay';
        token: string;
      };
      savePaymentMethod?: boolean;
    };
    response: ApiResponse<{
      paymentIntentId: string;
      clientSecret: string;
      status: string;
    }>;
  };

  'POST /api/v1/payments/confirm': {
    requestBody: {
      paymentIntentId: string;
      paymentMethod?: string;
    };
    response: ApiResponse<PaymentResult>;
  };

  'GET /api/v1/payments/{paymentId}': {
    params: { paymentId: string };
    response: ApiResponse<PaymentDetail>;
  };

  'GET /api/v1/payments/methods': {
    response: ApiResponse<PaymentMethod[]>;
  };

  'POST /api/v1/payments/methods': {
    requestBody: {
      type: 'card';
      token: string;
      isDefault?: boolean;
    };
    response: ApiResponse<PaymentMethod>;
  };
}

// File Upload API
interface FileAPI {
  'POST /api/v1/files/upload': {
    requestBody: FormData; // multipart/form-data
      file: File;
      type: 'image' | 'document' | 'video';
      category?: string;
      listingId?: string;
    };
    response: ApiResponse<{
      url: string;
      key: string;
      size: number;
      type: string;
      thumbnailUrl?: string;
    }>;
  };

  'DELETE /api/v1/files/{fileId}': {
    params: { fileId: string };
    response: ApiResponse<null>;
  };
}
```

### 3.3 API Rate Limiting

```typescript
// Rate Limiting Configuration
interface RateLimitConfig {
  endpoint: string;
  requests: number;
  window: number; // in seconds
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}

const rateLimits: RateLimitConfig[] = [
  // Global limits
  { endpoint: '*', requests: 1000, window: 3600 }, // 1000 requests per hour per IP

  // Authentication limits
  { endpoint: 'POST /api/v1/auth/login', requests: 5, window: 900 }, // 5 login attempts per 15 minutes
  { endpoint: 'POST /api/v1/auth/register', requests: 3, window: 3600 }, // 3 registrations per hour

  // Search limits
  { endpoint: 'GET /api/v1/search', requests: 100, window: 60 }, // 100 searches per minute

  // API endpoints limits
  { endpoint: 'GET /api/v1/parts', requests: 200, window: 60 }, // 200 part requests per minute
  { endpoint: 'POST /api/v1/orders', requests: 10, window: 60 }, // 10 orders per minute
  { endpoint: 'POST /api/v1/payments/intent', requests: 5, window: 60 }, // 5 payment attempts per minute

  // File upload limits
  { endpoint: 'POST /api/v1/files/upload', requests: 20, window: 3600 }, // 20 uploads per hour

  // Admin endpoints (higher limits for authenticated users)
  { endpoint: 'PUT /api/v1/admin/*', requests: 500, window: 60 }, // 500 admin requests per minute
];

// Tier-based rate limiting for different user types
const tierLimits = {
  anonymous: { requests: 100, window: 60 },
  basic: { requests: 500, window: 60 },
  premium: { requests: 2000, window: 60 },
  enterprise: { requests: 10000, window: 60 }
};
```

---

## 4. Security Implementation

### 4.1 Authentication and Authorization

```typescript
// JWT Token Configuration
interface JWTConfig {
  accessToken: {
    secret: string;
    expiresIn: '15m';
    algorithm: 'HS256';
  };
  refreshToken: {
    secret: string;
    expiresIn: '7d';
    algorithm: 'HS256';
  };
}

// User Roles and Permissions
interface Role {
  name: string;
  permissions: Permission[];
}

interface Permission {
  resource: string;
  actions: ('create' | 'read' | 'update' | 'delete' | 'list')[];
  conditions?: {
    field?: string;
    operator?: 'equals' | 'in' | 'not_in';
    value?: any;
  }[];
}

const roles: Role[] = [
  {
    name: 'buyer',
    permissions: [
      { resource: 'parts', actions: ['read', 'list'] },
      { resource: 'orders', actions: ['create', 'read', 'list'], conditions: [{ field: 'user_id', operator: 'equals', value: 'current_user' }] },
      { resource: 'payments', actions: ['create', 'read'], conditions: [{ field: 'user_id', operator: 'equals', value: 'current_user' }] },
      { resource: 'vehicles', actions: ['create', 'read', 'update', 'delete', 'list'], conditions: [{ field: 'user_id', operator: 'equals', value: 'current_user' }] },
    ]
  },
  {
    name: 'seller',
    permissions: [
      { resource: 'parts', actions: ['read', 'list'] },
      { resource: 'listings', actions: ['create', 'read', 'update', 'delete', 'list'], conditions: [{ field: 'supplier_id', operator: 'equals', value: 'current_user' }] },
      { resource: 'orders', actions: ['read', 'list'], conditions: [{ field: 'supplier_id', operator: 'in', value: 'supplier_list' }] },
      { resource: 'inventory', actions: ['create', 'read', 'update', 'delete', 'list'], conditions: [{ field: 'supplier_id', operator: 'equals', value: 'current_user' }] },
      { resource: 'analytics', actions: ['read', 'list'], conditions: [{ field: 'supplier_id', operator: 'equals', value: 'current_user' }] },
    ]
  },
  {
    name: 'admin',
    permissions: [
      { resource: '*', actions: ['*'] } // Full access
    ]
  }
];

// Password Security
interface PasswordPolicy {
  minLength: 8;
  maxLength: 128;
  requireUppercase: true;
  requireLowercase: true;
  requireNumbers: true;
  requireSpecialChars: true;
  preventReuse: 5; // Cannot reuse last 5 passwords
  maxAge: 90; // Password expires after 90 days
}

// Session Management
interface SessionConfig {
  maxAge: 86400000; // 24 hours in milliseconds
  rolling: true; // Reset expiration on each request
  secure: process.env.NODE_ENV === 'production';
  sameSite: 'lax' as const;
  httpOnly: true;
  domain: process.env.COOKIE_DOMAIN;
}
```

### 4.2 Data Encryption and Protection

```typescript
// Encryption Configuration
interface EncryptionConfig {
  atRest: {
    algorithm: 'AES-256-GCM';
    keyRotationDays: 90;
  };
  inTransit: {
    minTLSVersion: '1.2';
    ciphers: [
      'TLS_AES_256_GCM_SHA384',
      'TLS_CHACHA20_POLY1305_SHA256',
      'TLS_AES_128_GCM_SHA256'
    ];
  };
  fields: {
    // Encrypt sensitive fields at application level
    encrypted: ['users.phone', 'users.tax_id', 'orders.payment_reference'];
    hashed: ['users.password', 'users.email']; // For indexing
    tokenized: ['payments.card_number']; // For payment processing
  };
}

// Personal Data Anonymization
interface AnonymizationConfig {
  rules: {
    email: (email: string) => email.replace(/(.{2}).*(@.*)/, '$1***$2');
    phone: (phone: string) => phone.replace(/(.{3}).*(.{4})/, '$1****$2');
    address: (address: string) => address.replace(/\d+/g, '***');
    name: (name: string) => name.charAt(0) + '***';
  };
  retention: {
    inactiveUsers: 2555; // 7 years in days
    deletedOrders: 1825; // 5 years in days
    searchLogs: 90; // 90 days in days
  };
}

// Data Validation and Sanitization
interface ValidationConfig {
  inputSanitization: {
    xss: true;
    sqlInjection: true;
    noSqlInjection: true;
    htmlTagStrip: true;
  };
  rateLimiting: {
    enabled: true;
    sensitiveEndpoints: ['auth', 'payments', 'admin'];
  };
  fileUpload: {
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    maxSize: 10485760; // 10MB
    virusScan: true;
  };
}
```

---

## 5. Performance Optimization

### 5.1 Database Optimization

```sql
-- Database Performance Optimization
-- Connection Pooling Configuration
-- PgBouncer configuration
max_client_conn = 1000
default_pool_size = 20
min_pool_size = 5
reserve_pool_size = 5
reserve_pool_timeout = 5
server_reset_query = DISCARD ALL
ignore_startup_parameters = extra_float_digits

-- PostgreSQL Performance Settings
-- postgresql.conf
shared_buffers = 4GB                    -- 25% of RAM
effective_cache_size = 12GB             -- 75% of RAM
work_mem = 4MB                          -- Memory for sorts, hash tables
maintenance_work_mem = 64MB             -- Memory for maintenance operations
checkpoint_completion_target = 0.9
wal_buffers = 64MB
default_statistics_target = 100         -- Better query planning
random_page_cost = 1.1                  -- For SSD storage
effective_io_concurrency = 200          -- For SSD storage

-- Indexing Strategy
-- Composite indexes for common query patterns
CREATE INDEX CONCURRENTLY idx_listings_search_composite
ON listings(status, category_id, price DESC)
WHERE status = 'active';

CREATE INDEX CONCURRENTLY idx_orders_user_status_created
ON orders(user_id, status, created_at DESC);

CREATE INDEX CONCURRENTLY idx_compatibility_vehicle_confidence
ON part_compatibility(vehicle_id, confidence_score DESC, confirmed DESC);

-- Partial indexes for specific use cases
CREATE INDEX CONCURRENTLY idx_listings_featured_active
ON listings(created_at DESC)
WHERE featured = TRUE AND status = 'active';

CREATE INDEX CONCURRENTLY idx_parts_by_brand_category
ON parts(brand, category_id)
WHERE status = 'active';

-- Partitioning Strategy for Large Tables
-- Orders table partitioning by month
CREATE TABLE orders_y2024m01 PARTITION OF orders
FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');

CREATE TABLE orders_y2024m02 PARTITION OF orders
FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');

-- Search logs partitioning by week
CREATE TABLE search_logs_y2024w01 PARTITION OF search_logs
FOR VALUES FROM ('2024-01-01') TO ('2024-01-08');

-- Query Optimization
-- Materialized views for expensive aggregations
CREATE MATERIALIZED VIEW supplier_performance AS
SELECT
    s.id,
    s.business_name,
    COUNT(o.id) as total_orders,
    SUM(o.total_amount) as total_revenue,
    AVG(o.total_amount) as avg_order_value,
    AVG(o.created_at - o.confirmed_at) as avg_fulfillment_time,
    s.rating
FROM suppliers s
LEFT JOIN order_items oi ON s.id = oi.supplier_id
LEFT JOIN orders o ON oi.order_id = o.id
WHERE o.created_at >= CURRENT_DATE - INTERVAL '1 year'
GROUP BY s.id, s.business_name, s.rating;

-- Refresh materialized view daily
CREATE OR REPLACE FUNCTION refresh_supplier_performance()
RETURNS void AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY supplier_performance;
END;
$$ LANGUAGE plpgsql;

-- Schedule refresh with pg_cron
SELECT cron.schedule('refresh-supplier-performance', '0 2 * * *', 'SELECT refresh_supplier_performance();');
```

### 5.2 Caching Strategy

```typescript
// Advanced Caching Implementation
interface CacheManager {
  // Multi-level caching
  l1Cache: MemoryCache;     // Application memory
  l2Cache: RedisCache;      // Distributed cache
  l3Cache: DatabaseCache;   // Database query cache

  // Cache warming strategies
  warmCache(pattern: string): Promise<void>;

  // Cache invalidation
  invalidate(key: string): Promise<void>;
  invalidatePattern(pattern: string): Promise<void>;

  // Cache statistics
  getStats(): CacheStats;
}

// Cache Warming Implementation
class CacheWarmer {
  async warmPopularSearches(): Promise<void> {
    const popularQueries = await this.getPopularQueries();

    for (const query of popularQueries) {
      const searchResults = await this.searchService.search(query.query, query.filters);
      const cacheKey = `search:${this.hashQuery(query.query, query.filters)}`;
      await this.cacheManager.set(cacheKey, searchResults, 1800); // 30 minutes
    }
  }

  async warmVinCompatibility(vin: string): Promise<void> {
    const compatibility = await this.vinService.getCompatibility(vin);
    await this.cacheManager.set(`vin:compatibility:${vin}`, compatibility, 86400); // 24 hours
  }

  async warmPartDetails(partIds: string[]): Promise<void> {
    const parts = await this.partService.getBatchDetails(partIds);

    for (const part of parts) {
      await this.cacheManager.set(`part:${part.id}`, part, 3600); // 1 hour
    }
  }
}

// Cache Invalidation Strategy
class CacheInvalidator {
  async invalidatePart(partId: string): Promise<void> {
    // Invalidate direct part cache
    await this.cacheManager.invalidate(`part:${partId}`);

    // Invalidate search results containing this part
    const searchPattern = `search:*`;
    await this.cacheManager.invalidatePattern(searchPattern);

    // Invalidate supplier listings
    await this.cacheManager.invalidatePattern(`supplier:*:parts`);

    // Invalidate compatibility cache
    await this.cacheManager.invalidatePattern(`vin:compatibility:*`);
  }

  async invalidateOrder(orderId: string): Promise<void> {
    await this.cacheManager.invalidate(`order:${orderId}`);
    await this.cacheManager.invalidatePattern(`user:*:orders`);
    await this.cacheManager.invalidatePattern(`supplier:*:orders`);
  }
}
```

### 5.3 Search Performance Optimization

```typescript
// Elasticsearch Optimization
interface SearchOptimization {
  indexConfiguration: {
    numberOfShards: number;
    numberOfReplicas: number;
    refreshInterval: string;
    maxResultWindow: number;
  };

  queryOptimization: {
    useFilter: boolean;      // Use filters for exact matches
    cacheFilters: boolean;   // Cache frequently used filters
    minScore: number;        // Minimum relevance score
    maxExpansions: number;   // For fuzzy matching
  };
}

// Search Service Implementation
class OptimizedSearchService {
  private searchConfig = {
    listings: {
      numberOfShards: 6,
      numberOfReplicas: 1,
      refreshInterval: '30s',
      maxResultWindow: 50000
    },
    parts: {
      numberOfShards: 3,
      numberOfReplicas: 1,
      refreshInterval: '60s',
      maxResultWindow: 50000
    }
  };

  async search(query: SearchQuery): Promise<SearchResults> {
    const searchBody = this.buildOptimizedQuery(query);

    // Use search_after for deep pagination
    if (query.page > 100) {
      return this.deepPaginationSearch(query, searchBody);
    }

    const response = await this.elasticsearch.search({
      index: 'listings',
      body: searchBody,
      size: query.limit || 20,
      from: (query.page - 1) * (query.limit || 20),
      track_total_hits: true,
      timeout: '5s'
    });

    return this.formatResults(response);
  }

  private buildOptimizedQuery(query: SearchQuery): any {
    return {
      query: {
        bool: {
          must: [
            ...(query.searchText ? [{
              multi_match: {
                query: query.searchText,
                fields: [
                  'title^3',           // Higher boost for title
                  'part_number^2',     // High boost for part number
                  'description^1',     // Lower boost for description
                  'brand^2',          // High boost for brand
                  'title.arabic^2'     // Arabic title
                ],
                type: 'best_fields',
                fuzziness: 'AUTO'
              }
            }] : []),

            // Filters for exact matches (faster than queries)
            ...Object.entries(query.filters || {}).map(([key, value]) => ({
              term: { [key]: value }
            }))
          ],

          filter: [
            { term: { status: 'active' } },
            { term: { quantity_available: { gt: 0 } } }
          ]
        }
      },

      // Sorting configuration
      sort: this.buildSortConfig(query.sort),

      // Aggregations for facets
      aggs: {
        categories: {
          terms: { field: 'category.keyword', size: 20 }
        },
        brands: {
          terms: { field: 'brand.keyword', size: 20 }
        },
        price_ranges: {
          range: {
            field: 'price',
            ranges: [
              { to: 50, key: 'under-50' },
              { from: 50, to: 100, key: '50-100' },
              { from: 100, to: 500, key: '100-500' },
              { from: 500, key: 'over-500' }
            ]
          }
        }
      },

      // Performance optimizations
      track_total_hits: true,
      terminate_after: 10000,
      min_score: 0.1
    };
  }

  // Search result caching
  async getCachedSearchResults(cacheKey: string): Promise<SearchResults | null> {
    const cached = await this.cacheManager.get(cacheKey);
    return cached ? JSON.parse(cached) : null;
  }

  async cacheSearchResults(cacheKey: string, results: SearchResults): Promise<void> {
    await this.cacheManager.set(cacheKey, JSON.stringify(results), 1800); // 30 minutes
  }
}
```

---

## 6. Frontend Development Guidelines

### 6.1 React/TypeScript Standards

```typescript
// Component Standards
interface ComponentProps {
  // Use descriptive prop names
  userName: string;
  onUserClick: (userId: string) => void;
  isLoading?: boolean; // Optional props with boolean defaults
  className?: string; // Allow custom styling
  children?: React.ReactNode; // Support composition
}

// Component with TypeScript best practices
interface UserCardProps {
  user: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
    role: 'buyer' | 'seller' | 'admin';
  };
  onEdit?: (userId: string) => void;
  onDelete?: (userId: string) => void;
  compact?: boolean;
}

const UserCard: React.FC<UserCardProps> = ({
  user,
  onEdit,
  onDelete,
  compact = false
}) => {
  const [isLoading, setIsLoading] = useState(false);

  const handleEdit = useCallback(() => {
    onEdit?.(user.id);
  }, [onEdit, user.id]);

  const handleDelete = useCallback(async () => {
    if (!onDelete) return;

    setIsLoading(true);
    try {
      await onDelete(user.id);
    } catch (error) {
      // Error handling
    } finally {
      setIsLoading(false);
    }
  }, [onDelete, user.id]);

  return (
    <Card className={compact ? 'compact' : ''}>
      <div className="user-card__header">
        <Avatar src={user.avatar} alt={user.name} />
        <div>
          <h3>{user.name}</h3>
          <p>{user.email}</p>
          <Badge variant={user.role}>{user.role}</Badge>
        </div>
      </div>

      <div className="user-card__actions">
        {onEdit && (
          <Button onClick={handleEdit} disabled={isLoading}>
            Edit
          </Button>
        )}
        {onDelete && (
          <Button
            variant="danger"
            onClick={handleDelete}
            disabled={isLoading}
          >
            Delete
          </Button>
        )}
      </div>
    </Card>
  );
};

// Custom Hook Example
interface UseSearchResult {
  results: SearchResult[];
  loading: boolean;
  error: string | null;
  totalCount: number;
  hasMore: boolean;
  loadMore: () => void;
  refetch: () => void;
}

const useSearch = (query: string, filters?: SearchFilters): UseSearchResult => {
  const [state, setState] = useState({
    results: [],
    loading: false,
    error: null,
    totalCount: 0,
    hasMore: true,
    page: 1
  });

  const search = useCallback(async (page: number = 1, append: boolean = false) => {
    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      const response = await searchAPI.search({
        query,
        filters,
        page,
        limit: 20
      });

      setState(prev => ({
        ...prev,
        results: append ? [...prev.results, ...response.data.results] : response.data.results,
        totalCount: response.data.totalCount,
        hasMore: response.data.results.length === 20,
        page,
        loading: false
      }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error.message,
        loading: false
      }));
    }
  }, [query, filters]);

  useEffect(() => {
    search(1, false);
  }, [search]);

  const loadMore = useCallback(() => {
    if (state.loading || !state.hasMore) return;
    search(state.page + 1, true);
  }, [state.loading, state.hasMore, state.page, search]);

  const refetch = useCallback(() => {
    search(1, false);
  }, [search]);

  return {
    ...state,
    loadMore,
    refetch
  };
};
```

### 6.2 State Management with Redux Toolkit

```typescript
// Redux Store Configuration
interface RootState {
  auth: AuthState;
  catalog: CatalogState;
  search: SearchState;
  cart: CartState;
  orders: OrdersState;
  ui: UIState;
}

// Auth Slice
interface AuthState {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    token: null,
    refreshToken: null,
    isAuthenticated: false,
    isLoading: false,
    error: null
  } as AuthState,
  reducers: {
    loginStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    loginSuccess: (state, action) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.refreshToken = action.payload.refreshToken;
      state.isAuthenticated = true;
      state.isLoading = false;
    },
    loginFailure: (state, action) => {
      state.error = action.payload;
      state.isLoading = false;
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
    },
    updateUser: (state, action) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
      }
    }
  }
});

// Async Thunks
export const loginAsync = createAsyncThunk(
  'auth/login',
  async (credentials: LoginCredentials) => {
    const response = await authAPI.login(credentials);
    localStorage.setItem('token', response.data.token);
    localStorage.setItem('refreshToken', response.data.refreshToken);
    return response.data;
  }
);

export const refreshAccessToken = createAsyncThunk(
  'auth/refresh',
  async (_, { getState }) => {
    const state = getState() as RootState;
    const refreshToken = state.auth.refreshToken;

    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await authAPI.refresh(refreshToken);
    localStorage.setItem('token', response.data.token);
    localStorage.setItem('refreshToken', response.data.refreshToken);
    return response.data;
  }
);

// Search Slice
interface SearchState {
  query: string;
  results: SearchResult[];
  totalCount: number;
  loading: boolean;
  error: string | null;
  filters: SearchFilters;
  sort: SortOption;
  facets: SearchFacets;
  suggestions: string[];
  history: SearchHistoryItem[];
}

const searchSlice = createSlice({
  name: 'search',
  initialState: {
    query: '',
    results: [],
    totalCount: 0,
    loading: false,
    error: null,
    filters: {},
    sort: 'relevance',
    facets: {},
    suggestions: [],
    history: []
  } as SearchState,
  reducers: {
    setQuery: (state, action) => {
      state.query = action.payload;
    },
    setFilters: (state, action) => {
      state.filters = { ...state.filters, ...action.payload };
    },
    setSort: (state, action) => {
      state.sort = action.payload;
    },
    clearFilters: (state) => {
      state.filters = {};
    },
    addToHistory: (state, action) => {
      const existingIndex = state.history.findIndex(item => item.query === action.payload.query);
      if (existingIndex > -1) {
        state.history.splice(existingIndex, 1);
      }
      state.history.unshift({
        query: action.payload.query,
        filters: action.payload.filters,
        timestamp: new Date().toISOString()
      });

      // Keep only last 50 searches
      state.history = state.history.slice(0, 50);
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(searchAsync.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(searchAsync.fulfilled, (state, action) => {
        state.loading = false;
        state.results = action.payload.results;
        state.totalCount = action.payload.totalCount;
        state.facets = action.payload.facets;
      })
      .addCase(searchAsync.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Search failed';
      });
  }
});

// RTK Query for API calls
export const searchAPI = createApi({
  reducerPath: 'searchAPI',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api/v1/search',
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.token;
      if (token) {
        headers.set('authorization', `Bearer ${token}`);
      }
      return headers;
    },
  }),
  tagTypes: ['Search'],
  endpoints: (builder) => ({
    search: builder.query<SearchResponse, SearchQuery>({
      query: (params) => ({
        url: '',
        params
      }),
      providesTags: ['Search']
    }),
    suggestions: builder.query<SearchSuggestion[], { q: string; limit?: number }>({
      query: ({ q, limit = 10 }) => ({
        url: '/suggestions',
        params: { q, limit }
      })
    })
  })
});
```

### 6.3 Internationalization (i18n)

```typescript
// i18n Configuration for Arabic and English
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// Language Resources
const resources = {
  en: {
    translation: {
      common: {
        search: 'Search',
        parts: 'Parts',
        vehicles: 'Vehicles',
        orders: 'Orders',
        account: 'Account',
        login: 'Login',
        logout: 'Logout',
        register: 'Register',
        save: 'Save',
        cancel: 'Cancel',
        delete: 'Delete',
        edit: 'Edit',
        view: 'View',
        loading: 'Loading...',
        error: 'Error',
        success: 'Success',
        warning: 'Warning',
        info: 'Information'
      },
      parts: {
        title: 'Automotive Parts',
        searchPlaceholder: 'Search for parts...',
        partNumber: 'Part Number',
        brand: 'Brand',
        category: 'Category',
        condition: 'Condition',
        price: 'Price',
        availability: 'Availability',
        compatible: 'Compatible',
        addToCart: 'Add to Cart',
        specifications: 'Specifications',
        description: 'Description',
        images: 'Images',
        reviews: 'Reviews'
      },
      search: {
        results: 'Search Results',
        noResults: 'No results found',
        filters: 'Filters',
        sortBy: 'Sort by',
        relevance: 'Relevance',
        priceLow: 'Price: Low to High',
        priceHigh: 'Price: High to Low',
        newest: 'Newest First',
        rating: 'Highest Rated',
        distance: 'Nearest First',
        showingResults: 'Showing {{count}} results',
        refineSearch: 'Refine your search'
      },
      validation: {
        required: 'This field is required',
        email: 'Please enter a valid email address',
        password: 'Password must be at least 8 characters',
        phone: 'Please enter a valid phone number',
        minLength: 'Minimum {{count}} characters required',
        maxLength: 'Maximum {{count}} characters allowed'
      }
    }
  },
  ar: {
    translation: {
      common: {
        search: 'بحث',
        parts: 'قطع غيار',
        vehicles: 'مركبات',
        orders: 'طلبات',
        account: 'حساب',
        login: 'تسجيل الدخول',
        logout: 'تسجيل الخروج',
        register: 'إنشاء حساب',
        save: 'حفظ',
        cancel: 'إلغاء',
        delete: 'حذف',
        edit: 'تعديل',
        view: 'عرض',
        loading: 'جاري التحميل...',
        error: 'خطأ',
        success: 'نجاح',
        warning: 'تحذير',
        info: 'معلومات'
      },
      parts: {
        title: 'قطع غيار السيارات',
        searchPlaceholder: 'ابحث عن قطع الغيار...',
        partNumber: 'رقم القطعة',
        brand: 'العلامة التجارية',
        category: 'الفئة',
        condition: 'الحالة',
        price: 'السعر',
        availability: 'التوفر',
        compatible: 'متوافق',
        addToCart: 'أضف إلى السلة',
        specifications: 'المواصفات',
        description: 'الوصف',
        images: 'الصور',
        reviews: 'التقييمات'
      },
      search: {
        results: 'نتائج البحث',
        noResults: 'لم يتم العثور على نتائج',
        filters: 'الفلاتر',
        sortBy: 'ترتيب حسب',
        relevance: 'الصلة',
        priceLow: 'السعر: من الأقل إلى الأعلى',
        priceHigh: 'السعر: من الأعلى إلى الأقل',
        newest: 'الأحدث أولاً',
        rating: 'الأعلى تقييماً',
        distance: 'الأقرب أولاً',
        showingResults: 'عرض {{count}} نتيجة',
        refineSearch: 'تحسين البحث'
      },
      validation: {
        required: 'هذا الحقل مطلوب',
        email: 'يرجى إدخال بريد إلكتروني صحيح',
        password: 'يجب أن تكون كلمة المرور 8 أحرف على الأقل',
        phone: 'يرجى إدخال رقم هاتف صحيح',
        minLength: 'مطلوب {{count}} أحرف على الأقل',
        maxLength: 'مسموح بـ {{count}} أحرف كحد أقصى'
      }
    }
  }
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: 'en', // Default language
    fallbackLng: 'en',
    debug: process.env.NODE_ENV === 'development',

    interpolation: {
      escapeValue: false
    },

    // RTL support for Arabic
    react: {
      useSuspense: false
    }
  });

// Custom hook for language management
export const useLanguage = () => {
  const { i18n } = useTranslation();

  const changeLanguage = (lng: string) => {
    i18n.changeLanguage(lng);
    document.documentElement.dir = lng === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('language', lng);
  };

  const currentLanguage = i18n.language;
  const isRTL = currentLanguage === 'ar';

  return {
    currentLanguage,
    changeLanguage,
    isRTL,
    supportedLanguages: [
      { code: 'en', name: 'English', dir: 'ltr' },
      { code: 'ar', name: 'العربية', dir: 'rtl' }
    ]
  };
};

// CSS for RTL support
const rtlStyles = `
  [dir="rtl"] {
    direction: rtl;
    text-align: right;
  }

  [dir="ltr"] {
    direction: ltr;
    text-align: left;
  }

  .margin-right-rtl {
    margin-right: 1rem;
  }

  [dir="rtl"] .margin-right-rtl {
    margin-right: 0;
    margin-left: 1rem;
  }

  .float-left-rtl {
    float: left;
  }

  [dir="rtl"] .float-left-rtl {
    float: right;
  }
`;
```

---

## 7. Testing Strategy

### 7.1 Unit Testing Standards

```typescript
// Unit Testing with Jest and React Testing Library
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';

import UserCard from '../UserCard';
import { authSlice } from '../store/authSlice';

// Test utilities
const createMockStore = (initialState = {}) => {
  return configureStore({
    reducer: {
      auth: authSlice.reducer,
      // ... other reducers
    },
    preloadedState: initialState
  });
};

const renderWithProviders = (
  ui: React.ReactElement,
  { initialState = {}, store = createMockStore(initialState) } = {}
) => {
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <Provider store={store}>
      <BrowserRouter>
        {children}
      </BrowserRouter>
    </Provider>
  );

  return render(ui, { wrapper: Wrapper });
};

// UserCard Tests
describe('UserCard Component', () => {
  const mockUser = {
    id: '1',
    name: 'John Doe',
    email: 'john@example.com',
    role: 'buyer' as const,
    avatar: 'https://example.com/avatar.jpg'
  };

  test('renders user information correctly', () => {
    renderWithProviders(<UserCard user={mockUser} />);

    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('john@example.com')).toBeInTheDocument();
    expect(screen.getByText('buyer')).toBeInTheDocument();

    const avatar = screen.getByAltText('John Doe');
    expect(avatar).toHaveAttribute('src', 'https://example.com/avatar.jpg');
  });

  test('calls onEdit when edit button is clicked', () => {
    const mockOnEdit = jest.fn();
    renderWithProviders(<UserCard user={mockUser} onEdit={mockOnEdit} />);

    fireEvent.click(screen.getByText('Edit'));
    expect(mockOnEdit).toHaveBeenCalledWith('1');
  });

  test('calls onDelete when delete button is clicked', async () => {
    const mockOnDelete = jest.fn().mockResolvedValue(undefined);
    renderWithProviders(<UserCard user={mockUser} onDelete={mockOnDelete} />);

    fireEvent.click(screen.getByText('Delete'));

    await waitFor(() => {
      expect(mockOnDelete).toHaveBeenCalledWith('1');
    });
  });

  test('shows loading state during deletion', async () => {
    const mockOnDelete = jest.fn(() => new Promise(resolve => setTimeout(resolve, 1000)));
    renderWithProviders(<UserCard user={mockUser} onDelete={mockOnDelete} />);

    fireEvent.click(screen.getByText('Delete'));

    expect(screen.getByText('Delete')).toBeDisabled();
    expect(screen.getByText('Delete')).toBeDisabled();
  });

  test('applies compact class when compact prop is true', () => {
    const { container } = renderWithProviders(<UserCard user={mockUser} compact />);
    expect(container.querySelector('.compact')).toBeInTheDocument();
  });
});

// Service Layer Testing
import { searchAPI } from '../services/searchAPI';

describe('Search Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('search returns formatted results', async () => {
    const mockResponse = {
      data: {
        results: [
          { id: '1', title: 'Engine Oil', price: 50 },
          { id: '2', title: 'Oil Filter', price: 15 }
        ],
        totalCount: 2,
        facets: {
          categories: [{ name: 'Engine', count: 2 }]
        }
      }
    };

    // Mock axios or fetch
    jest.spyOn(searchAPI, 'search').mockResolvedValue(mockResponse);

    const result = await searchAPI.search({ query: 'oil' });

    expect(result.data.results).toHaveLength(2);
    expect(result.data.totalCount).toBe(2);
    expect(result.data.results[0].title).toBe('Engine Oil');
  });

  test('search handles API errors gracefully', async () => {
    const mockError = new Error('Network error');
    jest.spyOn(searchAPI, 'search').mockRejectedValue(mockError);

    await expect(searchAPI.search({ query: 'oil' })).rejects.toThrow('Network error');
  });
});
```

### 7.2 Integration Testing

```typescript
// Integration Testing with Docker Compose
import request from 'supertest';
import { app } from '../app';
import { setupTestDatabase, cleanupTestDatabase } from '../test-utils';

describe('API Integration Tests', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('Authentication Flow', () => {
    test('user can register and login', async () => {
      // Register new user
      const registerResponse = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: 'test@example.com',
          password: 'password123',
          firstName: 'Test',
          lastName: 'User',
          language: 'en'
        })
        .expect(201);

      expect(registerResponse.body.success).toBe(true);
      expect(registerResponse.body.data.user.email).toBe('test@example.com');
      expect(registerResponse.body.data.token).toBeDefined();

      // Login with the same user
      const loginResponse = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'test@example.com',
          password: 'password123'
        })
        .expect(200);

      expect(loginResponse.body.success).toBe(true);
      expect(loginResponse.body.data.token).toBeDefined();
    });
  });

  describe('Parts Search Integration', () => {
    test('search returns relevant parts', async () => {
      const response = await request(app)
        .get('/api/v1/search')
        .query({
          q: 'engine oil',
          limit: 10
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.results).toBeDefined();
      expect(Array.isArray(response.body.data.results)).toBe(true);
      expect(response.body.data.totalCount).toBeDefined();
    });

    test('search with filters works correctly', async () => {
      const response = await request(app)
        .get('/api/v1/search')
        .query({
          q: 'oil',
          category: 'engine',
          minPrice: 10,
          maxPrice: 100,
          limit: 5
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.results.length).toBeLessThanOrEqual(5);

      // Verify all results are within price range
      response.body.data.results.forEach((result: any) => {
        expect(result.price).toBeGreaterThanOrEqual(10);
        expect(result.price).toBeLessThanOrEqual(100);
      });
    });
  });

  describe('Order Processing Integration', () => {
    let userToken: string;
    let testListing: any;

    beforeAll(async () => {
      // Create test user and get token
      const loginResponse = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'test@example.com',
          password: 'password123'
        });

      userToken = loginResponse.body.data.token;

      // Create test listing
      const listingResponse = await request(app)
        .post('/api/v1/listings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          partId: 'test-part-id',
          title: 'Test Part',
          price: 50,
          quantity: 10,
          condition: 'new'
        });

      testListing = listingResponse.body.data;
    });

    test('order can be created and processed', async () => {
      const response = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          items: [
            {
              listingId: testListing.id,
              quantity: 2
            }
          ],
          shippingAddress: {
            street: '123 Test St',
            city: 'Dubai',
            country: 'UAE',
            postalCode: '12345'
          },
          paymentMethod: {
            type: 'card',
            token: 'test-payment-token'
          }
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.totalAmount).toBe(100); // 50 * 2
      expect(response.body.data.status).toBe('pending');

      const order = response.body.data;

      // Verify order was created
      const getOrderResponse = await request(app)
        .get(`/api/v1/orders/${order.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(getOrderResponse.body.data.id).toBe(order.id);
    });
  });
});
```

### 7.3 E2E Testing with Playwright

```typescript
// E2E Testing with Playwright
import { test, expect } from '@playwright/test';

test.describe('Automotive Parts Marketplace E2E', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.fill('[data-testid=email]', 'test@example.com');
    await page.fill('[data-testid=password]', 'password123');
    await page.click('[data-testid=login-button]');
    await expect(page.locator('[data-testid=user-menu]')).toBeVisible();
  });

  test('user can search for parts and view details', async ({ page }) => {
    // Navigate to parts catalog
    await page.click('[data-testid=parts-nav]');
    await expect(page).toHaveURL('/parts');

    // Search for specific part
    await page.fill('[data-testid=search-input]', 'engine oil');
    await page.click('[data-testid=search-button]');

    // Verify search results
    await expect(page.locator('[data-testid=search-results]')).toBeVisible();
    await expect(page.locator('[data-testid=part-card]')).toHaveCount.greaterThan(0);

    // Click on first result
    await page.click('[data-testid=part-card]:first-child');

    // Verify part details page
    await expect(page.locator('[data-testid=part-title]')).toBeVisible();
    await expect(page.locator('[data-testid=part-price]')).toBeVisible();
    await expect(page.locator('[data-testid=add-to-cart]')).toBeVisible();
  });

  test('user can add parts to cart and checkout', async ({ page }) => {
    // Search and add part to cart
    await page.goto('/parts');
    await page.fill('[data-testid=search-input]', 'oil filter');
    await page.click('[data-testid=search-button]');

    await page.click('[data-testid=add-to-cart]:first-child');

    // Verify cart notification
    await expect(page.locator('[data-testid=cart-notification]')).toBeVisible();
    await expect(page.locator('[data-testid=cart-count]')).toContainText('1');

    // Navigate to cart
    await page.click('[data-testid=cart-icon]');
    await expect(page).toHaveURL('/cart');

    // Verify cart contents
    await expect(page.locator('[data-testid=cart-item]')).toHaveCount(1);
    await expect(page.locator('[data-testid=cart-total]')).toBeVisible();

    // Proceed to checkout
    await page.click('[data-testid=checkout-button]');

    // Fill shipping information
    await page.fill('[data-testid=shipping-address]', '123 Test St');
    await page.fill('[data-testid=shipping-city]', 'Dubai');
    await page.selectOption('[data-testid=shipping-country]', 'UAE');

    // Place order
    await page.click('[data-testid=place-order-button]');

    // Verify order confirmation
    await expect(page.locator('[data-testid=order-confirmation]')).toBeVisible();
    await expect(page.locator('[data-testid=order-number]')).toBeVisible();
  });

  test('RTL language switch works correctly', async ({ page }) => {
    // Switch to Arabic
    await page.click('[data-testid=language-switcher]');
    await page.click('[data-testid=arabic-option]');

    // Verify RTL layout
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('[data-testid=parts-nav]')).toContainText('قطع غيار');

    // Verify search functionality in Arabic
    await page.fill('[data-testid=search-input]', 'زيت المحرك');
    await page.click('[data-testid=search-button]');

    await expect(page.locator('[data-testid=search-results]')).toBeVisible();
  });

  test('VIN compatibility checker works', async ({ page }) => {
    await page.goto('/vin-checker');

    // Enter VIN number
    await page.fill('[data-testid=vin-input]', '1HGCM82633A123456');
    await page.click('[data-testid=check-vin-button]');

    // Wait for vehicle decoding
    await expect(page.locator('[data-testid=vehicle-info]')).toBeVisible();
    await expect(page.locator('[data-testid=compatible-parts]')).toBeVisible();

    // Verify compatible parts are shown
    const compatibleParts = page.locator('[data-testid=compatible-part]');
    await expect(compatibleParts).toHaveCount.greaterThan(0);

    // Click on compatible part
    await compatibleParts.first().click();
    await expect(page.locator('[data-testid=part-details]')).toBeVisible();
  });

  test('supplier dashboard functionality', async ({ page }) => {
    // Navigate to supplier dashboard
    await page.goto('/supplier/dashboard');

    // Verify dashboard elements
    await expect(page.locator('[data-testid=inventory-overview]')).toBeVisible();
    await expect(page.locator('[data-testid=orders-summary]')).toBeVisible();
    await expect(page.locator('[data-testid=revenue-chart]')).toBeVisible();

    // Add new listing
    await page.click('[data-testid=add-listing-button]');

    await page.fill('[data-testid=part-title]', 'Test Part');
    await page.fill('[data-testid=part-price]', '100');
    await page.fill('[data-testid=part-quantity]', '10');
    await page.selectOption('[data-testid=part-condition]', 'new');

    await page.click('[data-testid=save-listing-button]');

    // Verify listing was created
    await expect(page.locator('[data-testid=success-message]')).toBeVisible();
    await expect(page.locator('[data-testid=listing-item]')).toHaveCount.greaterThan(0);
  });
});
```

---

## 8. Development Workflow and Tools

### 8.1 Development Environment Setup

```yaml
# docker-compose.dev.yml
version: '3.8'

services:
  # Application Services
  auth-service:
    build:
      context: ./services/auth
      dockerfile: Dockerfile.dev
    ports:
      - "3001:3001"
    environment:
      - NODE_ENV=development
      - DATABASE_URL=postgresql://dev:dev@postgres:5432/garhub_dev
      - REDIS_URL=redis://redis:6379
      - JWT_SECRET=dev-secret
    volumes:
      - ./services/auth:/app
      - /app/node_modules
    depends_on:
      - postgres
      - redis

  catalog-service:
    build:
      context: ./services/catalog
      dockerfile: Dockerfile.dev
    ports:
      - "3003:3003"
    environment:
      - NODE_ENV=development
      - DATABASE_URL=postgresql://dev:dev@postgres:5432/garhub_dev
      - REDIS_URL=redis://redis:6379
      - ELASTICSEARCH_URL=http://elasticsearch:9200
    volumes:
      - ./services/catalog:/app
      - /app/node_modules
    depends_on:
      - postgres
      - redis
      - elasticsearch

  search-service:
    build:
      context: ./services/search
      dockerfile: Dockerfile.dev
    ports:
      - "3004:3004"
    environment:
      - NODE_ENV=development
      - ELASTICSEARCH_URL=http://elasticsearch:9200
      - REDIS_URL=redis://redis:6379
    volumes:
      - ./services/search:/app
      - /app/node_modules
    depends_on:
      - elasticsearch
      - redis

  # Frontend Application
  web-app:
    build:
      context: ./web
      dockerfile: Dockerfile.dev
    ports:
      - "3000:3000"
    environment:
      - REACT_APP_API_URL=http://localhost:8080
      - REACT_APP_ENV=development
    volumes:
      - ./web:/app
      - /app/node_modules
    depends_on:
      - api-gateway

  # Database Services
  postgres:
    image: postgres:15-alpine
    ports:
      - "5432:5432"
    environment:
      - POSTGRES_DB=garhub_dev
      - POSTGRES_USER=dev
      - POSTGRES_PASSWORD=dev
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./database/init.sql:/docker-entrypoint-initdb.d/init.sql

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

  elasticsearch:
    image: elasticsearch:8.11.1
    ports:
      - "9200:9200"
      - "9300:9300"
    environment:
      - discovery.type=single-node
      - xpack.security.enabled=false
      - "ES_JAVA_OPTS=-Xms1g -Xmx1g"
    volumes:
      - elasticsearch_data:/usr/share/elasticsearch/data

  # API Gateway
  api-gateway:
    build:
      context: ./gateway
      dockerfile: Dockerfile.dev
    ports:
      - "8080:8080"
    environment:
      - NODE_ENV=development
    volumes:
      - ./gateway:/app
      - /app/node_modules
    depends_on:
      - auth-service
      - catalog-service
      - search-service

volumes:
  postgres_data:
  redis_data:
  elasticsearch_data:
```

### 8.2 Package.json Scripts

```json
{
  "name": "garhub-marketplace",
  "version": "1.0.0",
  "private": true,
  "workspaces": [
    "services/*",
    "web",
    "gateway"
  ],
  "scripts": {
    "dev": "concurrently \"npm run dev:services\" \"npm run dev:web\"",
    "dev:services": "docker-compose -f docker-compose.dev.yml up --build",
    "dev:web": "cd web && npm start",
    "test": "npm run test:services && npm run test:web",
    "test:services": "npm run test --workspaces --if-present",
    "test:web": "cd web && npm test",
    "test:e2e": "playwright test",
    "lint": "npm run lint --workspaces --if-present",
    "lint:fix": "npm run lint:fix --workspaces --if-present",
    "build": "npm run build --workspaces --if-present",
    "type-check": "npm run type-check --workspaces --if-present",
    "migrate": "cd services/database && npm run migrate",
    "seed": "cd services/database && npm run seed",
    "start": "concurrently \"npm run start:services\" \"npm run start:web\"",
    "start:services": "docker-compose up -d",
    "start:web": "cd web && npm start",
    "logs": "docker-compose logs -f",
    "clean": "docker-compose down -v && npm run clean:modules",
    "clean:modules": "rm -rf node_modules services/*/node_modules web/node_modules"
  },
  "devDependencies": {
    "@playwright/test": "^1.40.0",
    "@types/jest": "^29.5.0",
    "@typescript-eslint/eslint-plugin": "^6.0.0",
    "@typescript-eslint/parser": "^6.0.0",
    "concurrently": "^8.2.0",
    "eslint": "^8.50.0",
    "eslint-config-prettier": "^9.0.0",
    "eslint-plugin-prettier": "^5.0.0",
    "jest": "^29.7.0",
    "prettier": "^3.0.0",
    "typescript": "^5.2.0"
  },
  "engines": {
    "node": ">=18.0.0",
    "npm": ">=9.0.0"
  }
}
```

---

## 9. Monitoring and Observability

### 9.1 Application Monitoring

```typescript
// Custom Metrics and Monitoring
import { createPrometheusMetrics } from './metrics';

class ApplicationMonitor {
  private metrics = createPrometheusMetrics();

  // Request metrics
  recordRequestDuration(duration: number, endpoint: string, method: string) {
    this.metrics.httpRequestDuration
      .labels(endpoint, method)
      .observe(duration);
  }

  recordRequestCount(endpoint: string, method: string, statusCode: number) {
    this.metrics.httpRequestCount
      .labels(endpoint, method, statusCode.toString())
      .inc();
  }

  // Business metrics
  recordUserRegistration() {
    this.metrics.userRegistrations.inc();
  }

  recordSearch(query: string, resultCount: number) {
    this.metrics.searchQueries.inc();
    this.metrics.searchResults.set(resultCount);
    this.metrics.searchQueryLength.observe(query.length);
  }

  recordOrderCreation(amount: number) {
    this.metrics.orders.inc();
    this.metrics.orderAmount.observe(amount);
  }

  recordPaymentProcessing(duration: number, success: boolean) {
    this.metrics.paymentDuration.observe(duration);
    if (success) {
      this.metrics.paymentSuccess.inc();
    } else {
      this.metrics.paymentFailure.inc();
    }
  }

  // Database metrics
  recordDatabaseQuery(operation: string, duration: number, success: boolean) {
    this.metrics.databaseQueries
      .labels(operation, success.toString())
      .observe(duration);
  }

  // Cache metrics
  recordCacheHit(key: string) {
    this.metrics.cacheHits.labels(this.getCacheType(key)).inc();
  }

  recordCacheMiss(key: string) {
    this.metrics.cacheMisses.labels(this.getCacheType(key)).inc();
  }

  private getCacheType(key: string): string {
    if (key.startsWith('session:')) return 'session';
    if (key.startsWith('search:')) return 'search';
    if (key.startsWith('part:')) return 'part';
    return 'other';
  }
}

// Metrics definitions
function createPrometheusMetrics() {
  const register = new promClient.Registry();

  // HTTP metrics
  const httpRequestDuration = new promClient.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['endpoint', 'method'],
    buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10]
  });

  const httpRequestCount = new promClient.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['endpoint', 'method', 'status_code']
  });

  // Business metrics
  const userRegistrations = new promClient.Counter({
    name: 'user_registrations_total',
    help: 'Total number of user registrations'
  });

  const searchQueries = new promClient.Counter({
    name: 'search_queries_total',
    help: 'Total number of search queries'
  });

  const searchResults = new promClient.Gauge({
    name: 'search_results_count',
    help: 'Number of search results returned'
  });

  const orders = new promClient.Counter({
    name: 'orders_total',
    help: 'Total number of orders created'
  });

  const orderAmount = new promClient.Histogram({
    name: 'order_amount',
    help: 'Order amount in AED',
    buckets: [50, 100, 200, 500, 1000, 2000, 5000]
  });

  const paymentDuration = new promClient.Histogram({
    name: 'payment_processing_duration_seconds',
    help: 'Duration of payment processing in seconds',
    buckets: [1, 2, 3, 5, 10, 15, 30]
  });

  const paymentSuccess = new promClient.Counter({
    name: 'payment_success_total',
    help: 'Total number of successful payments'
  });

  const paymentFailure = new promClient.Counter({
    name: 'payment_failure_total',
    help: 'Total number of failed payments'
  });

  // Database metrics
  const databaseQueries = new promClient.Histogram({
    name: 'database_query_duration_seconds',
    help: 'Duration of database queries in seconds',
    labelNames: ['operation', 'success'],
    buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]
  });

  // Cache metrics
  const cacheHits = new promClient.Counter({
    name: 'cache_hits_total',
    help: 'Total number of cache hits',
    labelNames: ['type']
  });

  const cacheMisses = new promClient.Counter({
    name: 'cache_misses_total',
    help: 'Total number of cache misses',
    labelNames: ['type']
  });

  // Register all metrics
  register.registerMetric(httpRequestDuration);
  register.registerMetric(httpRequestCount);
  register.registerMetric(userRegistrations);
  register.registerMetric(searchQueries);
  register.registerMetric(searchResults);
  register.registerMetric(orders);
  register.registerMetric(orderAmount);
  register.registerMetric(paymentDuration);
  register.registerMetric(paymentSuccess);
  register.registerMetric(paymentFailure);
  register.registerMetric(databaseQueries);
  register.registerMetric(cacheHits);
  register.registerMetric(cacheMisses);

  return {
    httpRequestDuration,
    httpRequestCount,
    userRegistrations,
    searchQueries,
    searchResults,
    orders,
    orderAmount,
    paymentDuration,
    paymentSuccess,
    paymentFailure,
    databaseQueries,
    cacheHits,
    cacheMisses
  };
}

// Health Check Implementation
interface HealthCheckResult {
  status: 'healthy' | 'unhealthy' | 'degraded';
  checks: {
    [key: string]: {
      status: 'pass' | 'fail' | 'warn';
      duration: number;
      message?: string;
    };
  };
  duration: number;
  timestamp: string;
}

class HealthChecker {
  async performHealthChecks(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    const checks = await Promise.allSettled([
      this.checkDatabase(),
      this.checkRedis(),
      this.checkElasticsearch(),
      this.checkExternalServices()
    ]);

    const results = checks.map((result, index) => {
      const checkName = ['database', 'redis', 'elasticsearch', 'external_services'][index];
      if (result.status === 'fulfilled') {
        return result.value;
      } else {
        return {
          [checkName]: {
            status: 'fail',
            duration: 0,
            message: result.reason.message
          }
        };
      }
    });

    const allChecks = results.reduce((acc, curr) => ({ ...acc, ...curr }), {});
    const duration = Date.now() - startTime;

    // Determine overall status
    const statuses = Object.values(allChecks).map((check: any) => check.status);
    const hasFailures = statuses.includes('fail');
    const hasWarnings = statuses.includes('warn');

    let overallStatus: 'healthy' | 'unhealthy' | 'degraded';
    if (hasFailures) {
      overallStatus = 'unhealthy';
    } else if (hasWarnings) {
      overallStatus = 'degraded';
    } else {
      overallStatus = 'healthy';
    }

    return {
      status: overallStatus,
      checks: allChecks,
      duration,
      timestamp: new Date().toISOString()
    };
  }

  private async checkDatabase() {
    const startTime = Date.now();
    try {
      await this.databaseClient.query('SELECT 1');
      const duration = Date.now() - startTime;
      return {
        database: {
          status: 'pass' as const,
          duration,
          message: 'Database connection successful'
        }
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      return {
        database: {
          status: 'fail' as const,
          duration,
          message: error.message
        }
      };
    }
  }

  private async checkRedis() {
    const startTime = Date.now();
    try {
      await this.redisClient.ping();
      const duration = Date.now() - startTime;
      return {
        redis: {
          status: 'pass' as const,
          duration,
          message: 'Redis connection successful'
        }
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      return {
        redis: {
          status: 'fail' as const,
          duration,
          message: error.message
        }
      };
    }
  }

  private async checkElasticsearch() {
    const startTime = Date.now();
    try {
      await this.elasticsearchClient.ping();
      const duration = Date.now() - startTime;
      return {
        elasticsearch: {
          status: 'pass' as const,
          duration,
          message: 'Elasticsearch connection successful'
        }
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      return {
        elasticsearch: {
          status: 'fail' as const,
          duration,
          message: error.message
        }
      };
    }
  }

  private async checkExternalServices() {
    const startTime = Date.now();
    try {
      // Check payment gateway
      const paymentHealth = await this.checkPaymentGateway();

      // Check VIN decoder service
      const vinHealth = await this.checkVINDecoder();

      const duration = Date.now() - startTime;
      const allHealthy = paymentHealth.status === 'pass' && vinHealth.status === 'pass';

      return {
        external_services: {
          status: allHealthy ? 'pass' : 'fail',
          duration,
          message: allHealthy ? 'All external services healthy' : 'Some external services unavailable',
          services: { payment: paymentHealth, vin: vinHealth }
        }
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      return {
        external_services: {
          status: 'fail' as const,
          duration,
          message: error.message
        }
      };
    }
  }
}
```

---

## 10. Conclusion

This technical specification document provides comprehensive guidance for the development team implementing the automotive parts marketplace. The specifications cover:

1. **Architecture**: Microservices design with clear service boundaries and responsibilities
2. **Database Design**: Scalable PostgreSQL schema with performance optimization
3. **API Standards**: RESTful design with comprehensive error handling and security
4. **Security**: Multi-layered security approach with authentication, authorization, and data protection
5. **Performance**: Optimization strategies for database, caching, and search functionality
6. **Frontend**: React/TypeScript standards with state management and internationalization
7. **Testing**: Comprehensive testing strategy covering unit, integration, and E2E tests
8. **Monitoring**: Observability with metrics, health checks, and performance tracking

**Key Technical Decisions:**

- **Node.js/TypeScript** for consistent type safety across backend services
- **React/TypeScript** for frontend with Redux Toolkit for state management
- **PostgreSQL** as primary database with Redis for caching
- **Elasticsearch** for advanced search capabilities
- **Docker/Kubernetes** for containerization and orchestration
- **AWS** for cloud infrastructure and services

**Performance Targets:**
- API response times < 500ms (95th percentile)
- Database query times < 100ms (95th percentile)
- Search response times < 1s (95th percentile)
- 99.9% uptime availability
- Support for 10,000+ concurrent users

**Development Standards:**
- TypeScript strict mode for type safety
- ESLint and Prettier for code formatting
- Jest for unit testing with 80%+ coverage
- Playwright for E2E testing
- Docker for development environment consistency

This specification serves as the technical foundation for building a scalable, secure, and performant automotive parts marketplace that can handle the requirements of B2B customers in the UAE/GCC region while maintaining high standards of code quality and operational excellence.