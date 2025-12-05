#!/bin/bash

# GarHub Smoke Tests
# Critical path testing to ensure core functionality works after deployment

set -euo pipefail

# Configuration
ENVIRONMENT=${1:-staging}
BASE_URL=${2:-https://api.${ENVIRONMENT}.garhub.ae}
TEST_USER_EMAIL=${3:-"test-${ENVIRONMENT}@garhub.ae"}
TEST_USER_PASSWORD=${4:-"TestPassword123!"}
TIMEOUT=30

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Global variables
TEST_RESULTS=()
TEST_COUNT=0
PASSED_TESTS=0
FAILED_TESTS=0
AUTH_TOKEN=""
USER_ID=""

# Logging functions
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR:${NC} $1"
    TEST_RESULTS+=("❌ $1")
    ((FAILED_TESTS++))
}

success() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] SUCCESS:${NC} $1"
    TEST_RESULTS+=("✅ $1")
    ((PASSED_TESTS++))
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING:${NC} $1"
    TEST_RESULTS+=("⚠️ $1")
}

# Test helper functions
make_request() {
    local method=$1
    local url=$2
    local data=${3:-""}
    local headers=${4:-""}
    local expected_status=${5:-200}

    ((TEST_COUNT++))

    local curl_cmd="curl -s -w '%{http_code}' -o /tmp/response_body.json -m $TIMEOUT"
    curl_cmd="$curl_cmd -X $method"

    if [[ -n "$headers" ]]; then
        curl_cmd="$curl_cmd $headers"
    fi

    if [[ -n "$data" ]]; then
        curl_cmd="$curl_cmd -H 'Content-Type: application/json' -d '$data'"
    fi

    local response=$(eval "$curl_cmd '$BASE_URL$url'" 2>/dev/null || echo "000")

    if [[ "$response" -eq "$expected_status" ]]; then
        return 0
    else
        echo "HTTP $response (expected $expected_status)" > /tmp/error_details.txt
        if [[ -s "/tmp/response_body.json" ]]; then
            cat /tmp/response_body.json >> /tmp/error_details.txt
        fi
        return 1
    fi
}

# Test 1: System Health Check
test_system_health() {
    log "Testing system health..."

    if make_request "GET" "/health" "" "" "200"; then
        local health=$(cat /tmp/response_body.json | jq -r '.status // "unknown"' 2>/dev/null || echo "unknown")
        if [[ "$health" == "healthy" ]]; then
            success "System health check: OK"
        else
            error "System health check: Status is $health (expected healthy)"
        fi
    else
        error "System health check: $(cat /tmp/error_details.txt)"
    fi
}

# Test 2: Database Connectivity
test_database_connectivity() {
    log "Testing database connectivity..."

    if make_request "GET" "/api/v1/health/database" "" "" "200"; then
        local db_status=$(cat /tmp/response_body.json | jq -r '.status // "unknown"' 2>/dev/null || echo "unknown")
        if [[ "$db_status" == "connected" || "$db_status" == "healthy" ]]; then
            success "Database connectivity: OK"
        else
            error "Database connectivity: Status is $db_status"
        fi
    else
        error "Database connectivity: $(cat /tmp/error_details.txt)"
    fi
}

# Test 3: User Registration
test_user_registration() {
    log "Testing user registration..."

    local user_data=$(cat <<EOF
{
    "email": "$TEST_USER_EMAIL",
    "password": "$TEST_USER_PASSWORD",
    "firstName": "Test",
    "lastName": "User",
    "companyName": "GarHub Test Company",
    "businessType": "workshop",
    "phone": "+971551234567"
}
EOF
)

    if make_request "POST" "/api/v1/auth/register" "$user_data" "" "201"; then
        local response_data=$(cat /tmp/response_body.json)
        USER_ID=$(echo "$response_data" | jq -r '.user.id // empty' 2>/dev/null)
        if [[ -n "$USER_ID" ]]; then
            success "User registration: OK (ID: $USER_ID)"
        else
            error "User registration: No user ID returned"
        fi
    else
        # User might already exist, try to get existing user
        if make_request "POST" "/api/v1/auth/login" "{\"email\":\"$TEST_USER_EMAIL\",\"password\":\"$TEST_USER_PASSWORD\"}" "" "200"; then
            success "User registration: User already exists"
            USER_ID=$(cat /tmp/response_body.json | jq -r '.user.id // empty' 2>/dev/null)
        else
            error "User registration: $(cat /tmp/error_details.txt)"
        fi
    fi
}

# Test 4: User Authentication
test_user_authentication() {
    log "Testing user authentication..."

    local login_data=$(cat <<EOF
{
    "email": "$TEST_USER_EMAIL",
    "password": "$TEST_USER_PASSWORD"
}
EOF
)

    if make_request "POST" "/api/v1/auth/login" "$login_data" "" "200"; then
        AUTH_TOKEN=$(cat /tmp/response_body.json | jq -r '.accessToken // empty' 2>/dev/null)
        if [[ -n "$AUTH_TOKEN" ]]; then
            success "User authentication: OK"
        else
            error "User authentication: No access token returned"
        fi
    else
        error "User authentication: $(cat /tmp/error_details.txt)"
    fi
}

# Test 5: Protected Resource Access
test_protected_access() {
    log "Testing protected resource access..."

    if [[ -n "$AUTH_TOKEN" ]]; then
        local headers="-H 'Authorization: Bearer $AUTH_TOKEN'"
        if make_request "GET" "/api/v1/auth/me" "" "$headers" "200"; then
            local user_email=$(cat /tmp/response_body.json | jq -r '.email // empty' 2>/dev/null)
            if [[ "$user_email" == "$TEST_USER_EMAIL" ]]; then
                success "Protected resource access: OK"
            else
                error "Protected resource access: User email mismatch"
            fi
        else
            error "Protected resource access: $(cat /tmp/error_details.txt)"
        fi
    else
        error "Protected resource access: No authentication token available"
    fi
}

# Test 6: Vehicle Search
test_vehicle_search() {
    log "Testing vehicle search functionality..."

    if make_request "GET" "/api/v1/vehicles/makes" "" "" "200"; then
        local makes_count=$(cat /tmp/response_body.json | jq '. | length' 2>/dev/null || echo "0")
        if [[ "$makes_count" -gt 0 ]]; then
            success "Vehicle search: Found $makes_count vehicle makes"
        else
            error "Vehicle search: No vehicle makes found"
        fi
    else
        error "Vehicle search: $(cat /tmp/error_details.txt)"
    fi
}

# Test 7: Parts Search
test_parts_search() {
    log "Testing parts search functionality..."

    if make_request "GET" "/api/v1/parts/categories" "" "" "200"; then
        local categories_count=$(cat /tmp/response_body.json | jq '. | length' 2>/dev/null || echo "0")
        if [[ "$categories_count" -gt 0 ]]; then
            success "Parts search: Found $categories_count parts categories"
        else
            warn "Parts search: No parts categories found (might be expected)"
        fi
    else
        error "Parts search: $(cat /tmp/error_details.txt)"
    fi
}

# Test 8: VIN Decoding
test_vin_decoding() {
    log "Testing VIN decoding functionality..."

    # Use a valid VIN for testing
    local test_vin="1HGCM82633A004352"

    if make_request "GET" "/api/v1/vehicles/decode/$test_vin" "" "" "200"; then
        local make=$(cat /tmp/response_body.json | jq -r '.make // empty' 2>/dev/null)
        if [[ -n "$make" ]]; then
            success "VIN decoding: OK (Make: $make)"
        else
            warn "VIN decoding: No make data returned"
        fi
    else
        warn "VIN decoding: $(cat /tmp/error_details.txt)"
    fi
}

# Test 9: Search Service
test_search_service() {
    log "Testing search service..."

    if make_request "GET" "/api/v1/search?q=oil&limit=5" "" "" "200"; then
        local results_count=$(cat /tmp/response_body.json | jq '.total // 0' 2>/dev/null)
        if [[ "$results_count" -ge 0 ]]; then
            success "Search service: OK (Results: $results_count)"
        else
            error "Search service: Invalid response format"
        fi
    else
        warn "Search service: $(cat /tmp/error_details.txt)"
    fi
}

# Test 10: API Rate Limiting
test_rate_limiting() {
    log "Testing API rate limiting..."

    local requests=0
    local failed_requests=0

    # Make 100 rapid requests to test rate limiting
    for i in {1..100}; do
        if ! make_request "GET" "/api/v1/health" "" "" "200"; then
            ((failed_requests++))
        fi
        ((requests++))
    done

    if [[ $failed_requests -gt 0 ]]; then
        success "API rate limiting: Active (blocked $failed_requests/$requests requests)"
    else
        warn "API rate limiting: Not active (all $requests requests passed)"
    fi
}

# Test 11: File Upload Service
test_file_upload() {
    log "Testing file upload service..."

    # Create a temporary test file
    local test_file="/tmp/test-upload-${ENVIRONMENT}.txt"
    echo "This is a test file for GarHub upload functionality" > "$test_file"

    if [[ -n "$AUTH_TOKEN" ]]; then
        local headers="-H 'Authorization: Bearer $AUTH_TOKEN'"
        if curl -s -w '%{http_code}' -o /dev/null -m $TIMEOUT -X POST \
           -H "Authorization: Bearer $AUTH_TOKEN" \
           -F "file=@$test_file" \
           "$BASE_URL/api/v1/files/upload" | grep -q "200\|201"; then
            success "File upload service: OK"
        else
            warn "File upload service: Failed or not implemented"
        fi
    else
        warn "File upload service: Skipped (no authentication token)"
    fi

    # Cleanup
    rm -f "$test_file"
}

# Test 12: Email Service
test_email_service() {
    log "Testing email service integration..."

    if [[ -n "$AUTH_TOKEN" ]]; then
        local headers="-H 'Authorization: Bearer $AUTH_TOKEN'"
        local test_data='{"to":"'$TEST_USER_EMAIL'","subject":"Test Email","text":"This is a test email"}'

        if make_request "POST" "/api/v1/notifications/send-email" "$test_data" "$headers" "200\|202"; then
            success "Email service: OK"
        else
            warn "Email service: Failed or not implemented"
        fi
    else
        warn "Email service: Skipped (no authentication token)"
    fi
}

# Test 13: Cache Functionality
test_cache_functionality() {
    log "Testing cache functionality..."

    # Make same request twice to test caching
    local start_time=$(date +%s%N)

    if make_request "GET" "/api/v1/vehicles/makes" "" "" "200"; then
        local first_request_time=$(($(date +%s%N) - start_time))
        start_time=$(date +%s%N)

        if make_request "GET" "/api/v1/vehicles/makes" "" "" "200"; then
            local second_request_time=$(($(date +%s%N) - start_time))

            # Second request should be faster (cached)
            if [[ $second_request_time -lt $first_request_time ]]; then
                success "Cache functionality: Working (second request faster)"
            else
                warn "Cache functionality: May not be working effectively"
            fi
        else
            error "Cache functionality: Second request failed"
        fi
    else
        error "Cache functionality: First request failed"
    fi
}

# Test 14: API Versioning
test_api_versioning() {
    log "Testing API versioning..."

    # Test v1 API
    if make_request "GET" "/api/v1/health" "" "" "200"; then
        success "API v1: Working"
    else
        error "API v1: Not working"
    fi

    # Test API info endpoint
    if make_request "GET" "/api/v1/info" "" "" "200"; then
        local api_version=$(cat /tmp/response_body.json | jq -r '.version // "unknown"' 2>/dev/null)
        success "API info: Version $api_version"
    else
        warn "API info: Endpoint not available"
    fi
}

# Test 15: Error Handling
test_error_handling() {
    log "Testing API error handling..."

    # Test 404 error
    if make_request "GET" "/api/v1/nonexistent" "" "" "404"; then
        success "404 error handling: OK"
    else
        error "404 error handling: Should return 404"
    fi

    # Test validation error
    local invalid_data='{"email":"invalid","password":""}'
    if make_request "POST" "/api/v1/auth/login" "$invalid_data" "" "400"; then
        success "Validation error handling: OK"
    else
        warn "Validation error handling: May need improvement"
    fi
}

# Generate test report
generate_report() {
    local timestamp=$(date +'%Y%m%d-%H%M%S')
    local report_file="smoke-test-report-${ENVIRONMENT}-${timestamp}.json"
    local success_rate=0

    if [[ $TEST_COUNT -gt 0 ]]; then
        success_rate=$((PASSED_TESTS * 100 / TEST_COUNT))
    fi

    cat > "$report_file" << EOF
{
  "timestamp": "$(date -Iseconds)",
  "environment": "$ENVIRONMENT",
  "base_url": "$BASE_URL",
  "summary": {
    "total_tests": $TEST_COUNT,
    "passed_tests": $PASSED_TESTS,
    "failed_tests": $FAILED_TESTS,
    "success_rate": $success_rate
  },
  "results": [
$(printf '    "%s",\n' "${TEST_RESULTS[@]}" | sed '$s/,$//')
  ],
  "status": "$([ $FAILED_TESTS -eq 0 ] && echo "PASSED" || echo "FAILED")"
}
EOF

    echo
    log "=== Smoke Test Summary ==="
    log "Environment: $ENVIRONMENT"
    log "Base URL: $BASE_URL"
    log "Total tests: $TEST_COUNT"
    log "Passed tests: $PASSED_TESTS"
    log "Failed tests: $FAILED_TESTS"
    log "Success rate: ${success_rate}%"
    log "Report saved to: $report_file"

    if [[ $FAILED_TESTS -eq 0 ]]; then
        success "🎉 All smoke tests passed! 🎉"
        return 0
    else
        error "❌ $FAILED_TESTS smoke tests failed"
        return 1
    fi
}

# Send notification
send_notification() {
    local status=$1
    local passed=$2
    local failed=$3
    local total=$4

    if [[ -n "${SLACK_WEBHOOK_URL:-}" ]]; then
        local color="good"
        local emoji="✅"
        local status_text="PASSED"

        if [[ "$status" != "PASSED" ]]; then
            color="danger"
            emoji="❌"
            status_text="FAILED"
        fi

        curl -X POST -H 'Content-type: application/json' \
            --data "{
                \"attachments\": [{
                    \"color\": \"$color\",
                    \"text\": \"$emoji GarHub Smoke Tests - $ENVIRONMENT: $status_text\",
                    \"fields\": [
                        {\"title\": \"Environment\", \"value\": \"$ENVIRONMENT\", \"short\": true},
                        {\"title\": \"Status\", \"value\": \"$status_text\", \"short\": true},
                        {\"title\": \"Passed\", \"value\": \"$passed\", \"short\": true},
                        {\"title\": \"Failed\", \"value\": \"$failed\", \"short\": true},
                        {\"title\": \"Total\", \"value\": \"$total\", \"short\": true},
                        {\"title\": \"Success Rate\", \"value\": \"$((passed * 100 / total))%\", \"short\": true}
                    ],
                    \"ts\": $(date +%s)
                }]
            }" \
            "$SLACK_WEBHOOK_URL" 2>/dev/null || true
    fi
}

# Main execution
main() {
    log "Starting smoke tests for environment: $ENVIRONMENT"
    log "Base URL: $BASE_URL"

    # Create temporary directory
    mkdir -p /tmp

    # Run all smoke tests
    test_system_health
    test_database_connectivity
    test_user_registration
    test_user_authentication
    test_protected_access
    test_vehicle_search
    test_parts_search
    test_vin_decoding
    test_search_service
    test_rate_limiting
    test_file_upload
    test_email_service
    test_cache_functionality
    test_api_versioning
    test_error_handling

    # Generate report
    local report_status
    if generate_report; then
        report_status="PASSED"
    else
        report_status="FAILED"
    fi

    # Send notification
    send_notification "$report_status" "$PASSED_TESTS" "$FAILED_TESTS" "$TEST_COUNT"

    # Cleanup temporary files
    rm -f /tmp/response_body.json /tmp/error_details.txt

    # Exit with appropriate code
    if [[ $FAILED_TESTS -eq 0 ]]; then
        exit 0
    else
        exit 1
    fi
}

# Handle script arguments
case "${1:-}" in
    --help|-h)
        echo "Usage: $0 [environment] [base_url] [test_user_email] [test_user_password]"
        echo "Environments: development, staging, production"
        echo "Example: $0 staging https://api.staging.garhub.ae test-staging@garhub.ae TestPassword123!"
        exit 0
        ;;
    *)
        main "$@"
        ;;
esac