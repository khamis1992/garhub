#!/bin/bash

# GarHub Production Monitoring Setup Script
# B2B Automotive Parts Marketplace - Complete Monitoring Stack

set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
NAMESPACE="monitoring"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to log messages
log() {
    echo -e "$(date '+%Y-%m-%d %H:%M:%S') $1"
}

log_info() {
    log "${BLUE}[INFO]${NC} $1"
}

log_success() {
    log "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    log "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    log "${RED}[ERROR]${NC} $1"
}

# Function to check prerequisites
check_prerequisites() {
    log_info "Checking monitoring setup prerequisites..."

    # Check required tools
    local required_tools=("kubectl" "helm" "jq")
    for tool in "${required_tools[@]}"; do
        if ! command -v "$tool" &> /dev/null; then
            log_error "Required tool '$tool' is not installed"
            exit 1
        fi
    done

    # Check Kubernetes cluster access
    if ! kubectl cluster-info &> /dev/null; then
        log_error "Cannot access Kubernetes cluster"
        exit 1
    fi

    log_success "Prerequisites check passed"
}

# Function to create monitoring namespace
create_namespace() {
    log_info "Creating monitoring namespace..."

    kubectl create namespace "$NAMESPACE" --dry-run=client -o yaml | kubectl apply -f -

    # Add labels to namespace
    kubectl label namespace "$NAMESPACE" \
        name=monitoring \
        environment=production \
        --overwrite

    log_success "Monitoring namespace created/updated"
}

# Function to install Prometheus Operator
install_prometheus_operator() {
    log_info "Installing Prometheus Operator..."

    # Add prometheus-community repository
    helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
    helm repo update

    # Install Prometheus Operator
    helm upgrade --install prometheus-operator prometheus-community/kube-prometheus-stack \
        --namespace "$NAMESPACE" \
        --values "$PROJECT_DIR/monitoring/prometheus-operator-values.yaml" \
        --wait \
        --timeout=600s || {
        log_error "Failed to install Prometheus Operator"
        return 1
    }

    log_success "Prometheus Operator installed"
}

# Function to setup custom monitoring
setup_custom_monitoring() {
    log_info "Setting up custom monitoring components..."

    # Deploy custom exporters
    kubectl apply -f "$PROJECT_DIR/monitoring/exporters/" --namespace "$NAMESPACE"

    # Deploy Prometheus configuration
    kubectl apply -f "$PROJECT_DIR/monitoring/prometheus-config.yaml" --namespace "$NAMESPACE"

    # Deploy AlertManager
    kubectl apply -f "$PROJECT_DIR/monitoring/alertmanager.yaml" --namespace "$NAMESPACE"

    log_success "Custom monitoring components deployed"
}

# Function to setup Grafana
setup_grafana() {
    log_info "Setting up Grafana..."

    # Wait for Grafana to be ready
    kubectl wait --for=condition=ready pod \
        --selector=app.kubernetes.io/name=grafana \
        --namespace "$NAMESPACE" \
        --timeout=300s

    # Import dashboards
    log_info "Importing Grafana dashboards..."

    # Create config map with dashboards
    kubectl apply -f "$PROJECT_DIR/monitoring/grafana/dashboards/" --namespace "$NAMESPACE"

    # Configure datasources
    kubectl apply -f "$PROJECT_DIR/monitoring/grafana/datasources/" --namespace "$NAMESPACE"

    # Setup Grafana API for dashboard imports
    local grafana_pod=$(kubectl get pods --namespace "$NAMESPACE" --selector=app.kubernetes.io/name=grafana --output jsonpath='{.items[0].metadata.name}')
    local grafana_password=$(kubectl get secret --namespace "$NAMESPACE" prometheus-operator-grafana --output jsonpath="{.data.admin-password}" | base64 --decode)

    # Import dashboards using API
    for dashboard in "$PROJECT_DIR"/monitoring/grafana/dashboards/*.json; do
        if [[ -f "$dashboard" ]]; then
            local dashboard_name=$(basename "$dashboard" .json)
            log_info "Importing dashboard: $dashboard_name"

            kubectl exec "$grafana_pod" --namespace "$NAMESPACE" -- \
                curl -X POST \
                    -H "Content-Type: application/json" \
                    -H "Authorization: Basic $(echo -n "admin:$grafana_password" | base64)" \
                    -d @"$dashboard" \
                    http://localhost:3000/api/dashboards/db || \
                log_warning "Failed to import dashboard: $dashboard_name"
        fi
    done

    log_success "Grafana setup completed"
}

# Function to setup AlertManager
setup_alertmanager() {
    log_info "Setting up AlertManager..."

    # Configure AlertManager
    kubectl apply -f "$PROJECT_DIR/monitoring/alertmanager-config.yaml" --namespace "$NAMESPACE"

    # Wait for AlertManager to be ready
    kubectl wait --for=condition=ready pod \
        --selector=app.kubernetes.io/name=alertmanager \
        --namespace "$NAMESPACE" \
        --timeout=300s

    # Test AlertManager configuration
    local alertmanager_pod=$(kubectl get pods --namespace "$NAMESPACE" --selector=app.kubernetes.io/name=alertmanager --output jsonpath='{.items[0].metadata.name}')

    kubectl exec "$alertmanager_pod" --namespace "$NAMESPACE" -- \
        amtool config routes test || \
        log_warning "AlertManager configuration test failed"

    log_success "AlertManager setup completed"
}

# Function to setup log aggregation
setup_log_aggregation() {
    log_info "Setting up log aggregation..."

    # Install Elasticsearch, Kibana, and Fluent Bit
    helm repo add elastic https://helm.elastic.co
    helm repo update

    # Deploy Elasticsearch
    helm upgrade --install elasticsearch elastic/elasticsearch \
        --namespace "$NAMESPACE" \
        --values "$PROJECT_DIR/monitoring/elasticsearch-values.yaml" \
        --wait \
        --timeout=600s

    # Deploy Kibana
    helm upgrade --install kibana elastic/kibana \
        --namespace "$NAMESPACE" \
        --values "$PROJECT_DIR/monitoring/kibana-values.yaml" \
        --wait \
        --timeout=300s

    # Deploy Fluent Bit for log collection
    helm upgrade --install fluent-bit fluent/fluent-bit \
        --namespace "$NAMESPACE" \
        --values "$PROJECT_DIR/monitoring/fluent-bit-values.yaml" \
        --wait \
        --timeout=300s

    log_success "Log aggregation setup completed"
}

# Function to setup uptime monitoring
setup_uptime_monitoring() {
    log_info "Setting up uptime monitoring..."

    # Deploy Blackbox Exporter
    kubectl apply -f "$PROJECT_DIR/monitoring/blackbox-exporter.yaml" --namespace "$NAMESPACE"

    # Configure uptime checks
    kubectl apply -f "$PROJECT_DIR/monitoring/uptime-config.yaml" --namespace "$NAMESPACE"

    log_success "Uptime monitoring setup completed"
}

# Function to setup business metrics
setup_business_metrics() {
    log_info "Setting up business metrics collection..."

    # Deploy custom business metrics collectors
    kubectl apply -f "$PROJECT_DIR/monitoring/business-metrics.yaml" --namespace "$NAMESPACE"

    # Setup revenue tracking
    kubectl apply -f "$PROJECT_DIR/monitoring/revenue-tracking.yaml" --namespace "$NAMESPACE"

    # Setup user behavior tracking
    kubectl apply -f "$PROJECT_DIR/monitoring/user-metrics.yaml" --namespace "$NAMESPACE"

    log_success "Business metrics setup completed"
}

# Function to configure alert routing
configure_alert_routing() {
    log_info "Configuring alert routing..."

    # Setup Slack integration
    if [[ -n "${SLACK_WEBHOOK_URL:-}" ]]; then
        kubectl create secret generic slack-webhook \
            --namespace "$NAMESPACE" \
            --from-literal=webhook="$SLACK_WEBHOOK_URL" \
            --dry-run=client -o yaml | kubectl apply -f -

        log_success "Slack integration configured"
    else
        log_warning "Slack webhook URL not configured"
    fi

    # Setup PagerDuty integration
    if [[ -n "${PAGERDUTY_SERVICE_KEY:-}" ]]; then
        kubectl create secret generic pagerduty-key \
            --namespace "$NAMESPACE" \
            --from-literal=service_key="$PAGERDUTY_SERVICE_KEY" \
            --dry-run=client -o yaml | kubectl apply -f -

        log_success "PagerDuty integration configured"
    else
        log_warning "PagerDuty service key not configured"
    fi

    # Setup email notifications
    if [[ -n "${SMTP_SERVER:-}" && -n "${SMTP_USERNAME:-}" && -n "${SMTP_PASSWORD:-}" ]]; then
        kubectl create secret generic smtp-config \
            --namespace "$NAMESPACE" \
            --from-literal=server="$SMTP_SERVER" \
            --from-literal=username="$SMTP_USERNAME" \
            --from-literal=password="$SMTP_PASSWORD" \
            --dry-run=client -o yaml | kubectl apply -f -

        log_success "Email notifications configured"
    else
        log_warning "SMTP configuration not complete"
    fi

    log_success "Alert routing configuration completed"
}

# Function to test monitoring setup
test_monitoring_setup() {
    log_info "Testing monitoring setup..."

    # Test Prometheus targets
    log_info "Testing Prometheus targets..."
    local prometheus_pod=$(kubectl get pods --namespace "$NAMESPACE" --selector=app.kubernetes.io/name=prometheus --output jsonpath='{.items[0].metadata.name}')

    kubectl exec "$prometheus_pod" --namespace "$NAMESPACE" -- \
        wget -q -O - http://localhost:9090/api/v1/targets | \
        jq '.data.activeTargets | length' > /tmp/target_count.txt

    local target_count=$(cat /tmp/target_count.txt)
    if [[ "$target_count" -gt 0 ]]; then
        log_success "Prometheus has $target_count active targets"
    else
        log_error "Prometheus has no active targets"
        return 1
    fi

    # test Grafana access
    log_info "Testing Grafana access..."
    local grafana_pod=$(kubectl get pods --namespace "$NAMESPACE" --selector=app.kubernetes.io/name=grafana --output jsonpath='{.items[0].metadata.name}')

    kubectl exec "$grafana_pod" --namespace "$NAMESPACE" -- \
        curl -f http://localhost:3000/api/health || {
        log_error "Grafana health check failed"
        return 1
    }

    # Test AlertManager
    log_info "Testing AlertManager..."
    local alertmanager_pod=$(kubectl get pods --namespace "$NAMESPACE" --selector=app.kubernetes.io/name=alertmanager --output jsonpath='{.items[0].metadata.name}')

    kubectl exec "$alertmanager_pod" --namespace "$NAMESPACE" -- \
        curl -f http://localhost:9093/-/healthy || {
        log_error "AlertManager health check failed"
        return 1
    }

    log_success "All monitoring components are healthy"
}

# Function to create monitoring documentation
create_documentation() {
    log_info "Creating monitoring documentation..."

    local docs_dir="$PROJECT_DIR/docs/monitoring"
    mkdir -p "$docs_dir"

    # Create monitoring guide
    cat > "$docs_dir/monitoring-guide.md" << EOF
# GarHub Production Monitoring Guide

## Overview

This guide covers the complete monitoring setup for GarHub B2B Automotive Parts Marketplace.

## Components

### 1. Prometheus
- URL: https://prometheus.garhub.ae
- Purpose: Metrics collection and storage
- Retention: 15 days

### 2. Grafana
- URL: https://grafana.garhub.ae
- Username: admin
- Password: Check Kubernetes secret \`prometheus-operator-grafana\`
- Purpose: Visualization and dashboards

### 3. AlertManager
- URL: https://alertmanager.garhub.ae
- Purpose: Alert routing and notification

### 4. Kibana
- URL: https://kibana.garhub.ae
- Purpose: Log analysis and visualization

## Alert Severity Levels

- **Critical (P0)**: Immediate response required, affects revenue or data integrity
- **Warning (P1)**: Response within 1 hour, degraded service
- **Info (P2)**: Informational, no immediate action required

## Key Dashboards

1. **System Overview**: Overall system health and performance
2. **Service Metrics**: Individual service performance
3. **Business Metrics**: Revenue, orders, user registrations
4. **Infrastructure**: CPU, memory, disk, network
5. **Security**: Authentication failures, access patterns

## Alert Channels

- **Slack**: #monitoring channel
- **PagerDuty**: On-call rotation
- **Email**: ops-team@garhub.ae

## Common Troubleshooting

1. **Service Down**: Check pod status and logs
2. **High Error Rate**: Check recent deployments and external dependencies
3. **Slow Response**: Check database performance and resource utilization

## Runbooks

Detailed runbooks are available in \`docs/runbooks/\` directory.
EOF

    # Create runbook template
    cat > "$docs_dir/runbooks/incident-response.md" << EOF
# Incident Response Runbook

## Severity Levels

### P0 - Critical
- System outage
- Revenue loss
- Data corruption
- Security breach

Response Time: Immediately

### P1 - High
- Significant service degradation
- Partial outage
- High error rates

Response Time: 15 minutes

### P2 - Medium
- Minor service issues
- Performance degradation

Response Time: 1 hour

## Response Procedure

1. **Acknowledge Alert**
   - Confirm receipt
   - Assess impact
   - Create incident channel

2. **Investigate**
   - Check monitoring dashboards
   - Review recent changes
   - Check logs

3. **Mitigate**
   - Apply fix or workaround
   - Monitor impact
   - Communicate status

4. **Resolve**
   - Verify fix
   - Monitor stability
   - Document root cause

5. **Post-Incident**
   - Conduct review
   - Update procedures
   - Track improvements
EOF

    log_success "Monitoring documentation created"
}

# Function to display setup summary
display_summary() {
    log_success "Monitoring setup completed successfully!"

    echo ""
    echo "🔧 MONITORING SETUP SUMMARY 🔧"
    echo "=================================="
    echo "Namespace: $NAMESPACE"
    echo "Timestamp: $(date)"
    echo "=================================="
    echo ""
    echo "📊 Access URLs:"
    echo "- Prometheus: https://prometheus.garhub.ae"
    echo "- Grafana: https://grafana.garhub.ae"
    echo "- AlertManager: https://alertmanager.garhub.ae"
    echo "- Kibana: https://kibana.garhub.ae"
    echo ""
    echo "📋 Documentation:"
    echo "- Monitoring Guide: docs/monitoring/monitoring-guide.md"
    echo "- Runbooks: docs/monitoring/runbooks/"
    echo ""
    echo "⚙️ Configuration Files:"
    echo "- Prometheus: monitoring/prometheus.yml"
    echo "- Alert Rules: monitoring/alert_rules.yml"
    echo "- Grafana Dashboards: monitoring/grafana/dashboards/"
    echo ""
    echo "🚀 Next Steps:"
    echo "1. Test alert notifications"
    echo "2. Review and customize dashboards"
    echo "3. Configure team-specific alert routing"
    echo "4. Set up on-call rotation"
    echo "5. Review monitoring documentation"
}

# Main setup function
main() {
    log_info "Starting GarHub production monitoring setup..."

    # Set trap for cleanup
    trap 'log_error "Monitoring setup failed"; exit 1' ERR

    # Check prerequisites
    check_prerequisites

    # Create namespace
    create_namespace

    # Install monitoring components
    install_prometheus_operator
    setup_custom_monitoring
    setup_grafana
    setup_alertmanager
    setup_log_aggregation
    setup_uptime_monitoring
    setup_business_metrics
    configure_alert_routing

    # Test setup
    test_monitoring_setup

    # Create documentation
    create_documentation

    # Display summary
    display_summary
}

# Parse command line arguments
case "${1:-setup}" in
    "setup")
        main
        ;;
    "test")
        test_monitoring_setup
        ;;
    "docs")
        create_documentation
        ;;
    *)
        echo "Usage: $0 {setup|test|docs}"
        echo ""
        echo "Commands:"
        echo "  setup - Complete monitoring setup"
        echo "  test  - Test monitoring setup"
        echo "  docs  - Create monitoring documentation"
        exit 1
        ;;
esac