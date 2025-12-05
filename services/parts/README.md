# GarHub Parts Service

A comprehensive microservice for managing automotive parts in the GarHub B2B marketplace. This service handles parts inventory, search, compatibility checking, image management, and bulk operations with full support for Arabic and English languages.

## 🚀 Features

### Core Functionality
- **Parts Management**: Full CRUD operations for automotive parts
- **Multi-language Support**: Native Arabic/English support for all content
- **Advanced Search**: Elasticsearch-powered search with filters and facets
- **Vehicle Compatibility**: Intelligent compatibility checking and matching
- **Image Management**: Upload, process, and manage part images with thumbnails
- **Bulk Operations**: Mass import/export, inventory updates, and price management
- **Multi-tenant**: Complete data isolation between dealers

### Technical Features
- **TypeScript**: Full type safety throughout the codebase
- **PostgreSQL**: Robust relational database with advanced querying
- **Redis**: High-performance caching and session management
- **Elasticsearch**: Advanced search and analytics capabilities
- **Docker**: Containerized deployment with health checks
- **Monitoring**: Prometheus metrics and Grafana dashboards

## 📋 Requirements

### System Requirements
- Node.js 18+
- PostgreSQL 15+
- Redis 7+
- Elasticsearch 8+
- Docker & Docker Compose (optional)

### Development Requirements
- TypeScript 5+
- npm or yarn
- Git

## 🛠️ Installation

### Local Development

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd services/parts
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Set up the database**
   ```bash
   # Create database and run migrations
   npm run db:migrate
   npm run db:seed
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

### Docker Deployment

1. **Using Docker Compose**
   ```bash
   # Build and start all services
   docker-compose up -d

   # View logs
   docker-compose logs -f parts-service

   # Stop services
   docker-compose down
   ```

2. **Production Build**
   ```bash
   # Build Docker image
   docker build -t garhub/parts-service .

   # Run container
   docker run -p 3004:3004 --env-file .env garhub/parts-service
   ```

## 🏗️ Architecture

### Service Structure
```
src/
├── config/           # Configuration and database setup
├── controllers/      # HTTP request handlers
├── models/          # Data models and database operations
├── routes/          # API route definitions
├── services/        # Business logic and services
├── utils/           # Utility functions and validation
├── app.ts           # Express application setup
└── index.ts         # Application entry point
```

### Data Models
- **Parts**: Core parts information with multilingual support
- **Categories**: Hierarchical parts categorization
- **Brands**: Parts manufacturers and brand information
- **Compatibility**: Vehicle compatibility matrix
- **Images**: Part image management with processing

### Services Layer
- **PartsService**: Core parts business logic
- **ImageService**: Image upload, processing, and management
- **CompatibilityService**: Vehicle compatibility checking
- **BulkOperationsService**: Mass data operations

## 📚 API Documentation

### Authentication
The service uses JWT-based authentication. Include the token in the `Authorization` header:
```
Authorization: Bearer <your-jwt-token>
```

### Core Endpoints

#### Parts Management
```http
GET    /api/parts                    # Search parts
GET    /api/parts/featured           # Get featured parts
GET    /api/parts/:id                # Get part by ID
POST   /api/parts                    # Create new part
PUT    /api/parts/:id                # Update part
DELETE /api/parts/:id                # Delete part
```

#### Search and Filtering
```http
GET /api/parts/search?q=engine&categoryId=uuid&brandId=uuid&condition=new&page=1&limit=20
```

#### Images
```http
POST   /api/parts/:id/images         # Upload part image
GET    /api/parts/:id/images         # Get part images
DELETE /api/parts/images/:imageId    # Delete image
```

#### Compatibility
```http
POST   /api/parts/compatibility/check      # Check compatibility
GET    /api/parts/compatibility/vehicle/:id # Get compatible parts
```

#### Bulk Operations
```http
POST   /api/bulk/import              # Bulk import
POST   /api/bulk/inventory/update   # Update inventory
POST   /api/bulk/pricing/update      # Update prices
POST   /api/bulk/export              # Export data
```

### Response Format
All responses follow a consistent format:
```json
{
  "success": true,
  "data": { ... },
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description"
  },
  "meta": {
    "timestamp": "2023-12-01T12:00:00.000Z",
    "requestId": "req-uuid",
    "pagination": { ... }
  }
}
```

## 🔧 Configuration

### Environment Variables
Key environment variables for configuration:

```bash
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=garhub_dev
DB_USER=garhub
DB_PASSWORD=your_password

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your_redis_password

# Service
PORT=3004
NODE_ENV=development
JWT_SECRET=your_jwt_secret

# File Storage
IMAGE_UPLOAD_PATH=./uploads/images
MAX_IMAGE_SIZE=10485760

# Elasticsearch
ELASTICSEARCH_NODES=http://localhost:9200
```

### Configuration Files
- `tsconfig.json` - TypeScript configuration
- `docker-compose.yml` - Container orchestration
- `Dockerfile` - Container build instructions
- `.env.example` - Environment variable template

## 🧪 Testing

### Run Tests
```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch

# Run integration tests
npm run test:integration
```

### Test Structure
```
tests/
├── unit/            # Unit tests for individual functions
├── integration/     # Integration tests for endpoints
├── fixtures/        # Test data and fixtures
└── helpers/         # Test utilities and helpers
```

## 📊 Monitoring

### Health Checks
```bash
# Service health
curl http://localhost:3004/health

# Database health
curl http://localhost:3004/health/database
```

### Metrics
The service exposes Prometheus metrics on port 9094:
- HTTP request metrics
- Database connection metrics
- Cache hit/miss ratios
- Error rates and response times

### Logging
- Structured JSON logging
- Request/response logging
- Error tracking and reporting
- Performance monitoring

## 🌍 Internationalization

### Supported Languages
- English (en)
- Arabic (ar)

### Multilingual Fields
All text fields support both languages:
- `name` / `nameAr`
- `description` / `descriptionAr`
- `fitmentNotes` / `fitmentNotesAr`
- `altText` / `altTextAr`

### Language Detection
Automatic language detection based on:
- Request headers
- User preferences
- Content analysis

## 🔒 Security

### Authentication & Authorization
- JWT-based authentication
- Role-based access control
- Multi-tenant data isolation
- API rate limiting

### Data Protection
- Input validation and sanitization
- SQL injection prevention
- XSS protection
- CORS configuration
- Secure file uploads

### Security Headers
- Helmet.js for security headers
- Content Security Policy
- X-Frame-Options
- X-Content-Type-Options

## 🚀 Deployment

### Production Deployment

1. **Build the application**
   ```bash
   npm run build
   ```

2. **Environment setup**
   - Configure production database
   - Set up Redis cluster
   - Configure Elasticsearch
   - Set up load balancer

3. **Deploy with Docker**
   ```bash
   docker-compose -f docker-compose.prod.yml up -d
   ```

### CI/CD Pipeline
- Automated testing
- Security scanning
- Performance testing
- Blue-green deployment
- Rollback capabilities

## 📈 Performance

### Optimization
- Database query optimization
- Redis caching strategies
- Image compression and CDN
- Elasticsearch query optimization
- Connection pooling

### Benchmarks
- <500ms average response time
- 1000+ concurrent requests
- <100ms search queries
- 99.9% uptime SLA

## 🤝 Contributing

### Development Workflow
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

### Code Standards
- TypeScript strict mode
- ESLint configuration
- Prettier formatting
- Conventional commits
- Comprehensive test coverage

### Documentation
- Inline code documentation
- API documentation
- Architecture diagrams
- Deployment guides

## 🐛 Troubleshooting

### Common Issues

**Database Connection Failed**
```bash
# Check database status
docker-compose logs postgres

# Test connection
psql -h localhost -U garhub -d garhub_dev
```

**High Memory Usage**
```bash
# Monitor memory usage
docker stats parts-service

# Check heap dump
node --inspect dist/index.js
```

**Search Not Working**
```bash
# Check Elasticsearch
curl http://localhost:9200/_cluster/health

# Rebuild search index
npm run search:reindex
```

### Debug Mode
Enable debug logging:
```bash
DEBUG=parts-service:* npm run dev
```

## 📞 Support

### Documentation
- [API Documentation](https://docs.garhub.com/api/parts)
- [Architecture Guide](https://docs.garhub.com/architecture/parts)
- [Deployment Guide](https://docs.garhub.com/deployment/parts)

### Support Channels
- GitHub Issues: Report bugs and feature requests
- Slack Channel: #parts-service
- Email: parts-service@garhub.com

### Release Notes
Check [CHANGELOG.md](./CHANGELOG.md) for version history and release notes.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](./LICENSE) file for details.

---

**Built with ❤️ for the GarHub automotive parts marketplace**