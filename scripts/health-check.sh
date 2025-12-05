#!/bin/bash

# GarHub Health Check Script
# Comprehensive health monitoring for production deployments

set -euo pipefail

# Configuration
ENVIRONMENT=${1:-staging}
BASE_URL=${2:-https://api.${ENVIRONMENT}.garhub.ae}
TIMEOUT=${3:-30}
MAX_RETRIES=${4:-5}
RETRY_DELAY=${5:-10}

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Global variables
FAILED_CHECKS=0
TOTAL_CHECKS=0

# Logging functions
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR:${NC} $1" >&2
    ((FAILED_CHECKS++))
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING:${NC} $1"
}

success() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] SUCCESS:${NC} $1"
}

# Check HTTP endpoint
check_http_endpoint() {
    local url=$1
    local expected_status=${2:-200}
    local timeout=${3:-10}
    local description=${4:-"HTTP endpoint check"}

    ((TOTAL_CHECKS++))
    log "Checking $description: $url"

    local response=$(curl -fsSL -w "%{http_code}" -m "$timeout" -o /dev/null "$url" 2>/dev/null || echo "000")

    if [[ "$response" -eq "$expected_status" ]]; then
        success "$description: OK ($response)"
        return 0
    else
        error "$description: Failed (expected $expected_status, got $response)"
        return 1
    fi
}

# Check API endpoint with JSON response
check_api_endpoint() {
    local endpoint=$1
    local description=${2:-"API endpoint"}
    local timeout=${3:-10}

    local full_url="$BASE_URL$endpoint"
    ((TOTAL_CHECKS++))
    log "Checking $description: $endpoint"

    local response=$(curl -fsSL -w "%{http_code}" -m "$timeout" -o /dev/null "$full_url" 2>/dev/null || echo "000")

    if [[ "$response" -eq 200 ]]; then
        # Check if response is valid JSON
        local json_check=$(curl -fsSL -m "$timeout" "$full_url" 2>/dev/null | jq . 2>/dev/null && echo "valid" || echo "invalid")
        if [[ "$json_check" == "valid" ]]; then
            success "$description: OK (valid JSON)"
            return 0
        else
            error "$description: Invalid JSON response"
            return 1
        fi
    else
        error "$description: Failed (HTTP $response)"
        return 1
    fi
}

# Check database connectivity
check_database() {
    local db_host=${1:-"localhost"}
    local db_port=${2:-5432}
    local timeout=${3:-10}

    ((TOTAL_CHECKS++))
    log "Checking database connectivity: $db_host:$db_port"

    if nc -z -w "$timeout" "$db_host" "$db_port" 2>/dev/null; then
        success "Database connectivity: OK"
        return 0
    else
        error "Database connectivity: Failed"
        return 1
    fi
}

# Check Redis connectivity
check_redis() {
    local redis_host=${1:-"localhost"}
    local redis_port=${2:-6379}
    local password=${3:-""}

    ((TOTAL_CHECKS++))
    log "Checking Redis connectivity: $redis_host:$redis_port"

    local redis_cmd="redis-cli -h $redis_host -p $redis_port"
    if [[ -n "$password" ]]; then
        redis_cmd="$redis_cmd -a $password"
    fi

    if $redis_cmd ping 2>/dev/null | grep -q "PONG"; then
        success "Redis connectivity: OK"
        return 0
    else
        error "Redis connectivity: Failed"
        return 1
    fi
}

# Check Kubernetes pod health
check_kubernetes_pods() {
    local namespace=$1
    local app_label=${2:-"app.kubernetes.io/name=garhub"}

    ((TOTAL_CHECKS++))
    log "Checking Kubernetes pods in namespace: $namespace"

    if ! kubectl get pods -n "$namespace" -l "$app_label" --no-headers 2>/dev/null | grep -q "."; then
        warn "No pods found for app label: $app_label"
        return 1
    fi

    local unhealthy_pods=$(kubectl get pods -n "$namespace" -l "$app_label" --no-headers 2>/dev/null | awk '{print $3}' | grep -v "Running\|Completed" || true)

    if [[ -z "$unhealthy_pods" ]]; then
        success "Kubernetes pods: All healthy"
        return 0
    else
        error "Kubernetes pods: Unhealthy pods found: $unhealthy_pods"
        return 1
    fi
}

# Check service endpoints
check_service_endpoints() {
    log "Checking microservice endpoints..."

    # Core services
    check_api_endpoint "/health" "Auth service health" 10
    check_api_endpoint "/api/v1/health" "API gateway health" 10
    check_api_endpoint "/api/v1/health/services" "Service health overview" 15
    check_api_endpoint "/api/v1/health/database" "Database health" 15
    check_api_endpoint "/api/v1/health/redis" "Redis health" 10
    check_api_endpoint "/api/v1/health/elasticsearch" "Elasticsearch health" 15

    # Business endpoints
    check_api_endpoint "/api/v1/auth/me" "Authentication endpoint" 10
    check_api_endpoint "/api/v1/vehicles/makes" "Vehicle makes endpoint" 15
    check_api_endpoint "/api/v1/parts/categories" "Parts categories endpoint" 15
    check_api_endpoint "/api/v1/search?q=test" "Search functionality" 20
}

# Check SSL certificates
check_ssl_certificate() {
    local domain=$1
    local days_threshold=${2:-30}

    ((TOTAL_CHECKS++))
    log "Checking SSL certificate for: $domain"

    local expiry_date=$(echo | openssl s_client -servername "$domain" -connect "$domain:443" 2>/dev/null | openssl x509 -noout -enddate | cut -d= -f2 2>/dev/null || echo "")

    if [[ -n "$expiry_date" ]]; then
        local expiry_timestamp=$(date -d "$expiry_date" +%s 2>/dev/null || echo "0")
        local current_timestamp=$(date +%s)
        local days_until_expiry=$(( (expiry_timestamp - current_timestamp) / 86400 ))

        if [[ "$days_until_expiry" -gt "$days_threshold" ]]; then
            success "SSL certificate: OK ($days_until_expiry days remaining)"
            return 0
        else
            warn "SSL certificate: Expires soon ($days_until_expiry days)"
            return 1
        fi
    else
        error "SSL certificate: Could not retrieve certificate information"
        return 1
    fi
}

# Check system resources
check_system_resources() {
    log "Checking system resources..."

    # CPU usage
    local cpu_usage=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | cut -d'%' -f1 2>/dev/null || echo "0")
    if (( $(echo "$cpu_usage < 80" | bc -l) )); then
        success "CPU usage: OK (${cpu_usage}%)"
    else
        warn "CPU usage: High (${cpu_usage}%)"
    fi
    ((TOTAL_CHECKS++))

    # Memory usage
    local memory_usage=$(free | grep Mem | awk '{printf "%.1f", $3/$2 * 100.0}' 2>/dev/null || echo "0")
    if (( $(echo "$memory_usage < 85" | bc -l) )); then
        success "Memory usage: OK (${memory_usage}%)"
    else
        warn "Memory usage: High (${memory_usage}%)"
    fi
    ((TOTAL_CHECKS++))

    # Disk usage
    local disk_usage=$(df / | awk 'NR==2 {print $5}' | cut -d'%' -f1 2>/dev/null || echo "0")
    if [[ "$disk_usage" -lt 85 ]]; then
        success "Disk usage: OK (${disk_usage}%)"
    else
        warn "Disk usage: High (${disk_usage}%)"
    fi
    ((TOTAL_CHECKS++))
}

# Check performance metrics
check_performance_metrics() {
    log "Checking performance metrics..."

    # API response time
    local api_response_time=$(curl -o /dev/null -s -w '%{time_total}' "$BASE_URL/api/v1/health" 2>/dev/null || echo "10")
    if (( $(echo "$api_response_time < 1.0" | bc -l) )); then
        success "API response time: OK (${api_response_time}s)"
    else
        warn "API response time: Slow (${api_response_time}s)"
    fi
    ((TOTAL_CHECKS++))

    # Page load time (simulated)
    local page_load_time=$(curl -o /dev/null -s -w '%{time_total}' "$BASE_URL" 2>/dev/null || echo "10")
    if (( $(echo "$page_load_time < 3.0" | bc -l) )); then
        success "Page load time: OK (${page_load_time}s)"
    else
        warn "Page load time: Slow (${page_load_time}s)"
    fi
    ((TOTAL_CHECKS++))
}

# Check business metrics
check_business_metrics() {
    log "Checking business functionality..."

    # User registration (test endpoint)
    check_api_endpoint "/api/v1/health/users" "User service" 10

    # Search functionality
    check_api_endpoint "/api/v1/search/parts?limit=1" "Parts search" 15

    # Vehicle compatibility
    check_api_endpoint "/api/v1/vehicles/compatibility?vin=test" "Vehicle compatibility" 15

    # Order processing (if available)
    check_api_endpoint "/api/v1/health/orders" "Order service" 10

    # Payment gateway health
    check_api_endpoint "/api/v1/health/payments" "Payment service" 10
}

# Run comprehensive health check
run_comprehensive_check() {
    log "Starting comprehensive health check for environment: $ENVIRONMENT"
    log "Base URL: $BASE_URL"

    echo "=========================================="

    # Basic connectivity
    check_http_endpoint "$BASE_URL" 200 10 "Main application"
    check_ssl_certificate "$(echo "$BASE_URL" | sed 's|https://||' | cut -d'/' -f1)"

    # Kubernetes health (if kubectl available)
    if command -v kubectl &> /dev/null; then
        check_kubernetes_pods "$ENVIRONMENT" "app.kubernetes.io/name=garhub"
    fi

    # Service endpoints
    check_service_endpoints

    # System resources
    check_system_resources

    # Performance metrics
    check_performance_metrics

    # Business functionality
    check_business_metrics

    echo "=========================================="
    log "Health check completed"
}

# Main execution
main() {
    local exit_code=0

    # Validate inputs
    if [[ ! "$ENVIRONMENT" =~ ^(development|staging|production)$ ]]; then
        error "Invalid environment: $ENVIRONMENT"
        exit 1
    fi

    # Update base URL for different environments
    if [[ "$ENVIRONMENT" == "production" ]]; then
        BASE_URL="https://api.garhub.ae"
    elif [[ "$ENVIRONMENT" == "development" ]]; then
        BASE_URL="http://localhost:8080"
    fi

    # Run health checks with retry logic
    local attempt=1
    while [[ $attempt -le $MAX_RETRIES ]]; do
        log "Health check attempt $attempt of $MAX_RETRIES"

        # Reset counters for this attempt
        FAILED_CHECKS=0
        TOTAL_CHECKS=0

        run_comprehensive_check

        # Calculate success rate
        local success_checks=$((TOTAL_CHECKS - FAILED_CHECKS))
        local success_rate=0
        if [[ $TOTAL_CHECKS -gt 0 ]]; then
            success_rate=$((success_checks * 100 / TOTAL_CHECKS))
        fi

        echo
        log "Health Check Summary:"
        log "Total checks: $TOTAL_CHECKS"
        log "Passed checks: $success_checks"
        log "Failed checks: $FAILED_CHECKS"
        log "Success rate: ${success_rate}%"

        if [[ $success_rate -ge 90 ]]; then
            success "Health check passed (success rate: ${success_rate}%)"
            exit_code=0
            break
        else
            error "Health check failed (success rate: ${success_rate}%)"
            exit_code=1

            if [[ $attempt -lt $MAX_RETRIES ]]; then
                log "Retrying in $RETRY_DELAY seconds..."
                sleep "$RETRY_DELAY"
                ((attempt++))
            fi
        fi
    done

    # Generate health report
    local timestamp=$(date +'%Y%m%d-%H%M%S')
    local health_report="health-report-${ENVIRONMENT}-${timestamp}.json"

    cat > "$health_report" << EOF
{
  "timestamp": "$(date -Iseconds)",
  "environment": "$ENVIRONMENT",
  "base_url": "$BASE_URL",
  "total_checks": $TOTAL_CHECKS,
  "failed_checks": $FAILED_CHECKS,
  "success_rate": $((success_checks * 100 / TOTAL_CHECKS)),
  "status": "$([ $exit_code -eq 0 ] && echo "healthy" || echo "unhealthy")"
}
EOF

    log "Health report generated: $health_report"

    # Send notification if configured
    if [[ -n "${SLACK_WEBHOOK_URL:-}" ]]; then
        local status="✅ Healthy"
        local color="good"
        if [[ $exit_code -ne 0 ]]; then
            status="❌ Unhealthy"
            color="danger"
        fi

        curl -X POST -H 'Content-type: application/json' \
            --data "{
                \"attachments\": [{
                    \"color\": \"$color\",
                    \"text\": \"$status - GarHub Health Check for $ENVIRONMENT\",
                    \"fields\": [
                        {\"title\": \"Environment\", \"value\": \"$ENVIRONMENT\", \"short\": true},
                        {\"title\": \"Success Rate\", \"value\": \"${success_rate}%\", \"short\": true},
                        {\"title\": \"Total Checks\", \"value\": \"$TOTAL_CHECKS\", \"short\": true},
                        {\"title\": \"Failed Checks\", \"value\": \"$FAILED_CHECKS\", \"short\": true}
                    ],
                    \"ts\": $(date +%s)
                }]
            }" \
            "$SLACK_WEBHOOK_URL" 2>/dev/null || true
    fi

    exit $exit_code
}

# Handle script arguments
case "${1:-}" in
    --help|-h)
        echo "Usage: $0 [environment] [base_url] [timeout] [max_retries] [retry_delay]"
        echo "Environments: development, staging, production"
        echo "Example: $0 staging https://api.staging.garhub.ae 30 3 10"
        exit 0
        ;;
    *)
        main "$@"
        ;;
esac