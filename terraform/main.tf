# GarHub Automotive Parts Marketplace - AWS Infrastructure
# Production-ready infrastructure with security, monitoring, and compliance

terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }

    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.20"
    }

    helm = {
      source  = "hashicorp/helm"
      version = "~> 2.10"
    }

    kubectl = {
      source  = "alekc/kubectl"
      version = "~> 2.0"
    }

    random = {
      source  = "hashicorp/random"
      version = "~> 3.5"
    }
  }

  # Remote state backend for team collaboration
  backend "s3" {
    bucket         = "garhub-terraform-state"
    key            = "production/terraform.tfstate"
    region         = "me-south-1"
    encrypt        = true
    dynamodb_table = "garhub-terraform-locks"
  }
}

# Provider configuration
provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "garhub-marketplace"
      Environment = var.environment
      ManagedBy   = "terraform"
      Team        = "platform-engineering"
    }
  }
}

# Kubernetes provider
provider "kubernetes" {
  host                   = module.eks.cluster_endpoint
  cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)
  token                  = data.aws_eks_cluster_auth.main.token
}

# Helm provider
provider "helm" {
  kubernetes {
    host                   = module.eks.cluster_endpoint
    cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)
    token                  = data.aws_eks_cluster_auth.main.token
  }
}

# Data sources
data "aws_eks_cluster_auth" "main" {
  name = module.eks.cluster_name
}

# Random resources for unique naming
resource "random_string" "suffix" {
  length  = 8
  special = false
  upper   = false
}

# VPC Module
module "vpc" {
  source = "./modules/vpc"

  environment = var.environment
  project     = var.project_name

  # CIDR blocks for high availability
  vpc_cidr = "10.0.0.0/16"

  # Three availability zones for high availability
  availability_zones = var.availability_zones

  # Public subnets for load balancers
  public_subnet_cidrs = [
    "10.0.1.0/24",
    "10.0.2.0/24",
    "10.0.3.0/24"
  ]

  # Private subnets for application tier
  private_subnet_cidrs = [
    "10.0.11.0/24",
    "10.0.12.0/24",
    "10.0.13.0/24"
  ]

  # Database subnets (isolated)
  database_subnet_cidrs = [
    "10.0.21.0/24",
    "10.0.22.0/24",
    "10.0.23.0/24"
  ]

  # NAT gateway for internet access from private subnets
  enable_nat_gateway = true
  single_nat_gateway = false

  tags = {
    Name = "${var.project_name}-${var.environment}-vpc"
  }
}

# EKS Kubernetes Cluster
module "eks" {
  source = "./modules/eks"

  cluster_name    = "${var.project_name}-${var.environment}-eks"
  cluster_version = "1.28"
  environment     = var.environment
  project         = var.project_name

  vpc_id          = module.vpc.vpc_id
  private_subnets = module.vpc.private_subnet_ids

  # Node groups for different workloads
  node_groups = {
    # General purpose applications
    general = {
      desired_capacity = var.environment == "production" ? 6 : 3
      max_capacity     = var.environment == "production" ? 20 : 10
      min_capacity     = var.environment == "production" ? 3 : 2
      instance_type    = "m6g.large"
      subnet_ids       = module.vpc.private_subnet_ids

      additional_tags = {
        NodeGroup = "general-purpose"
      }
    }

    # Memory optimized for analytics and search
    memory_optimized = {
      desired_capacity = var.environment == "production" ? 4 : 2
      max_capacity     = var.environment == "production" ? 10 : 4
      min_capacity     = var.environment == "production" ? 2 : 1
      instance_type    = "r6g.xlarge"
      subnet_ids       = module.vpc.private_subnet_ids

      additional_tags = {
        NodeGroup = "memory-optimized"
      }
    }

    # GPU instances for image processing (optional)
    gpu = {
      desired_capacity = var.environment == "production" ? 1 : 0
      max_capacity     = var.environment == "production" ? 4 : 2
      min_capacity     = 0
      instance_type    = "g5.xlarge"
      subnet_ids       = module.vpc.private_subnet_ids

      additional_tags = {
        NodeGroup = "gpu-workloads"
      }
    }
  }

  # Cluster access configuration
  cluster_access_entries = {
    admin = {
      kubernetes_groups = []
      principal_arn     = data.aws_caller_identity.current.arn
    }
  }

  tags = {
    Name = "${var.project_name}-${var.environment}-eks"
  }
}

# RDS PostgreSQL Database
module "rds" {
  source = "./modules/rds"

  environment = var.environment
  project     = var.project_name

  # Database configuration
  instance_class     = var.environment == "production" ? "db.r6g.2xlarge" : "db.r6g.large"
  allocated_storage  = var.environment == "production" ? 1000 : 100
  engine             = "postgres"
  engine_version     = "15.4"
  multi_az           = var.environment == "production"
  storage_type       = "gp3"
  storage_encrypted  = true

  # High availability
  db_subnet_group_name = module.vpc.database_subnet_group_name
  vpc_security_group_ids = [module.security.database_security_group_id]

  # Backup and maintenance
  backup_retention_period = var.environment == "production" ? 35 : 7
  backup_window          = "03:00-04:00"
  maintenance_window     = "sun:04:00-sun:06:00"

  # Database credentials
  db_name  = "garhub"
  username = var.db_username
  password = var.db_password

  # Read replicas for production
  read_replicas = var.environment == "production" ? 2 : 0

  tags = {
    Name = "${var.project_name}-${var.environment}-postgres"
  }
}

# ElastiCache Redis
module "redis" {
  source = "./modules/redis"

  environment = var.environment
  project     = var.project_name

  # Redis cluster configuration
  node_type           = var.environment == "production" ? "cache.r6g.large" : "cache.r6g.xlarge"
  num_cache_nodes     = var.environment == "production" ? 3 : 1
  subnet_group_name   = module.vpc.private_subnet_group_name
  security_group_ids  = [module.security.cache_security_group_id]

  # High availability
  automatic_failover_enabled = var.environment == "production"
  multi_az_enabled          = var.environment == "production"

  # Security
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  auth_token                 = var.redis_auth_token

  tags = {
    Name = "${var.project_name}-${var.environment}-redis"
  }
}

# OpenSearch (Elasticsearch) Cluster
module "opensearch" {
  source = "./modules/opensearch"

  environment = var.environment
  project     = var.project_name

  # OpenSearch configuration
  domain_name           = "${var.project_name}-${var.environment}-search"
  engine_version        = "OpenSearch_2.11"
  instance_type         = var.environment == "production" ? "m6g.xlarge.search" : "m6g.large.search"
  instance_count        = var.environment == "production" ? 6 : 3
  dedicated_master_enabled = var.environment == "production"
  dedicated_master_count = var.environment == "production" ? 3 : 0
  dedicated_master_type = var.environment == "production" ? "m6g.large.search" : ""

  # Storage configuration
  ebs_volume_size = var.environment == "production" ? 1000 : 200
  ebs_volume_type = "gp3"

  # Network configuration
  vpc_options {
    subnet_ids         = module.vpc.private_subnet_ids
    security_group_ids = [module.security.opensearch_security_group_id]
  }

  # Security
  encrypt_at_rest_enabled = true
  node_to_node_encryption_enabled = true

  # Access policies
  access_policies = jsonencode([
    {
      "Effect" : "Allow",
      "Principal" : {
        "AWS" : [
          module.eks.cluster_arn,
          data.aws_caller_identity.current.arn
        ]
      },
      "Action" : "es:*",
      "Resource" : "*"
    }
  ])

  tags = {
    Name = "${var.project_name}-${var.environment}-opensearch"
  }
}

# S3 Storage
module "storage" {
  source = "./modules/storage"

  environment = var.environment
  project     = var.project_name

  # Application storage buckets
  app_buckets = [
    "uploads",           # User uploaded files
    "static-assets",     # Static website assets
    "backups",          # Database backups
    "logs",             # Application logs
    "temp",             # Temporary files
    "exports",          # Data exports for B2B customers
    "images",           # Processed and optimized images
    "documents"         # Business documents
  ]

  # Bucket configurations
  bucket_configs = {
    "uploads" = {
      versioning = true
      lifecycle_rules = [
        {
          id     = "temp_uploads"
          enabled = true
          transition = [
            {
              days          = 30
              storage_class = "STANDARD_IA"
            },
            {
              days          = 90
              storage_class = "GLACIER"
            }
          ]
          expiration = {
            days = 365
          }
        }
      ]
    }

    "static-assets" = {
      versioning = true
      lifecycle_rules = [
        {
          id     = "static_assets_cdn"
          enabled = true
          transition = [
            {
              days          = 30
              storage_class = "STANDARD_IA"
            }
          ]
        }
      ]
    }

    "backups" = {
      versioning = true
      lifecycle_rules = [
        {
          id     = "database_backups"
          enabled = true
          transition = [
            {
              days          = 30
              storage_class = "STANDARD_IA"
            },
            {
              days          = 90
              storage_class = "GLACIER"
            },
            {
              days          = 365
              storage_class = "DEEP_ARCHIVE"
            }
          ]
        }
      ]
    }
  }

  tags = {
    Name = "${var.project_name}-${var.environment}-storage"
  }
}

# Security Module
module "security" {
  source = "./modules/security"

  environment = var.environment
  project     = var.project_name
  vpc_id      = module.vpc.vpc_id

  # VPC for security components
  private_subnet_ids = module.vpc.private_subnet_ids

  # Security group configurations
  allow_ssh_cidrs     = var.allow_ssh_cidrs
  allow_office_cidrs  = var.allow_office_cidrs

  tags = {
    Name = "${var.project_name}-${var.environment}-security"
  }
}

# Application Load Balancers
module "load_balancers" {
  source = "./modules/load_balancers"

  environment = var.environment
  project     = var.project_name

  vpc_id              = module.vpc.vpc_id
  public_subnet_ids   = module.vpc.public_subnet_ids
  security_group_id   = module.security.alb_security_group_id

  # SSL certificates
  ssl_certificate_arn = var.ssl_certificate_arn

  tags = {
    Name = "${var.project_name}-${var.environment}-alb"
  }
}

# CloudFront CDN
module "cdn" {
  source = "./modules/cdn"

  environment = var.environment
  project     = var.project_name

  # Origin configuration
  origin_domain_name = module.load_balancers.web_alb_dns_name
  origin_id          = "${var.project_name}-${var.environment}-origin"

  # SSL certificate
  ssl_certificate_arn = var.ssl_certificate_arn

  # Custom domain
  domain_name = var.environment == "production" ? "garhub.ae" : "staging.garhub.ae"

  tags = {
    Name = "${var.project_name}-${var.environment}-cdn"
  }
}

# Monitoring and Observability
module "monitoring" {
  source = "./modules/monitoring"

  environment = var.environment
  project     = var.project_name

  # EKS cluster details
  cluster_name = module.eks.cluster_name

  # Security
  security_group_id = module.security.monitoring_security_group_id

  tags = {
    Name = "${var.project_name}-${var.environment}-monitoring"
  }
}

# IAM Roles and Policies
module "iam" {
  source = "./modules/iam"

  environment = var.environment
  project     = var.project_name

  # OIDC provider for EKS
  oidc_provider_arn = module.eks.oidc_provider_arn

  tags = {
    Name = "${var.project_name}-${var.environment}-iam"
  }
}

# Kubernetes resources
module "kubernetes" {
  source = "./modules/kubernetes"

  depends_on = [
    module.eks,
    module.rds,
    module.redis,
    module.opensearch,
    module.iam
  ]

  environment = var.environment
  project     = var.project_name

  # Database connection details
  database_host = module.rds.database_host
  database_name = module.rds.database_name
  database_user = var.db_username
  database_password = var.db_password

  # Redis connection
  redis_host = module.redis.redis_host
  redis_port = module.redis.redis_port
  redis_auth_token = var.redis_auth_token

  # OpenSearch connection
  opensearch_endpoint = module.opensearch.opensearch_endpoint

  # S3 buckets
  s3_buckets = module.storage.bucket_names

  # Security
  aws_region = var.aws_region
  account_id = data.aws_caller_identity.current.account_id

  tags = {
    Name = "${var.project_name}-${var.environment}-kubernetes"
  }
}

# External DNS for automatic DNS management
module "external_dns" {
  source = "./modules/external_dns"

  environment = var.environment
  project     = var.project_name

  cluster_name = module.eks.cluster_name

  # DNS zone for automatic record management
  hosted_zone_id = var.hosted_zone_id

  tags = {
    Name = "${var.project_name}-${var.environment}-external-dns"
  }
}

# Cert-manager for SSL certificate automation
module "cert_manager" {
  source = "./modules/cert_manager"

  environment = var.environment
  project     = var.project_name

  cluster_name = module.eks.cluster_name

  # Let's Encrypt or Route53 email
  email_address = var.cert_manager_email

  tags = {
    Name = "${var.project_name}-${var.environment}-cert-manager"
  }
}

# Data source for current AWS account
data "aws_caller_identity" "current" {}

# Output values
output "cluster_endpoint" {
  description = "EKS cluster endpoint"
  value       = module.eks.cluster_endpoint
}

output "cluster_name" {
  description = "EKS cluster name"
  value       = module.eks.cluster_name
}

output "database_host" {
  description = "RDS database endpoint"
  value       = module.rds.database_host
  sensitive   = true
}

output "redis_host" {
  description = "ElastiCache Redis endpoint"
  value       = module.redis.redis_host
  sensitive   = true
}

output "opensearch_endpoint" {
  description = "OpenSearch domain endpoint"
  value       = module.opensearch.opensearch_endpoint
  sensitive   = true
}

output "load_balancer_dns" {
  description = "Application Load Balancer DNS name"
  value       = module.load_balancers.web_alb_dns_name
}

output "cdn_domain_name" {
  description = "CloudFront distribution domain name"
  value       = module.cdn.cdn_domain_name
}

output "s3_bucket_names" {
  description = "S3 bucket names"
  value       = module.storage.bucket_names
}

output "configure_kubectl" {
  description = "Command to configure kubectl"
  value       = "aws eks update-kubeconfig --region ${var.aws_region} --name ${module.eks.cluster_name}"
}