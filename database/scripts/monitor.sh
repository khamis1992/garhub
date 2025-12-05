#!/bin/bash

# GarHub Database Monitoring Script
# Created: 2024-12-04
# Description: Production database health monitoring and performance metrics

set -euo pipefail

# Configuration
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-garhub_db}"
DB_USER="${DB_USER:-garhub_app}"
METRICS_FILE="${METRICS_FILE:-./metrics/metrics_$(date +%Y%m%d_%H%M%S).json}"
ALERT_THRESHOLD_QUERIES="${ALERT_THRESHOLD_QUERIES:-1000}"  # ms
ALERT_THRESHOLD_CONNECTIONS="${ALERT_THRESHOLD_CONNECTIONS:-80}"  # %
ALERT_THRESHOLD_DISK_USAGE="${ALERT_THRESHOLD_DISK_USAGE:-85}"  # %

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

# Initialize metrics file
init_metrics() {
    mkdir -p "$(dirname "$METRICS_FILE")"

    cat > "$METRICS_FILE" << EOF
{
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "database": "$DB_NAME",
  "host": "$DB_HOST:$DB_PORT",
  "metrics": {
EOF
}

# Get basic database metrics
get_database_metrics() {
    log_info "Collecting database metrics..."

    local query="
    SELECT
        json_build_object(
            'total_connections', COUNT(*),
            'active_connections', COUNT(*) FILTER (WHERE state = 'active'),
            'idle_connections', COUNT(*) FILTER (WHERE state = 'idle'),
            'waiting_connections', COUNT(*) FILTER (WHERE wait_event IS NOT NULL)
        ) as connection_stats,
        json_build_object(
            'database_size', pg_size_pretty(pg_database_size('$DB_NAME')),
            'database_size_bytes', pg_database_size('$DB_NAME'),
            'total_connections_limit', (SELECT setting::int FROM pg_settings WHERE name = 'max_connections')
        ) as size_stats
    FROM pg_stat_activity WHERE datname = '$DB_NAME';
    "

    PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "$query" >> "$METRICS_FILE"
    echo "," >> "$METRICS_FILE"
}

# Get performance metrics
get_performance_metrics() {
    log_info "Collecting performance metrics..."

    local query="
    SELECT json_build_object(
        'queries_per_second', ROUND((SELECT SUM(xact_commit + xact_rollback) FROM pg_stat_database WHERE datname = '$DB_NAME')::numeric / EXTRACT(EPOCH FROM (now() - stats_reset)), 2),
        'transactions_per_second', ROUND((SELECT SUM(xact_commit) FROM pg_stat_database WHERE datname = '$DB_NAME')::numeric / EXTRACT(EPOCH FROM (now() - stats_reset)), 2),
        'cache_hit_ratio', ROUND((SELECT SUM(blks_hit) * 100.0 / NULLIF(SUM(blks_hit + blks_read), 0) FROM pg_stat_database WHERE datname = '$DB_NAME'), 2),
        'rollback_ratio', ROUND((SELECT SUM(xact_rollback) * 100.0 / NULLIF(SUM(xact_commit + xact_rollback), 0) FROM pg_stat_database WHERE datname = '$DB_NAME'), 2),
        'slow_queries', COUNT(*) FILTER (WHERE mean_time > $ALERT_THRESHOLD_QUERIES),
        'avg_query_time', ROUND(AVG(mean_time), 2)
    ) as performance_stats
    FROM pg_stat_statements;
    "

    PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "$query" >> "$METRICS_FILE"
    echo "," >> "$METRICS_FILE"
}

# Get table statistics
get_table_metrics() {
    log_info "Collecting table metrics..."

    local query="
    SELECT json_agg(
        json_build_object(
            'schema', schemaname,
            'table', tablename,
            'size', pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)),
            'size_bytes', pg_total_relation_size(schemaname||'.'||tablename),
            'row_count', n_live_tup,
            'dead_rows', n_dead_tup,
            'inserts', n_tup_ins,
            'updates', n_tup_upd,
            'deletes', n_tup_del,
            'sequential_scans', seq_scan,
            'index_scans', idx_scan,
            'last_vacuum', last_vacuum,
            'last_autovacuum', last_autovacuum,
            'last_analyze', last_analyze,
            'last_autoanalyze', last_autoanalyze
        )
    ) as table_stats
    FROM pg_stat_user_tables
    WHERE schemaname = 'public';
    "

    PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "$query" >> "$METRICS_FILE"
    echo "," >> "$METRICS_FILE"
}

# Get index usage statistics
get_index_metrics() {
    log_info "Collecting index metrics..."

    local query="
    SELECT json_agg(
        json_build_object(
            'schema', schemaname,
            'table', tablename,
            'index', indexname,
            'scans', idx_scan,
            'tuples_read', idx_tup_read,
            'tuples_fetched', idx_tup_fetch,
            'size', pg_size_pretty(pg_relation_size(indexrelid)),
            'size_bytes', pg_relation_size(indexrelid),
            'unused', CASE WHEN idx_scan = 0 THEN true ELSE false END
        )
    ) as index_stats
    FROM pg_stat_user_indexes
    WHERE schemaname = 'public';
    "

    PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "$query" >> "$METRICS_FILE"
    echo "," >> "$METRICS_FILE"
}

# Get lock information
get_lock_metrics() {
    log_info "Collecting lock metrics..."

    local query="
    SELECT json_build_object(
        'total_locks', COUNT(*),
        'exclusive_locks', COUNT(*) FILTER (WHERE mode LIKE '%exclusive%'),
        'waiting_locks', COUNT(*) FILTER (WHERE granted = false),
        'lock_details', json_agg(
            json_build_object(
                'database', d.datname,
                'relation', c.relname,
                'mode', l.mode,
                'granted', l.granted,
                'waiting', CASE WHEN l.granted = false THEN true ELSE false END,
                'duration', EXTRACT(EPOCH FROM (now() - a.query_start))
            )
        )
    ) as lock_stats
    FROM pg_locks l
    JOIN pg_class c ON l.relation = c.oid
    JOIN pg_database d ON l.database = d.oid
    JOIN pg_stat_activity a ON l.pid = a.pid
    WHERE NOT l.pid = pg_backend_pid();
    "

    PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "$query" >> "$METRICS_FILE"
    echo "," >> "$METRICS_FILE"
}

# Check replication status
get_replication_metrics() {
    log_info "Collecting replication metrics..."

    local query="
    SELECT json_agg(
        json_build_object(
            'state', state,
            'sync_priority', sync_priority,
            'sync_state', sync_state,
            'sender_pid', sender_pid,
            'receiver_pid', receiver_pid,
            'lag_bytes', pg_wal_lsn_diff(pg_current_wal_lsn(), receiver_location),
            'lag_seconds', EXTRACT(EPOCH FROM (now() - receiver_reply_time))
        )
    ) as replication_stats
    FROM pg_stat_replication;
    "

    PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "$query" >> "$METRICS_FILE"
    echo "," >> "$METRICS_FILE"
}

# Check database configuration
get_config_metrics() {
    log_info "Collecting configuration metrics..."

    local query="
    SELECT json_object_agg(name, setting) as config_stats
    FROM pg_settings
    WHERE name IN (
        'max_connections',
        'shared_buffers',
        'work_mem',
        'maintenance_work_mem',
        'effective_cache_size',
        'checkpoint_completion_target',
        'wal_buffers',
        'default_statistics_target',
        'random_page_cost',
        'effective_io_concurrency',
        'autovacuum_max_workers',
        'autovacuum_naptime'
    );
    "

    PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "$query" >> "$METRICS_FILE"
    echo "," >> "$METRICS_FILE"
}

# Health checks
run_health_checks() {
    log_info "Running health checks..."

    # Check database connectivity
    if PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c '\q' 2>/dev/null; then
        log_success "Database connectivity: OK"
    else
        log_error "Database connectivity: FAILED"
    fi

    # Check connection usage
    local total_connections=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT COUNT(*) FROM pg_stat_activity WHERE datname = '$DB_NAME'")
    local max_connections=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT setting::int FROM pg_settings WHERE name = 'max_connections'")
    local connection_usage=$((total_connections * 100 / max_connections))

    if [ "$connection_usage" -gt "$ALERT_THRESHOLD_CONNECTIONS" ]; then
        log_warning "High connection usage: ${connection_usage}% ($total_connections/$max_connections)"
    else
        log_success "Connection usage: ${connection_usage}% ($total_connections/$max_connections)"
    fi

    # Check slow queries
    local slow_queries=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT COUNT(*) FROM pg_stat_statements WHERE mean_time > $ALERT_THRESHOLD_QUERIES" 2>/dev/null || echo "0")

    if [ "$slow_queries" -gt 0 ]; then
        log_warning "Slow queries detected: $slow_queries queries taking more than ${ALERT_THRESHOLD_QUERIES}ms"
    else
        log_success "No slow queries detected"
    fi

    # Check cache hit ratio
    local cache_hit_ratio=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT ROUND(SUM(blks_hit) * 100.0 / NULLIF(SUM(blks_hit + blks_read), 0), 2) FROM pg_stat_database WHERE datname = '$DB_NAME'")

    if (( $(echo "$cache_hit_ratio < 90" | bc -l) )); then
        log_warning "Low cache hit ratio: ${cache_hit_ratio}%"
    else
        log_success "Cache hit ratio: ${cache_hit_ratio}%"
    fi
}

# Generate performance recommendations
generate_recommendations() {
    log_info "Generating performance recommendations..."

    local query="
    WITH table_stats AS (
        SELECT
            schemaname,
            tablename,
            n_live_tup,
            n_dead_tup,
            n_tup_ins + n_tup_upd + n_tup_del as total_changes,
            last_autovacuum,
            last_autoanalyze
        FROM pg_stat_user_tables
        WHERE schemaname = 'public'
    ),
    unused_indexes AS (
        SELECT
            schemaname,
            tablename,
            indexname
        FROM pg_stat_user_indexes
        WHERE schemaname = 'public' AND idx_scan = 0
    )
    SELECT json_build_object(
        'vacuum_recommendations', (
            SELECT json_agg(
                json_build_object(
                    'table', tablename,
                    'dead_tuples_ratio', ROUND(n_dead_tup * 100.0 / NULLIF(n_live_tup + n_dead_tup, 0), 2),
                    'last_autovacuum', last_autovacuum,
                    'recommendation', 'Consider running VACUUM ANALYZE'
                )
            )
            FROM table_stats
            WHERE n_dead_tup > (n_live_tup * 0.1) OR last_autovacuum IS NULL
        ),
        'analyze_recommendations', (
            SELECT json_agg(
                json_build_object(
                    'table', tablename,
                    'total_changes', total_changes,
                    'last_autoanalyze', last_autoanalyze,
                    'recommendation', 'Consider running ANALYZE'
                )
            )
            FROM table_stats
            WHERE total_changes > 1000 AND (last_autoanalyze IS NULL OR last_autoanalyze < now() - interval '1 day')
        ),
        'unused_indexes', (
            SELECT json_agg(
                json_build_object(
                    'schema', schemaname,
                    'table', tablename,
                    'index', indexname,
                    'recommendation', 'Consider dropping unused index'
                )
            )
            FROM unused_indexes
        )
    ) as recommendations;
    "

    PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "$query" >> "$METRICS_FILE"
}

# Close metrics file
close_metrics() {
    echo "" >> "$METRICS_FILE"
    echo "  }" >> "$METRICS_FILE"
    echo "}" >> "$METRICS_FILE"
}

# Main monitoring function
main() {
    log_info "Starting database monitoring..."

    init_metrics
    get_database_metrics
    get_performance_metrics
    get_table_metrics
    get_index_metrics
    get_lock_metrics
    get_replication_metrics
    get_config_metrics
    generate_recommendations
    close_metrics

    run_health_checks

    log_success "Monitoring completed!"
    log_info "Metrics saved to: $METRICS_FILE"
}

# Handle script arguments
case "${1:-}" in
    --health-check)
        log_info "Running health checks only"
        run_health_checks
        ;;
    --quick)
        log_info "Quick metrics collection"
        init_metrics
        get_database_metrics
        get_performance_metrics
        close_metrics
        run_health_checks
        ;;
    --help|-h)
        echo "GarHub Database Monitoring Script"
        echo ""
        echo "Usage: $0 [OPTIONS]"
        echo ""
        echo "Options:"
        echo "  --health-check      Run health checks only"
        echo "  --quick             Quick metrics collection"
        echo "  --help, -h          Show this help message"
        echo ""
        echo "Environment Variables:"
        echo "  DB_HOST            Database host (default: localhost)"
        echo "  DB_PORT            Database port (default: 5432)"
        echo "  DB_NAME            Database name (default: garhub_db)"
        echo "  DB_USER            Database user (default: garhub_app)"
        echo "  DB_PASSWORD        Database user password"
        echo "  METRICS_FILE       Metrics output file"
        echo "  ALERT_THRESHOLD_QUERIES    Slow query threshold in ms (default: 1000)"
        echo "  ALERT_THRESHOLD_CONNECTIONS Connection usage threshold in % (default: 80)"
        echo "  ALERT_THRESHOLD_DISK_USAGE   Disk usage threshold in % (default: 85)"
        ;;
    *)
        main
        ;;
esac