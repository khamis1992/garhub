# GarHub Database Documentation

## Overview

This directory contains the complete database setup for the GarHub B2B Automotive Parts Marketplace. The database is designed for high-performance, multi-tenant operations with comprehensive security and monitoring capabilities.

## Architecture

### Core Features
- **Multi-tenant Architecture**: Complete data isolation between tenants
- **VIN Compatibility System**: Advanced automotive parts compatibility matching
- **Real-time Inventory Management**: High-frequency inventory updates
- **Comprehensive Audit Trail**: Full data change tracking
- **Performance Optimized**: Indexes, views, and query optimization
- **Arabic/English Support**: Full bilingual data support

### Database Statistics
- **Tables**: 45+ production tables
- **Indexes**: 50+ performance indexes
- **Views**: 4 business intelligence views
- **Functions**: 8+ database functions
- **Triggers**: 8 data integrity triggers
- **Migrations**: 11 sequential migrations

## Directory Structure

```
database/
├── migrations/           # Database schema migrations
│   ├── 001_initial_setup.sql
│   ├── 002_create_enums.sql
│   ├── 003_create_core_tables.sql
│   ├── 004_create_vehicle_catalog.sql
│   ├── 005_create_parts_catalog.sql
│   ├── 006_create_inventory_listings.sql
│   ├── 007_create_order_processing.sql
│   ├── 008_create_audit_compliance.sql
│   ├── 009_create_indexes_views.sql
│   ├── 010_create_functions_triggers.sql
│   └── 011_enable_row_level_security.sql
├── seeds/               # Sample and test data
│   ├── 001_seed_vehicle_data.sql
│   ├── 002_seed_parts_brands.sql
│   └── 003_seed_test_data.sql
├── config/              # Database configuration
│   ├── postgresql.conf
│   └── pg_hba.conf
├── scripts/             # Deployment and utility scripts
│   ├── deploy.sh        # Production deployment script
│   ├── monitor.sh       # Database monitoring script
│   └── benchmark.sh     # Performance benchmarking script
└── README.md           # This documentation
```

## Quick Start

### Prerequisites

- PostgreSQL 14+ with required extensions:
  - `uuid-ossp`
  - `pg_trgm`
  - `btree_gin`
  - `btree_gist`
  - `pg_stat_statements`

- Environment variables:
  ```bash
  export DB_HOST=localhost
  export DB_PORT=5432
  export DB_NAME=garhub_db
  export DB_USER=garhub_app
  export DB_PASSWORD=your_secure_password
  export DB_ADMIN=postgres
  export DB_ADMIN_PASSWORD=admin_password
  ```

### Deployment

1. **Run full deployment:**
   ```bash
   cd database
   chmod +x scripts/deploy.sh
   ./scripts/deploy.sh
   ```

2. **Deploy with specific options:**
   ```bash
   ./scripts/deploy.sh --dry-run          # Check prerequisites only
   ./scripts/deploy.sh --migrations-only  # Run migrations only
   ./scripts/deploy.sh --seed-only        # Run seed data only
   ```

### Monitoring

1. **Full monitoring:**
   ```bash
   chmod +x scripts/monitor.sh
   ./scripts/monitor.sh
   ```

2. **Health check only:**
   ```bash
   ./scripts/monitor.sh --health-check
   ```

3. **Quick metrics:**
   ```bash
   ./scripts/monitor.sh --quick
   ```

### Performance Benchmarking

1. **Full benchmark:**
   ```bash
   chmod +x scripts/benchmark.sh
   ./scripts/benchmark.sh
   ```

2. **Specific tests:**
   ```bash
   ./scripts/benchmark.sh --search-only   # Search performance only
   ./scripts/benchmark.sh --write-only    # Write performance only
   ```

## Database Schema

### Core Tables

#### Multi-Tenant Foundation
- `tenants` - Multi-tenant configuration and limits
- `tenant_settings` - Tenant-specific settings and features
- `users` - User accounts with role-based access
- `addresses` - Multi-language address management

#### Vehicle Catalog
- `vehicle_makes` - Vehicle manufacturers (Toyota, Nissan, etc.)
- `vehicle_models` - Vehicle models with Arabic support
- `vehicle_trims` - Vehicle trim levels and specifications
- `vehicles` - Individual vehicle records with VIN support
- `vin_decoding_cache` - Caching for VIN lookup performance

#### Parts Catalog
- `parts_categories` - Hierarchical parts categories
- `parts_brands` - Parts brands with quality ratings
- `parts` - Master parts catalog with specifications
- `part_compatibility` - Vehicle compatibility matrix
- `parts_interchange` - Parts interchange relationships

#### Marketplace & Inventory
- `inventory_items` - Real-time inventory management
- `marketplace_listings` - B2B marketplace listings
- `listing_images` - Product image management
- `bulk_pricing_tiers` - B2B bulk pricing

#### Order Processing
- `shopping_carts` - Shopping cart management
- `shopping_cart_items` - Cart items with snapshots
- `orders` - Order processing with B2B features
- `order_items` - Order items with compatibility
- `order_status_history` - Order status tracking
- `order_payments` - Payment processing

#### Audit & Compliance
- `audit_log` - Complete data change audit trail
- `data_privacy_requests` - GDPR/PDPL compliance
- `compliance_events` - Security and compliance logging

### Key Features

#### Row Level Security (RLS)
- Complete tenant data isolation
- User-specific data access
- Public read access for catalog
- Role-based permissions

#### Performance Optimizations
- Composite indexes for common queries
- Full-text search with trigrams
- Geospatial indexes for location search
- Partial indexes for active records

#### Business Intelligence Views
- `parts_catalog_summary` - Parts analytics
- `seller_performance_metrics` - Seller KPIs
- `product_performance_analytics` - Product performance
- `vin_compatibility_stats` - Compatibility statistics

#### Database Functions
- `validate_vin_format()` - VIN validation
- `get_compatibility_confidence()` - Compatibility scoring
- `calculate_order_totals()` - Order calculations
- `update_inventory_levels()` - Inventory management
- `calculate_seller_commission()` - Commission calculations

## Configuration

### PostgreSQL Configuration

The provided `postgresql.conf` is optimized for:
- High concurrent connections (200 max)
- Large memory allocation (4GB shared_buffers)
- Write-intensive workloads
- Complex analytical queries
- Full-text search operations

### Security Configuration

The `pg_hba.conf` provides:
- SSL encryption for production
- Role-based access control
- Connection limiting
- Network segmentation

## Performance Guidelines

### Query Optimization

1. **Parts Search:**
   ```sql
   -- Use full-text search
   SELECT * FROM parts
   WHERE to_tsvector('english', name || ' ' || description)
   @@ plainto_tsquery('oil filter');

   -- Use compatibility search
   SELECT p.* FROM parts p
   JOIN part_compatibility pc ON p.id = pc.part_id
   WHERE pc.make_id = $1 AND pc.model_id = $2;
   ```

2. **Inventory Queries:**
   ```sql
   -- Tenant-isolated inventory
   SELECT * FROM inventory_items
   WHERE tenant_id = current_setting('app.tenant_id')::UUID
   AND quantity_available > 0;
   ```

3. **Analytics Queries:**
   ```sql
   -- Use materialized views for complex analytics
   SELECT * FROM seller_performance_metrics
   WHERE tenant_id = $1;
   ```

### Index Usage

- Use composite indexes for multi-column filters
- Leverage partial indexes for active data
- Monitor unused indexes with `pg_stat_user_indexes`
- Regularly update table statistics with `ANALYZE`

## Monitoring & Maintenance

### Health Checks

Monitor these key metrics:
- Connection usage percentage
- Cache hit ratio (should be >90%)
- Slow queries (>1000ms)
- Vacuum/analyze schedules
- Replication lag (if using replicas)

### Maintenance Tasks

1. **Regular Vacuum:**
   ```sql
   -- Run vacuum on high-traffic tables
   VACUUM ANALYZE parts;
   VACUUM ANALYZE marketplace_listings;
   VACUUM ANALYZE orders;
   ```

2. **Index Maintenance:**
   ```sql
   -- Check for unused indexes
   SELECT schemaname, tablename, indexname
   FROM pg_stat_user_indexes
   WHERE idx_scan = 0;
   ```

3. **Statistics Update:**
   ```sql
   -- Update table statistics for query planner
   ANALYZE parts;
   ANALYZE part_compatibility;
   ```

## Backup & Recovery

### Backup Strategy

1. **Full Backups:**
   ```bash
   pg_dump -h $DB_HOST -U $DB_ADMIN -d $DB_NAME \
     --no-owner --no-privileges --clean --if-exists \
     garhub_backup_$(date +%Y%m%d).sql
   ```

2. **Point-in-Time Recovery:**
   - Enable WAL archiving in `postgresql.conf`
   - Configure `archive_command`
   - Test restore procedures regularly

## Security

### Data Protection

- Row Level Security enabled
- SSL connections required
- Audit logging enabled
- Input validation at database level
- SQL injection prevention

### Compliance

- GDPR/PDPL compliant audit trails
- Data privacy request handling
- Role-based access control
- Multi-tenant data isolation

## Troubleshooting

### Common Issues

1. **High Connection Usage:**
   - Check connection pool configuration
   - Monitor for connection leaks
   - Consider connection pooler like PgBouncer

2. **Slow Queries:**
   - Use `EXPLAIN ANALYZE` to analyze query plans
   - Check missing indexes
   - Monitor query statistics with `pg_stat_statements`

3. **Lock Contention:**
   - Monitor with `pg_locks`
   - Identify long-running transactions
   - Optimize transaction boundaries

## Development Guidelines

### Adding New Tables

1. Follow naming conventions (snake_case)
2. Include appropriate constraints
3. Add created_at/updated_at timestamps
4. Create proper indexes
5. Add RLS policies for multi-tenant data
6. Include audit trail triggers

### Migration Process

1. Create new migration file with next number
2. Test migration on staging
3. Include rollback procedures
4. Update this documentation
5. Deploy with `./scripts/deploy.sh`

## Support

For database-related issues:

1. Check the monitoring scripts for current status
2. Review the deployment logs
3. Consult the PostgreSQL documentation
4. Check the application logs for connection issues
5. Use the benchmark script to identify performance bottlenecks