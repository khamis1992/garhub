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