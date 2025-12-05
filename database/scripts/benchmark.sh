#!/bin/bash

# GarHub Database Performance Benchmark Script
# Created: 2024-12-04
# Description: Production database performance testing and benchmarking

set -euo pipefail

# Configuration
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-garhub_db}"
DB_USER="${DB_USER:-garhub_app}"
BENCHMARK_RESULTS="${BENCHMARK_RESULTS:-./benchmark_results_$(date +%Y%m%d_%H%M%S).json}"
CONCURRENCY="${CONCURRENCY:-10}"  # Number of concurrent connections
DURATION="${DURATION:-60}"        # Test duration in seconds
WARMUP_TIME="${WARMUP_TIME:-30}"  # Warmup time in seconds

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if pgbench is installed
check_prerequisites() {
    log_info "Checking prerequisites..."

    if ! command -v pgbench &> /dev/null; then
        log_error "pgbench is not installed. Please install PostgreSQL-contrib package."
        exit 1
    fi

    if ! PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c '\q' &> /dev/null; then
        log_error "Cannot connect to database"
        exit 1
    fi

    log_success "Prerequisites check passed"
}

# Initialize benchmark results
init_results() {
    mkdir -p "$(dirname "$BENCHMARK_RESULTS")"

    cat > "$BENCHMARK_RESULTS" << EOF
{
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "database": "$DB_NAME",
  "host": "$DB_HOST:$DB_PORT",
  "configuration": {
    "concurrency": $CONCURRENCY,
    "duration": $DURATION,
    "warmup_time": $WARMUP_TIME
  },
  "results": {
EOF
}

# Get database statistics before benchmark
get_baseline_stats() {
    log_info "Collecting baseline statistics..."

    local query="
    SELECT json_build_object(
        'total_connections', COUNT(*),
        'database_size_bytes', pg_database_size('$DB_NAME'),
        'cache_hit_ratio', ROUND(SUM(blks_hit) * 100.0 / NULLIF(SUM(blks_hit + blks_read), 0), 2),
        'active_connections', COUNT(*) FILTER (WHERE state = 'active')
    ) as baseline_stats
    FROM pg_stat_activity WHERE datname = '$DB_NAME';
    "

    local baseline=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "$query")
    echo "\"baseline\": $baseline," >> "$BENCHMARK_RESULTS"
}

# Benchmark parts catalog search performance
benchmark_parts_search() {
    log_info "Benchmarking parts catalog search performance..."

    # Create temporary search benchmark script
    cat > /tmp/search_benchmark.sql << 'EOF'
-- Parts Search Benchmark
-- Test various search patterns typical for automotive parts marketplace

\set random_part_id random(1, 1000)
\set random_vin random(10000000000000000, 99999999999999999)

-- Test 1: Part number lookup (most common)
EXPLAIN (ANALYZE, BUFFERS) SELECT p.id, p.name, p.part_number, b.name as brand_name, c.name as category_name, p.msrp
FROM parts p
JOIN parts_brands b ON p.brand_id = b.id
JOIN parts_categories c ON p.category_id = c.id
WHERE p.part_number LIKE 'OEM%' AND p.status = 'active'
ORDER BY p.name
LIMIT 20;

-- Test 2: Full-text search
EXPLAIN (ANALYZE, BUFFERS) SELECT p.id, p.name, p.name_ar, p.description, p.msrp
FROM parts p
WHERE to_tsvector('english', p.name || ' ' || COALESCE(p.description, '')) @@ plainto_tsquery('oil filter')
AND p.status = 'active'
ORDER BY p.msrp
LIMIT 10;

-- Test 3: Compatibility search by make/model
EXPLAIN (ANALYZE, BUFFERS) SELECT p.id, p.name, p.part_number, b.name as brand_name, pc.compatibility_confidence
FROM parts p
JOIN parts_brands b ON p.brand_id = b.id
JOIN part_compatibility pc ON p.id = pc.part_id
JOIN vehicle_makes vm ON pc.make_id = vm.id
WHERE vm.name = 'Toyota' AND pc.status = 'confirmed' AND p.status = 'active'
ORDER BY pc.compatibility_confidence DESC
LIMIT 15;

-- Test 4: Price range search with pagination
EXPLAIN (ANALYZE, BUFFERS) SELECT p.id, p.name, p.part_number, p.msrp, b.name as brand_name
FROM parts p
JOIN parts_brands b ON p.brand_id = b.id
WHERE p.status = 'active' AND p.msrp BETWEEN 50 AND 500
ORDER BY p.msrp
LIMIT 20 OFFSET :random_part_id;

-- Test 5: VIN compatibility lookup
EXPLAIN (ANALYZE, BUFFERS) SELECT p.id, p.name, p.part_number, pc.compatibility_confidence, pc.fitment_notes
FROM parts p
JOIN part_compatibility pc ON p.id = pc.part_id
JOIN vehicles v ON pc.vehicle_id = v.id
WHERE v.vin = :random_vin AND pc.status = 'confirmed';
EOF

    # Run search benchmark
    local search_results=$(PGPASSWORD="$DB_PASSWORD" pgbench -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -n -c "$CONCURRENCY" -j "$DURATION" -f /tmp/search_benchmark.sql 2>/dev/null | grep -E "(tps|latency)" || echo "{}")

    echo "\"search_performance\": $search_results," >> "$BENCHMARK_RESULTS"
    log_success "Parts search benchmark completed"
}

# Benchmark inventory and marketplace performance
benchmark_marketplace() {
    log_info "Benchmarking marketplace performance..."

    cat > /tmp/marketplace_benchmark.sql << 'EOF'
-- Marketplace Benchmark
-- Test typical marketplace operations

\set random_user_id random(550e840000000000000000000001, 550e840000000000000000000999)
\set random_part_id random(1, 1000)

-- Test 1: Active listings with filters
EXPLAIN (ANALYZE, BUFFERS) SELECT ml.id, ml.title, ml.base_price, p.name as part_name, p.part_number, b.name as brand_name
FROM marketplace_listings ml
JOIN parts p ON ml.part_id = p.id
JOIN parts_brands b ON p.brand_id = b.id
WHERE ml.status = 'active' AND ml.quantity_available > 0
AND ml.base_price BETWEEN 100 AND 1000
ORDER BY ml.created_at DESC
LIMIT 20;

-- Test 2: Seller inventory lookup
EXPLAIN (ANALYZE, BUFFERS) SELECT ii.id, ii.quantity_available, ii.sku, p.name as part_name, p.part_number
FROM inventory_items ii
JOIN parts p ON ii.part_id = p.id
WHERE ii.tenant_id = :random_user_id AND ii.quantity_available > 0
ORDER BY ii.quantity_available DESC
LIMIT 50;

-- Test 3: Order processing simulation
EXPLAIN (ANALYZE, BUFFERS) WITH order_data AS (
    SELECT id, total_amount, customer_id
    FROM orders
    WHERE status IN ('pending', 'confirmed')
    ORDER BY created_at
    LIMIT 10 FOR UPDATE SKIP LOCKED
)
SELECT o.id, o.total_amount, COUNT(oi.id) as item_count
FROM order_data o
JOIN order_items oi ON o.id = oi.order_id
GROUP BY o.id, o.total_amount;

-- Test 4: Analytics query - seller performance
EXPLAIN (ANALYZE, BUFFERS) SELECT
    t.tenant_name,
    COUNT(DISTINCT ml.id) as total_listings,
    SUM(ml.quantity_available) as total_inventory,
    COUNT(DISTINCT o.id) as total_orders,
    SUM(o.total_amount) as total_revenue
FROM tenants t
LEFT JOIN marketplace_listings ml ON t.id = ml.tenant_id AND ml.status = 'active'
LEFT JOIN orders o ON t.id = o.tenant_id AND o.status = 'delivered'
WHERE t.status = 'active'
GROUP BY t.id, t.tenant_name
ORDER BY total_revenue DESC NULLS LAST
LIMIT 20;

-- Test 5: Compatibility confidence calculation
EXPLAIN (ANALYZE, BUFFERS) SELECT
    p.id,
    p.name,
    p.part_number,
    COUNT(pc.id) as compatibility_count,
    AVG(pc.compatibility_confidence) as avg_confidence,
    COUNT(DISTINCT pc.make_id) as makes_supported
FROM parts p
LEFT JOIN part_compatibility pc ON p.id = pc.part_id AND pc.status = 'confirmed'
WHERE p.status = 'active'
GROUP BY p.id, p.name, p.part_number
HAVING COUNT(pc.id) > 0
ORDER BY avg_confidence DESC
LIMIT 25;
EOF

    local marketplace_results=$(PGPASSWORD="$DB_PASSWORD" pgbench -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -n -c "$CONCURRENCY" -j "$DURATION" -f /tmp/marketplace_benchmark.sql 2>/dev/null | grep -E "(tps|latency)" || echo "{}")

    echo "\"marketplace_performance\": $marketplace_results," >> "$BENCHMARK_RESULTS"
    log_success "Marketplace benchmark completed"
}

# Benchmark write performance
benchmark_write_operations() {
    log_info "Benchmarking write performance..."

    cat > /tmp/write_benchmark.sql << 'EOF'
-- Write Operations Benchmark
-- Test typical write operations

\set random_tenant_id random(550e840000000000000000000001, 550e840000000000000000000999)
\set random_part_id random(1, 1000)

-- Test 1: Order creation (heavy write operation)
EXPLAIN (ANALYZE, BUFFERS) INSERT INTO orders (
    order_number,
    user_id,
    tenant_id,
    order_type,
    currency,
    subtotal,
    tax_amount,
    total_amount,
    status,
    created_at
) VALUES (
    'ORD' || EXTRACT(EPOCH FROM NOW())::TEXT || random(1000, 9999)::TEXT,
    '550e8400-e29b-41d4-a716-446655440020',
    :random_tenant_id,
    'standard',
    'AED',
    random(100, 500)::DECIMAL(10,2),
    random(5, 25)::DECIMAL(10,2),
    random(105, 525)::DECIMAL(10,2),
    'pending',
    NOW()
) RETURNING id;

-- Test 2: Inventory update (concurrent write contention)
EXPLAIN (ANALYZE, BUFFERS) UPDATE inventory_items
SET quantity_available = quantity_available - 1,
    quantity_reserved = quantity_reserved + 1,
    updated_at = NOW()
WHERE part_id = :random_part_id
AND tenant_id = :random_tenant_id
AND quantity_available > 0;

-- Test 3: Listing view count increment (frequent lightweight updates)
EXPLAIN (ANALYZE, BUFFERS) UPDATE marketplace_listings
SET view_count = view_count + 1,
    updated_at = NOW()
WHERE id = random(1, 1000)::UUID AND status = 'active';

-- Test 4: Audit trail insertion (logging writes)
EXPLAIN (ANALYZE, BUFFERS) INSERT INTO audit_log (
    table_name,
    entity_id,
    entity_type,
    operation,
    new_values,
    user_id,
    tenant_id,
    created_at
) VALUES (
    'marketplace_listings',
    random(1, 1000)::UUID,
    'marketplace_listings',
    'UPDATE',
    json_build_object('view_count', random(1, 1000)),
    '550e8400-e29b-41d4-a716-446655440020',
    :random_tenant_id,
    NOW()
);

-- Test 5: VIN decoding cache insertion
EXPLAIN (ANALYZE, BUFFERS) INSERT INTO vin_decoding_cache (
    vin,
    decoded_data,
    confidence_score,
    source,
    decoded_at,
    expires_at,
    access_count
) VALUES (
    SUBSTRING(MD5(random()::TEXT), 1, 17),
    json_build_object('make', 'Toyota', 'model', 'Camry', 'year', 2022),
    random(80, 99)::DECIMAL(3,2) / 100,
    'nhtsa',
    NOW(),
    NOW() + INTERVAL '30 days',
    1
) ON CONFLICT (vin) DO UPDATE SET access_count = vin_decoding_cache.access_count + 1;
EOF

    local write_results=$(PGPASSWORD="$DB_PASSWORD" pgbench -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -n -c "$CONCURRENCY" -j "$DURATION" -f /tmp/write_benchmark.sql 2>/dev/null | grep -E "(tps|latency)" || echo "{}")

    echo "\"write_performance\": $write_results," >> "$BENCHMARK_RESULTS"
    log_success "Write operations benchmark completed"
}

# Get database statistics after benchmark
get_post_stats() {
    log_info "Collecting post-benchmark statistics..."

    local query="
    SELECT json_build_object(
        'total_connections', COUNT(*),
        'database_size_bytes', pg_database_size('$DB_NAME'),
        'cache_hit_ratio', ROUND(SUM(blks_hit) * 100.0 / NULLIF(SUM(blks_hit + blks_read), 0), 2),
        'active_connections', COUNT(*) FILTER (WHERE state = 'active'),
        'total_writes', SUM(xact_commit + xact_rollback),
        'total_reads', SUM(blks_hit + blks_read),
        'cache_hit_ratio_db', ROUND(SUM(blks_hit) * 100.0 / NULLIF(SUM(blks_hit + blks_read), 0), 2)
    ) as post_stats
    FROM pg_stat_activity a, pg_stat_database d
    WHERE a.datname = '$DB_NAME' AND d.datname = '$DB_NAME';
    "

    local post_stats=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "$query")
    echo "\"post_benchmark\": $post_stats," >> "$BENCHMARK_RESULTS"
}

# Generate performance recommendations
generate_benchmark_recommendations() {
    log_info "Generating benchmark recommendations..."

    # This would analyze the benchmark results and provide recommendations
    cat >> "$BENCHMARK_RESULTS" << EOF
    "recommendations": {
        "search_optimization": [
            "Consider creating composite indexes on (status, part_number, brand_id)",
            "Implement full-text search with proper GIN indexes",
            "Use materialized views for complex compatibility queries"
        ],
        "marketplace_optimization": [
            "Optimize inventory queries with tenant-specific indexes",
            "Implement connection pooling for high concurrency",
            "Consider read replicas for analytics queries"
        ],
        "write_optimization": [
            "Implement batch updates for inventory operations",
            "Use queue system for audit trail writes",
            "Optimize vacuum settings for high-write workloads"
        ],
        "general_recommendations": [
            "Monitor query performance with pg_stat_statements",
            "Implement proper connection pooling",
            "Consider partitioning for large tables like audit_log"
        ]
    }
EOF
}

# Close benchmark results
close_results() {
    echo "" >> "$BENCHMARK_RESULTS"
    echo "  }" >> "$BENCHMARK_RESULTS"
    echo "}" >> "$BENCHMARK_RESULTS"
}

# Cleanup temporary files
cleanup() {
    rm -f /tmp/search_benchmark.sql /tmp/marketplace_benchmark.sql /tmp/write_benchmark.sql
}

# Main benchmark function
main() {
    log_info "Starting database performance benchmark..."

    check_prerequisites
    init_results
    get_baseline_stats

    # Warmup phase
    log_info "Warming up database for $WARMUP_TIME seconds..."
    PGPASSWORD="$DB_PASSWORD" pgbench -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -n -c 2 -j "$WARMUP_TIME" -f /dev/null >/dev/null 2>&1

    # Run benchmarks
    benchmark_parts_search
    benchmark_marketplace
    benchmark_write_operations
    get_post_stats
    generate_benchmark_recommendations
    close_results

    cleanup

    log_success "Benchmark completed!"
    log_info "Results saved to: $BENCHMARK_RESULTS"
}

# Handle script arguments
case "${1:-}" in
    --search-only)
        log_info "Running search benchmark only"
        check_prerequisites
        init_results
        benchmark_parts_search
        close_results
        ;;
    --write-only)
        log_info "Running write benchmark only"
        check_prerequisites
        init_results
        benchmark_write_operations
        close_results
        ;;
    --help|-h)
        echo "GarHub Database Performance Benchmark Script"
        echo ""
        echo "Usage: $0 [OPTIONS]"
        echo ""
        echo "Options:"
        echo "  --search-only       Run search benchmark only"
        echo "  --write-only        Run write benchmark only"
        echo "  --help, -h          Show this help message"
        echo ""
        echo "Environment Variables:"
        echo "  DB_HOST            Database host (default: localhost)"
        echo "  DB_PORT            Database port (default: 5432)"
        echo "  DB_NAME            Database name (default: garhub_db)"
        echo "  DB_USER            Database user (default: garhub_app)"
        echo "  DB_PASSWORD        Database user password"
        echo "  BENCHMARK_RESULTS  Results output file"
        echo "  CONCURRENCY       Number of concurrent connections (default: 10)"
        echo "  DURATION          Test duration in seconds (default: 60)"
        echo "  WARMUP_TIME       Warmup time in seconds (default: 30)"
        ;;
    *)
        main
        ;;
esac