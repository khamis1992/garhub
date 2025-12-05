#!/bin/bash

# GarHub Automotive Parts Marketplace - Deployment Script
# Production-ready deployment with safety checks and rollback capabilities

set -euo pipefail

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
ENVIRONMENT=${1:-staging}
REGION=${2:-me-south-1}
PROJECT_NAME="garhub"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

# Logging function
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR:${NC} $1" >&2
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING:${NC} $1"
}

success() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] SUCCESS:${NC} $1"
}

# Validate environment
validate_environment() {
    log "Validating deployment environment..."

    if [[ ! "$ENVIRONMENT" =~ ^(development|staging|production)$ ]]; then
        error "Invalid environment: $ENVIRONMENT. Must be one of: development, staging, production"
        exit 1
    fi

    success "Environment validation passed: $ENVIRONMENT"
}

# Check prerequisites
check_prerequisites() {
    log "Checking deployment prerequisites..."

    # Check AWS CLI
    if ! command -v aws &> /dev/null; then
        error "AWS CLI is not installed"
        exit 1
    fi

    # Check kubectl
    if ! command -v kubectl &> /dev/null; then
        error "kubectl is not installed"
        exit 1
    fi

    # Check Helm
    if ! command -v helm &> /dev/null; then
        error "Helm is not installed"
        exit 1
    fi

    # Check Terraform
    if ! command -v terraform &> /dev/null; then
        error "Terraform is not installed"
        exit 1
    fi

    # Check Docker
    if ! command -v docker &> /dev/null; then
        error "Docker is not installed"
        exit 1
    fi

    # Check AWS credentials
    if ! aws sts get-caller-identity &> /dev/null; then
        error "AWS credentials are not configured"
        exit 1
    fi

    success "Prerequisites check passed"
}

# Backup current state
backup_current_state() {
    log "Creating backup of current deployment state..."

    BACKUP_DIR="$ROOT_DIR/backups/$(date +%Y%m%d-%H%M%S)"
    mkdir -p "$BACKUP_DIR"

    # Backup Kubernetes resources
    if kubectl get namespaces -l environment=$ENVIRONMENT --no-headers | awk '{print $1}' | grep -q "."; then
        kubectl get all -n "$ENVIRONMENT" -o yaml > "$BACKUP_DIR/kubernetes-current-state.yaml"
    fi

    # Backup Terraform state
    if [[ -f "$ROOT_DIR/terraform/terraform.tfstate" ]]; then
        cp "$ROOT_DIR/terraform/terraform.tfstate" "$BACKUP_DIR/"
    fi

    # Export current database
    if [[ "$ENVIRONMENT" != "development" ]]; then
        DB_HOST=$(aws rds describe-db-instances --db-instance-identifier "$PROJECT_NAME-$ENVIRONMENT-db" --query 'DBInstances[0].Endpoint.Address' --output text --region "$REGION" 2>/dev/null || echo "")
        if [[ -n "$DB_HOST" ]]; then
            log "Creating database backup..."
            aws rds create-db-snapshot \
                --db-instance-identifier "$PROJECT_NAME-$ENVIRONMENT-db" \
                --db-snapshot-identifier "$PROJECT_NAME-$ENVIRONMENT-backup-$(date +%Y%m%d-%H%M%S)" \
                --region "$REGION"
        fi
    fi

    success "Backup created at $BACKUP_DIR"
}

# Run pre-deployment tests
run_pre_deployment_tests() {
    log "Running pre-deployment tests..."

    cd "$ROOT_DIR"

    # Unit tests
    log "Running unit tests..."
    npm run test:unit

    # Integration tests
    log "Running integration tests..."
    npm run test:integration

    # Security scans
    log "Running security vulnerability scans..."
    npm audit --audit-level high

    # Container security scan
    log "Scanning container images..."
    docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v "$PWD:/root/.cache/" \
        aquasec/trivy image --severity HIGH,CRITICAL "$PROJECT_NAME-auth-service:latest" || true

    success "Pre-deployment tests passed"
}

# Deploy infrastructure
deploy_infrastructure() {
    log "Deploying infrastructure with Terraform..."

    cd "$ROOT_DIR/terraform"

    # Initialize Terraform
    log "Initializing Terraform..."
    terraform init -backend-config="bucket=$PROJECT_NAME-terraform-state" \
                   -backend-config="key=$ENVIRONMENT/terraform.tfstate" \
                   -backend-config="region=$REGION"

    # Plan deployment
    log "Creating Terraform plan..."
    terraform plan -var-file="environments/$ENVIRONMENT.tfvars" \
                   -var="environment=$ENVIRONMENT" \
                   -var="aws_region=$REGION" \
                   -out="tfplan"

    # Confirm deployment for production
    if [[ "$ENVIRONMENT" == "production" ]]; then
        log "🚨 PRODUCTION DEPLOYMENT - Review the plan above carefully 🚨"
        read -p "Continue with deployment? (yes/no): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^yes$ ]]; then
            error "Deployment cancelled by user"
            exit 1
        fi
    fi

    # Apply infrastructure changes
    log "Applying infrastructure changes..."
    terraform apply -auto-approve tfplan

    success "Infrastructure deployment completed"
}

# Build and push containers
build_and_push_containers() {
    log "Building and pushing container images..."

    cd "$ROOT_DIR"

    # Build all services
    services=("auth-service" "user-service" "vehicle-service" "parts-service" "inventory-service" "api-gateway")
    image_tag="$ENVIRONMENT-$(git rev-parse --short HEAD)"

    for service in "${services[@]}"; do
        log "Building $service..."

        # Build image
        docker build -t "$PROJECT_NAME-$service:$image_tag" \
                     -f "services/$service/Dockerfile.prod" \
                     "services/$service"

        # Tag for registry
        docker tag "$PROJECT_NAME-$service:$image_tag" "ghcr.io/$(git config user.name)/$PROJECT_NAME-$service:$image_tag"

        # Push to registry
        log "Pushing $service to registry..."
        docker push "ghcr.io/$(git config user.name)/$PROJECT_NAME-$service:$image_tag"

        success "$service built and pushed successfully"
    done

    # Update image tag in Helm values
    sed -i.bak "s/imageTag: .*/imageTag: \"$image_tag\"/" "$ROOT_DIR/helm/values-$ENVIRONMENT.yaml"

    success "All containers built and pushed"
}

# Deploy applications
deploy_applications() {
    log "Deploying applications to Kubernetes..."

    cd "$ROOT_DIR"

    # Update kubeconfig
    log "Updating kubeconfig..."
    aws eks update-kubeconfig --name "$PROJECT_NAME-$ENVIRONMENT-eks" --region "$REGION"

    # Wait for cluster to be ready
    log "Waiting for EKS cluster to be ready..."
    kubectl wait --for=condition=Ready nodes --all --timeout=300s

    # Deploy with Helm
    log "Deploying applications with Helm..."
    helm upgrade --install "$PROJECT_NAME-$ENVIRONMENT" ./helm/garhub \
        --namespace "$ENVIRONMENT" \
        --create-namespace \
        --values "./helm/values-$ENVIRONMENT.yaml" \
        --set environment="$ENVIRONMENT" \
        --set region="$REGION" \
        --wait \
        --timeout=600s

    success "Applications deployed successfully"
}

# Run post-deployment tests
run_post_deployment_tests() {
    log "Running post-deployment tests..."

    # Wait for all pods to be ready
    log "Waiting for all pods to be ready..."
    kubectl wait --for=condition=ready pod -l app.kubernetes.io/name="$PROJECT_NAME" -n "$ENVIRONMENT" --timeout=300s

    # Run health checks
    log "Running health checks..."
    "$SCRIPT_DIR/health-check.sh" "$ENVIRONMENT"

    # Run smoke tests
    log "Running smoke tests..."
    "$SCRIPT_DIR/smoke-tests.sh" "$ENVIRONMENT"

    # Run load tests for staging
    if [[ "$ENVIRONMENT" == "staging" ]]; then
        log "Running load tests..."
        npm run test:load -- "$ENVIRONMENT"
    fi

    success "Post-deployment tests passed"
}

# Monitor deployment
monitor_deployment() {
    log "Starting deployment monitoring..."

    # Enable monitoring alerts
    kubectl apply -f "$ROOT_DIR/kubernetes/monitoring/" -n "$ENVIRONMENT"

    # Log deployment completion
    success "Deployment completed successfully for environment: $ENVIRONMENT"

    # Send notification
    if command -v curl &> /dev/null && [[ -n "${SLACK_WEBHOOK_URL:-}" ]]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"✅ GarHub deployment completed successfully for $ENVIRONMENT environment\"}" \
            "$SLACK_WEBHOOK_URL"
    fi
}

# Rollback function
rollback() {
    log "🚨 Rolling back deployment..."

    # Rollback Kubernetes applications
    helm rollback "$PROJECT_NAME-$ENVIRONMENT" -n "$ENVIRONMENT" || true

    # Restore database from backup
    if [[ "$ENVIRONMENT" != "development" ]]; then
        LATEST_SNAPSHOT=$(aws rds describe-db-snapshots \
            --db-instance-identifier "$PROJECT_NAME-$ENVIRONMENT-db" \
            --query 'sort_by(DBSnapshots, &SnapshotTime)[-2].DBSnapshotIdentifier' \
            --output text --region "$REGION" 2>/dev/null || echo "")

        if [[ -n "$LATEST_SNAPSHOT" ]]; then
            log "Restoring database from backup: $LATEST_SNAPSHOT"
            aws rds restore-db-instance-from-db-snapshot \
                --db-instance-identifier "$PROJECT_NAME-$ENVIRONMENT-db-rollback" \
                --db-snapshot-identifier "$LATEST_SNAPSHOT" \
                --region "$REGION"
        fi
    fi

    success "Rollback completed"
}

# Cleanup function
cleanup() {
    log "Cleaning up temporary files..."

    # Remove Terraform plan
    if [[ -f "$ROOT_DIR/terraform/tfplan" ]]; then
        rm "$ROOT_DIR/terraform/tfplan"
    fi

    # Remove backup file
    if [[ -f "$ROOT_DIR/helm/values-$ENVIRONMENT.yaml.bak" ]]; then
        mv "$ROOT_DIR/helm/values-$ENVIRONMENT.yaml.bak" "$ROOT_DIR/helm/values-$ENVIRONMENT.yaml"
    fi

    success "Cleanup completed"
}

# Main execution
main() {
    log "Starting GarHub deployment for environment: $ENVIRONMENT"

    # Set up error handling
    trap 'error "Deployment failed at line $LINENO"; rollback; cleanup; exit 1' ERR
    trap cleanup EXIT

    # Execute deployment pipeline
    validate_environment
    check_prerequisites
    backup_current_state
    run_pre_deployment_tests
    deploy_infrastructure
    build_and_push_containers
    deploy_applications
    run_post_deployment_tests
    monitor_deployment

    success "🎉 Deployment completed successfully! 🎉"

    # Display deployment summary
    echo
    log "=== Deployment Summary ==="
    log "Environment: $ENVIRONMENT"
    log "Region: $REGION"
    log "Timestamp: $(date)"
    log "Kubernetes Cluster: $PROJECT_NAME-$ENVIRONMENT-eks"
    log "Database: $PROJECT_NAME-$ENVIRONMENT-db"
    log "Load Balancer: https://api.$([[ "$ENVIRONMENT" == "production" ]] && echo "" || echo "$ENVIRONMENT.")garhub.ae"
    log "Monitoring: https://grafana.$([[ "$ENVIRONMENT" == "production" ]] && echo "" || echo "$ENVIRONMENT.")garhub.ae"
}

# Handle script arguments
case "${1:-}" in
    --help|-h)
        echo "Usage: $0 [environment] [region]"
        echo "Environments: development, staging, production"
        echo "Regions: me-south-1 (default), eu-west-1"
        exit 0
        ;;
    --rollback)
        log "Performing rollback for environment: $2"
        ENVIRONMENT=${2:-staging}
        REGION=${3:-me-south-1}
        rollback
        exit 0
        ;;
    *)
        main "$@"
        ;;
esac