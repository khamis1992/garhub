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