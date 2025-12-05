#!/bin/bash

# GarHub Production Database Deployment Script
# Created: 2024-12-04
# Description: Automated database deployment with migrations, seeding, and validation

set -euo pipefail

# Configuration
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-garhub_db}"
DB_USER="${DB_USER:-garhub_app}"
DB_ADMIN="${DB_ADMIN:-postgres}"
MIGRATIONS_DIR="${MIGRATIONS_DIR:-./migrations}"
SEEDS_DIR="${SEEDS_DIR:-./seeds}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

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

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."

    # Check if PostgreSQL client is installed
    if ! command -v psql &> /dev/null; then
        log_error "PostgreSQL client (psql) is not installed"
        exit 1
    fi

    # Check if database connection is available
    if ! PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_ADMIN" -d postgres -c '\q' &> /dev/null; then
        log_error "Cannot connect to PostgreSQL server"
        exit 1
    fi

    log_success "Prerequisites check passed"
}

# Create database if it doesn't exist
create_database() {
    log_info "Creating database if not exists: $DB_NAME"

    if PGPASSWORD="$DB_ADMIN_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_ADMIN" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" | grep -q 1; then
        log_info "Database $DB_NAME already exists"
    else
        PGPASSWORD="$DB_ADMIN_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_ADMIN" -d postgres -c "CREATE DATABASE $DB_NAME;"
        log_success "Database $DB_NAME created"
    fi
}

# Create database user
create_user() {
    log_info "Creating database user: $DB_USER"

    # Create user with password
    PGPASSWORD="$DB_ADMIN_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_ADMIN" -d "$DB_NAME" -c "
        DO \$\$
        BEGIN
            IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '$DB_USER') THEN
                CREATE ROLE $DB_USER WITH LOGIN PASSWORD '$DB_PASSWORD';
            END IF;
        END
        \$\$;
    "

    # Grant necessary permissions
    PGPASSWORD="$DB_ADMIN_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_ADMIN" -d "$DB_NAME" -c "
        GRANT CONNECT ON DATABASE $DB_NAME TO $DB_USER;
        GRANT USAGE ON SCHEMA public TO $DB_USER;
        GRANT CREATE ON SCHEMA public TO $DB_USER;
    "

    log_success "Database user $DB_USER created and configured"
}

# Create backup before migration
create_backup() {
    log_info "Creating pre-migration backup..."

    mkdir -p "$BACKUP_DIR"
    BACKUP_FILE="$BACKUP_DIR/garhub_backup_$TIMESTAMP.sql"

    PGPASSWORD="$DB_ADMIN_PASSWORD" pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_ADMIN" \
        --no-owner --no-privileges --clean --if-exists --verbose \
        "$DB_NAME" > "$BACKUP_FILE"

    log_success "Backup created: $BACKUP_FILE"

    # Compress backup
    gzip "$BACKUP_FILE"
    log_success "Backup compressed: $BACKUP_FILE.gz"
}

# Run migrations
run_migrations() {
    log_info "Running database migrations..."

    # Check if migration tracking table exists
    if ! PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT 1 FROM information_schema.tables WHERE table_name='schema_migrations'" | grep -q 1; then
        log_info "Migration tracking table not found, running initial setup..."
        PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f "$MIGRATIONS_DIR/001_initial_setup.sql"
    fi

    # Get list of migration files
    migration_files=$(ls "$MIGRATIONS_DIR"/*.sql | sort -V)

    for migration_file in $migration_files; do
        migration_name=$(basename "$migration_file")
        migration_version=$(echo "$migration_name" | cut -d'_' -f1)

        # Check if migration has already been applied
        if PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT 1 FROM schema_migrations WHERE version='$migration_version'" | grep -q 1; then
            log_info "Migration $migration_name already applied, skipping"
            continue
        fi

        log_info "Applying migration: $migration_name"

        # Record start time
        start_time=$(date +%s%N)

        # Apply migration
        if PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f "$migration_file"; then
            # Calculate execution time
            end_time=$(date +%s%N)
            execution_time_ms=$(((end_time - start_time) / 1000000))

            log_success "Migration $migration_name applied successfully (${execution_time_ms}ms)"
        else
            log_error "Migration $migration_name failed"
            exit 1
        fi
    done

    log_success "All migrations applied successfully"
}

# Seed database
seed_database() {
    log_info "Seeding database..."

    # Get list of seed files
    seed_files=$(ls "$SEEDS_DIR"/*.sql | sort -V)

    for seed_file in $seed_files; do
        seed_name=$(basename "$seed_file")

        log_info "Running seed file: $seed_name"

        if PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f "$seed_file"; then
            log_success "Seed file $seed_name executed successfully"
        else
            log_error "Seed file $seed_name failed"
            exit 1
        fi
    done

    log_success "Database seeding completed"
}

# Validate deployment
validate_deployment() {
    log_info "Validating database deployment..."

    # Check table counts
    table_count=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public'")
    log_info "Tables created: $table_count"

    # Check migration status
    migration_count=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT COUNT(*) FROM schema_migrations")
    log_info "Migrations applied: $migration_count"

    # Check sample data
    if PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT COUNT(*) FROM users" | grep -q 0; then
        log_warning "No users found - you may need to run seed scripts"
    else
        user_count=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT COUNT(*) FROM users")
        log_info "Test users created: $user_count"
    fi

    log_success "Database validation completed"
}

# Generate deployment report
generate_report() {
    log_info "Generating deployment report..."

    REPORT_FILE="$BACKUP_DIR/deployment_report_$TIMESTAMP.txt"

    cat > "$REPORT_FILE" << EOF
GarHub Database Deployment Report
=================================
Date: $(date)
Database: $DB_NAME
Host: $DB_HOST:$DB_PORT

Migration Status:
$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "SELECT version, name, applied_at FROM schema_migrations ORDER BY applied_at;")

Schema Overview:
$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "\dt")

Database Statistics:
$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "
SELECT
    schemaname,
    tablename,
    n_tup_ins as inserts,
    n_tup_upd as updates,
    n_tup_del as deletes,
    n_live_tup as live_tuples,
    n_dead_tup as dead_tuples
FROM pg_stat_user_tables;
")

EOF

    log_success "Deployment report generated: $REPORT_FILE"
}

# Main deployment function
main() {
    log_info "Starting GarHub database deployment..."

    check_prerequisites
    create_database
    create_user
    create_backup
    run_migrations
    seed_database
    validate_deployment
    generate_report

    log_success "Database deployment completed successfully!"
    log_info "Database connection details:"
    log_info "  Host: $DB_HOST"
    log_info "  Port: $DB_PORT"
    log_info "  Database: $DB_NAME"
    log_info "  User: $DB_USER"
}

# Handle script arguments
case "${1:-}" in
    --dry-run)
        log_info "Dry run mode - checking prerequisites only"
        check_prerequisites
        ;;
    --migrations-only)
        log_info "Migrations only mode"
        check_prerequisites
        run_migrations
        ;;
    --seed-only)
        log_info "Seed only mode"
        check_prerequisites
        seed_database
        ;;
    --validate-only)
        log_info "Validation only mode"
        check_prerequisites
        validate_deployment
        ;;
    --help|-h)
        echo "GarHub Database Deployment Script"
        echo ""
        echo "Usage: $0 [OPTIONS]"
        echo ""
        echo "Options:"
        echo "  --dry-run          Check prerequisites only"
        echo "  --migrations-only  Run migrations only"
        echo "  --seed-only        Run seed scripts only"
        echo "  --validate-only    Run validation only"
        echo "  --help, -h         Show this help message"
        echo ""
        echo "Environment Variables:"
        echo "  DB_HOST            Database host (default: localhost)"
        echo "  DB_PORT            Database port (default: 5432)"
        echo "  DB_NAME            Database name (default: garhub_db)"
        echo "  DB_USER            Database user (default: garhub_app)"
        echo "  DB_PASSWORD        Database user password"
        echo "  DB_ADMIN           Database admin user (default: postgres)"
        echo "  DB_ADMIN_PASSWORD  Database admin password"
        echo "  MIGRATIONS_DIR     Migrations directory (default: ./migrations)"
        echo "  SEEDS_DIR          Seeds directory (default: ./seeds)"
        echo "  BACKUP_DIR         Backup directory (default: ./backups)"
        ;;
    *)
        main
        ;;
esac