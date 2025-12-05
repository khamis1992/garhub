#!/bin/bash

# GarHub Production Deployment Script
# B2B Automotive Parts Marketplace - UAE/GCC Launch
# Zero-downtime deployment with rollback capability

set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
LOG_FILE="/tmp/garhub-production-deploy-$(date +%Y%m%d-%H%M%S).log"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to log messages
log() {
    echo -e "$(date '+%Y-%m-%d %H:%M:%S') $1" | tee -a "$LOG_FILE"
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
    log_info "Checking deployment prerequisites..."

    # Check required tools
    local required_tools=("aws" "kubectl" "helm" "docker" "jq")
    for tool in "${required_tools[@]}"; do
        if ! command -v "$tool" &> /dev/null; then
            log_error "Required tool '$tool' is not installed"
            exit 1
        fi
    done

    # Check AWS credentials
    if ! aws sts get-caller-identity &> /dev/null; then
        log_error "AWS credentials not configured or invalid"
        exit 1
    fi

    # Check Kubernetes cluster access
    if ! kubectl cluster-info &> /dev/null; then
        log_error "Cannot access Kubernetes cluster"
        exit 1
    fi

    # Check environment variables
    local required_env_vars=("AWS_REGION" "ENVIRONMENT" "CLUSTER_NAME")
    for var in "${required_env_vars[@]}"; do
        if [[ -z "${!var:-}" ]]; then
            log_error "Environment variable '$var' is not set"
            exit 1
        fi
    done

    log_success "Prerequisites check passed"
}

# Function to create backup
create_backup() {
    log_info "Creating production backup..."

    # Backup database
    local backup_id="garhub-backup-$(date +%Y%m%d-%H%M%S)"
    aws rds create-db-snapshot \
        --db-instance-identifier "${DB_INSTANCE_NAME}" \
        --db-snapshot-identifier "$backup_id" \
        --region "$AWS_REGION" \
        --output table

    # Backup current Helm release
    helm get values garhub-production -n production > "/tmp/helm-backup-$(date +%Y%m%d-%H%M%S).yaml"

    log_success "Backup created: $backup_id"
}

# Function to deploy infrastructure
deploy_infrastructure() {
    log_info "Deploying production infrastructure..."

    cd "$PROJECT_DIR/terraform"

    # Initialize Terraform
    terraform init

    # Plan the deployment
    terraform plan \
        -var-file="environments/production.tfvars" \
        -out="production.plan"

    # Apply changes (with manual confirmation for production)
    if [[ "$ENVIRONMENT" == "production" ]]; then
        read -p "Apply Terraform changes to production? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            log_warning "Terraform deployment cancelled"
            return 1
        fi
    fi

    terraform apply "production.plan"

    log_success "Infrastructure deployment completed"
}

# Function to build and push Docker images
build_and_push_images() {
    log_info "Building and pushing Docker images..."

    cd "$PROJECT_DIR"

    # Get Git commit SHA
    local commit_sha=$(git rev-parse --short HEAD)
    local image_tag="prod-${commit_sha}"

    # Build and push all service images
    local services=(
        "api-gateway"
        "auth-service"
        "user-service"
        "vehicle-service"
        "parts-service"
        "inventory-service"
        "search-service"
        "order-service"
        "payment-service"
        "notification-service"
        "frontend"
    )

    for service in "${services[@]}"; do
        log_info "Building $service image..."

        # Build image
        docker build \
            -t "ghcr.io/garhub/$service:$image_tag" \
            -f "services/$service/Dockerfile" \
            "services/$service/" || {
            log_error "Failed to build $service image"
            return 1
        }

        # Push image
        docker push "ghcr.io/garhub/$service:$image_tag" || {
            log_error "Failed to push $service image"
            return 1
        }

        log_success "Built and pushed $service:$image_tag"
    done

    # Update image tag in environment file
    echo "IMAGE_TAG=$image_tag" > "$PROJECT_DIR/.env.production"

    log_success "All images built and pushed successfully"
}

# Function to deploy applications
deploy_applications() {
    log_info "Deploying applications to Kubernetes..."

    cd "$PROJECT_DIR/helm/garhub"

    # Get image tag
    source "$PROJECT_DIR/.env.production"

    # Deploy using Helm with zero-downtime strategy
    helm upgrade garhub-production . \
        --namespace production \
        --values values-production.yaml \
        --set image.tag="$IMAGE_TAG" \
        --set deployment.strategy=RollingUpdate \
        --set deployment.rollingUpdate.maxUnavailable=1 \
        --set deployment.rollingUpdate.maxSurge=1 \
        --wait \
        --timeout=600s || {
        log_error "Helm deployment failed"
        return 1
    }

    log_success "Applications deployed successfully"
}

# Function to run health checks
run_health_checks() {
    log_info "Running post-deployment health checks..."

    # Wait for pods to be ready
    kubectl wait --for=condition=ready pod \
        --all \
        --namespace production \
        --timeout=300s

    # Run application health checks
    local services=(
        "api-gateway:8080"
        "auth-service:3001"
        "user-service:3002"
        "vehicle-service:3003"
        "parts-service:3004"
        "inventory-service:3005"
        "search-service:3006"
        "order-service:3007"
        "payment-service:3008"
        "notification-service:3009"
    )

    for service_endpoint in "${services[@]}"; do
        local service=$(echo "$service_endpoint" | cut -d: -f1)
        local port=$(echo "$service_endpoint" | cut -d: -f2)

        log_info "Checking $service health..."

        local check_result=$(kubectl run "health-check-$service" \
            --image=busybox \
            --rm -i --restart=Never \
            -- wget -q -O - "http://$service.production.svc.cluster.local:$port/health" || echo "failed")

        if [[ "$check_result" == "failed" ]]; then
            log_error "Health check failed for $service"
            return 1
        fi

        log_success "$service is healthy"
    done

    log_success "All health checks passed"
}

# Function to run smoke tests
run_smoke_tests() {
    log_info "Running smoke tests..."

    cd "$PROJECT_DIR"

    # Run integration tests against production
    npm run test:smoke:production || {
        log_error "Smoke tests failed"
        return 1
    }

    log_success "Smoke tests passed"
}

# Function to configure monitoring
setup_monitoring() {
    log_info "Setting up monitoring and alerting..."

    # Deploy monitoring stack
    kubectl apply -f "$PROJECT_DIR/monitoring/kubernetes/" --namespace monitoring

    # Import Grafana dashboards
    "$SCRIPT_DIR/setup-grafana-dashboards.sh"

    # Configure alerts
    "$SCRIPT_DIR/configure-alerts.sh"

    log_success "Monitoring setup completed"
}

# Function to rollback deployment
rollback_deployment() {
    log_warning "Rolling back deployment..."

    # Get previous Helm release
    local previous_release=$(helm history garhub-production -n production --max 2 | tail -n 1 | awk '{print $1}')

    if [[ -z "$previous_release" ]]; then
        log_error "No previous release found for rollback"
        return 1
    fi

    # Rollback to previous release
    helm rollback garhub-production "$previous_release" -n production || {
        log_error "Rollback failed"
        return 1
    }

    # Run health checks after rollback
    run_health_checks || {
        log_error "Health checks failed after rollback"
        return 1
    }

    log_success "Rollback completed successfully"
}

# Function to notify stakeholders
notify_stakeholders() {
    log_info "Notifying stakeholders about deployment..."

    local deployment_status=$1
    local message="GarHub Production Deployment $deployment_status"

    # Send Slack notification
    if [[ -n "${SLACK_WEBHOOK_URL:-}" ]]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"$message\"}" \
            "$SLACK_WEBHOOK_URL" || log_warning "Failed to send Slack notification"
    fi

    # Send email notification
    if command -v sendmail &> /dev/null && [[ -n "${NOTIFICATION_EMAIL:-}" ]]; then
        echo "Subject: $message" | sendmail "$NOTIFICATION_EMAIL" || \
            log_warning "Failed to send email notification"
    fi
}

# Function to cleanup old deployments
cleanup_old_deployments() {
    log_info "Cleaning up old deployments..."

    # Remove old Docker images
    docker system prune -f

    # Clean up old Helm releases (keep last 5)
    local old_releases=$(helm history garhub-production -n production | awk 'NR>6 {print $1}' | tac)
    for release in $old_releases; do
        if [[ -n "$release" ]]; then
            log_info "Cleaning up release $release..."
        fi
    done

    log_success "Cleanup completed"
}

# Main deployment function
main() {
    log_info "Starting GarHub production deployment..."

    # Set trap for cleanup
    trap 'rollback_deployment; notify_stakeholders "FAILED"; exit 1' ERR

    # Check prerequisites
    check_prerequisites

    # Create backup
    create_backup

    # Deploy infrastructure
    deploy_infrastructure

    # Build and push images
    build_and_push_images

    # Deploy applications
    deploy_applications

    # Run health checks
    run_health_checks

    # Run smoke tests
    run_smoke_tests

    # Setup monitoring
    setup_monitoring

    # Cleanup old deployments
    cleanup_old_deployments

    # Notify success
    notify_stakeholders "SUCCESSFUL"

    log_success "Production deployment completed successfully!"

    # Display deployment summary
    echo ""
    echo "🚀 DEPLOYMENT SUMMARY 🚀"
    echo "============================"
    echo "Environment: $ENVIRONMENT"
    echo "Cluster: $CLUSTER_NAME"
    echo "Region: $AWS_REGION"
    echo "Image Tag: ${IMAGE_TAG:-latest}"
    echo "Timestamp: $(date)"
    echo "Log File: $LOG_FILE"
    echo "============================"
    echo ""
    echo "📊 Monitoring Dashboards:"
    echo "- Grafana: https://grafana.garhub.ae"
    echo "- Kibana: https://kibana.garhub.ae"
    echo "- Prometheus: https://prometheus.garhub.ae"
    echo ""
    echo "🔗 Application URLs:"
    echo "- Main App: https://garhub.ae"
    echo "- API: https://api.garhub.ae"
    echo "- Admin: https://admin.garhub.ae"
}

# Parse command line arguments
case "${1:-deploy}" in
    "deploy")
        main
        ;;
    "rollback")
        rollback_deployment
        ;;
    "health-check")
        run_health_checks
        ;;
    "smoke-test")
        run_smoke_tests
        ;;
    "backup")
        create_backup
        ;;
    *)
        echo "Usage: $0 {deploy|rollback|health-check|smoke-test|backup}"
        echo ""
        echo "Commands:"
        echo "  deploy       - Full production deployment"
        echo "  rollback     - Rollback to previous deployment"
        echo "  health-check - Run health checks"
        echo "  smoke-test   - Run smoke tests"
        echo "  backup       - Create backup"
        exit 1
        ;;
esac