# GarHub Automotive Parts Marketplace - Terraform Variables
# Production-ready infrastructure variables with security defaults

variable "project_name" {
  description = "Name of the project"
  type        = string
  default     = "garhub"
}

variable "environment" {
  description = "Environment name (development, staging, production)"
  type        = string

  validation {
    condition = contains(["development", "staging", "production"], var.environment)
    error_message = "Environment must be one of: development, staging, production."
  }
}

variable "aws_region" {
  description = "AWS region for deployment"
  type        = string
  default     = "me-south-1"

  validation {
    condition = contains(["me-south-1", "eu-west-1"], var.aws_region)
    error_message = "AWS region must be me-south-1 (Bahrain) or eu-west-1 (Ireland)."
  }
}

variable "availability_zones" {
  description = "List of availability zones for multi-AZ deployment"
  type        = list(string)
  default     = ["me-south-1a", "me-south-1b", "me-south-1c"]
}

# Database Configuration
variable "db_username" {
  description = "Database master username"
  type        = string
  default     = "garhub_admin"

  validation {
    condition     = can(regex("^[a-zA-Z][a-zA-Z0-9]*$", var.db_username))
    error_message = "Database username must start with a letter and contain only alphanumeric characters."
  }
}

variable "db_password" {
  description = "Database master password"
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.db_password) >= 16
    error_message = "Database password must be at least 16 characters long."
  }
}

# Redis Configuration
variable "redis_auth_token" {
  description = "Redis authentication token"
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.redis_auth_token) >= 16
    error_message = "Redis auth token must be at least 16 characters long."
  }
}

# Security Configuration
variable "allow_ssh_cidrs" {
  description = "CIDR blocks allowed to SSH into instances"
  type        = list(string)
  default     = []
}

variable "allow_office_cidrs" {
  description = "CIDR blocks for office access"
  type        = list(string)
  default     = []
}

# SSL Configuration
variable "ssl_certificate_arn" {
  description = "ARN of SSL certificate for HTTPS"
  type        = string
  default     = ""
}

# DNS Configuration
variable "hosted_zone_id" {
  description = "Route53 hosted zone ID for custom domain"
  type        = string
  default     = ""
}

variable "cert_manager_email" {
  description = "Email address for Let's Encrypt certificates"
  type        = string
  default     = ""

  validation {
    condition     = can(regex("^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$", var.cert_manager_email))
    error_message = "Cert manager email must be a valid email address."
  }
}

# Monitoring Configuration
variable "enable_monitoring" {
  description = "Enable comprehensive monitoring and alerting"
  type        = bool
  default     = true
}

variable "enable_alerting" {
  description = "Enable Slack/email alerting"
  type        = bool
  default     = true
}

variable "slack_webhook_url" {
  description = "Slack webhook URL for notifications"
  type        = string
  sensitive   = true
  default     = ""
}

# Cost Optimization
variable "enable_cost_savings" {
  description = "Enable cost-saving features"
  type        = bool
  default     = true
}

variable "use_spot_instances" {
  description = "Use EC2 Spot instances for non-critical workloads"
  type        = bool
  default     = false
}

# Performance Configuration
variable "enable_auto_scaling" {
  description = "Enable auto-scaling for application workloads"
  type        = bool
  default     = true
}

variable "min_replicas" {
  description = "Minimum number of replicas for auto-scaling"
  type        = number
  default     = 2

  validation {
    condition     = var.min_replicas >= 1
    error_message = "Minimum replicas must be at least 1."
  }
}

variable "max_replicas" {
  description = "Maximum number of replicas for auto-scaling"
  type        = number
  default     = 20

  validation {
    condition     = var.max_replicas >= var.min_replicas
    error_message = "Maximum replicas must be greater than or equal to minimum replicas."
  }
}

# Backup and Disaster Recovery
variable "backup_retention_days" {
  description = "Number of days to retain backups"
  type        = number
  default     = 35

  validation {
    condition     = var.backup_retention_days >= 1 && var.backup_retention_days <= 365
    error_message = "Backup retention must be between 1 and 365 days."
  }
}

variable "enable_cross_region_backup" {
  description = "Enable cross-region backup replication"
  type        = bool
  default     = true
}

variable "backup_region" {
  description = "Secondary AWS region for backup replication"
  type        = string
  default     = "eu-west-1"
}

# Security and Compliance
variable "enable_encryption_at_rest" {
  description = "Enable encryption at rest for all resources"
  type        = bool
  default     = true
}

variable "enable_encryption_in_transit" {
  description = "Enable encryption in transit for all resources"
  type        = bool
  default     = true
}

variable "enable_audit_logging" {
  description = "Enable comprehensive audit logging"
  type        = bool
  default     = true
}

variable "enable_vulnerability_scanning" {
  description = "Enable automated vulnerability scanning"
  type        = bool
  default     = true
}

# Application Configuration
variable "container_registry" {
  description = "Container registry URL"
  type        = string
  default     = "ghcr.io"
}

variable "container_image_tag" {
  description = "Container image tag to deploy"
  type        = string
  default     = "latest"
}

variable "application_domains" {
  description = "List of application domains for SSL certificates"
  type        = list(string)
  default     = ["garhub.ae", "api.garhub.ae", "admin.garhub.ae"]
}

# Regional Configuration (for GCC expansion)
variable "enable_multi_region" {
  description = "Enable multi-region deployment"
  type        = bool
  default     = false
}

variable "secondary_regions" {
  description = "List of secondary AWS regions"
  type        = list(string)
  default     = []
}

# PCI-DSS Compliance
variable "pci_compliance_mode" {
  description = "Enable PCI-DSS compliance features"
  type        = bool
  default     = true
}

variable "payment_gateway_arns" {
  description = "ARNs of payment gateway resources"
  type        = list(string)
  sensitive   = true
  default     = []
}

# Developer Tools
variable "enable_developer_tools" {
  description = "Enable developer-friendly features"
  type        = bool
  default     = false
}

variable "debug_mode" {
  description = "Enable debug mode for troubleshooting"
  type        = bool
  default     = false
}

# Resource Tags
variable "additional_tags" {
  description = "Additional tags to apply to all resources"
  type        = map(string)
  default     = {
    Compliance = "PCI-DSS Level 1"
    Region     = "UAE"
    Industry   = "Automotive"
    DataCenter = "AWS"
  }
}

# Environment-specific overrides
locals {
  production_config = {
    min_replicas           = 3
    max_replicas           = 20
    instance_class         = "db.r6g.2xlarge"
    enable_auto_scaling    = true
    enable_monitoring      = true
    enable_alerting        = true
    backup_retention_days  = 35
    enable_cross_region_backup = true
    enable_vulnerability_scanning = true
  }

  staging_config = {
    min_replicas           = 2
    max_replicas           = 10
    instance_class         = "db.r6g.large"
    enable_auto_scaling    = true
    enable_monitoring      = true
    enable_alerting        = false
    backup_retention_days  = 14
    enable_cross_region_backup = false
    enable_vulnerability_scanning = true
  }

  development_config = {
    min_replicas           = 1
    max_replicas           = 3
    instance_class         = "db.r6g.large"
    enable_auto_scaling    = false
    enable_monitoring      = true
    enable_alerting        = false
    backup_retention_days  = 7
    enable_cross_region_backup = false
    enable_vulnerability_scanning = false
  }

  # Select configuration based on environment
  config = var.environment == "production" ? local.production_config : (
    var.environment == "staging" ? local.staging_config : local.development_config
  )
}