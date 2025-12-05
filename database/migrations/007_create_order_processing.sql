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