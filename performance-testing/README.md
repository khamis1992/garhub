# GarHub Performance Testing Suite

Comprehensive performance testing framework for the GarHub automotive parts marketplace B2B platform.

## Overview

This performance testing suite provides end-to-end performance validation for the GarHub marketplace, covering database performance, API response times, concurrent user capacity, and system scalability under various load conditions.

## Architecture

```
performance-testing/
├── config/                    # Test configuration files
│   └── test-config.json      # Main test configuration
├── tests/                     # Test scenarios and suites
│   ├── load/                 # Load testing scenarios
│   ├── concurrent/           # Concurrent user testing
│   ├── stress/               # Stress testing scenarios
│   ├── database/             # Database performance tests
│   ├── api/                  # API performance tests
│   ├── search/               # Search performance tests
│   └── bulk-operations/      # Bulk operation tests
├── scripts/                   # Utility scripts
│   ├── real-time-monitor.js  # Real-time monitoring
│   ├── generate-reports.js   # Report generation
│   └── setup-test-data.js    # Test data setup
└── reports/                   # Generated test reports
```

## Performance Requirements

### B2B Marketplace Targets
- **Concurrent Users**: 1,000+ simultaneous B2B users
- **Database Response**: <500ms for 95% of queries
- **API Response**: <200ms for 95% of authenticated endpoints
- **Search Performance**: <1s for complex parts search queries
- **Bulk Operations**: Handle 10,000+ record imports/exports
- **VIN Lookups**: <2s response time for compatibility checking
- **System Availability**: 99.9% uptime

### Load Testing Scenarios
1. **Normal Load**: 200 concurrent users, 50 req/s
2. **Peak Load**: 1,000 concurrent users, 200 req/s
3. **Stress Testing**: 2,000 concurrent users, 500 req/s
4. **Endurance Testing**: Sustained load for 8+ hours

## Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 12+
- Redis 6+
- Artillery.js (for load testing)
- Docker (optional, for test environment)

### Installation

1. Install dependencies:
```bash
cd performance-testing
npm install
```

2. Configure test environment:
```bash
cp config/test-config.json config/test-config.local.json
# Edit the configuration file with your environment details
```

3. Set up test database:
```bash
npm run setup:test-data
```

### Running Tests

#### Quick Performance Check
```bash
# Run all performance tests
npm run test:all

# Or run individual test suites
npm run test:database
npm run test:api
npm run test:performance
npm run test:concurrent
npm run test:bulk
npm run test:search
```

#### Load Testing with Artillery
```bash
# Basic load testing
npm run test:performance

# Concurrent user testing
npm run test:concurrent

# Stress testing
npm run test:stress
```

#### Real-time Monitoring
```bash
# Start real-time monitoring (in separate terminal)
npm run monitor

# Stop monitoring with Ctrl+C
```

#### Generate Reports
```bash
# Generate comprehensive performance report
npm run report
```

## Test Scenarios

### 1. Database Performance Tests

**Location**: `tests/database/performance-tests.js`

**Coverage**:
- Connection pool performance
- Query optimization validation
- Indexing effectiveness
- Multi-tenant performance isolation
- Bulk operation scalability

**Key Metrics**:
- Connection time: <100ms
- Query response time: <500ms (P95)
- Cache hit ratio: >95%
- Connection pool utilization: <80%

**Example Test**:
```bash
node tests/database/performance-tests.js
```

### 2. API Performance Tests

**Location**: `tests/api/api-performance-tests.js`

**Coverage**:
- Authentication endpoint performance
- Vehicle service VIN decoding
- Parts catalog search
- Order processing workflows
- Multi-service integration flows

**Key Metrics**:
- Authentication: <200ms (P95)
- VIN decoding: <2s
- Parts search: <1s
- Order processing: <500ms

**Example Test**:
```bash
node tests/api/api-performance-tests.js
```

### 3. Load Testing Scenarios

**Location**: `tests/load/load-testing.yml`

**Phases**:
- Warm up: 10 req/s for 1 minute
- Ramp up: 50 req/s for 2 minutes
- Sustained load: 200 req/s for 5 minutes
- Peak load: 500 req/s for 2 minutes
- Cool down: 10 req/s for 1 minute

**Scenarios**:
- Authentication Flow (30%)
- User Profile Operations (20%)
- Token Validation (25%)
- High Frequency API Calls (25%)

### 4. Concurrent User Testing

**Location**: `tests/concurrent/concurrent-users.yml`

**Simulation Types**:
- Dealer Session Simulation (40%)
- Bulk Operations Simulation (20%)
- Search Heavy Sessions (25%)
- Quick API Calls (15%)

**Peak Concurrency**: 1,000+ simultaneous users

### 5. Search Performance Tests

**Location**: `tests/search/search-performance-tests.js`

**Test Cases**:
- Simple text search
- Advanced filtered search
- Faceted search performance
- Auto-complete queries
- Search recommendations

**Performance Targets**:
- Simple search: <500ms
- Complex search: <1s
- Auto-complete: <200ms

## Configuration

### Main Configuration File: `config/test-config.json`

```json
{
  "environment": "development",
  "services": {
    "auth": {
      "baseUrl": "http://localhost:3001",
      "timeout": 5000
    }
  },
  "performanceTargets": {
    "api": {
      "responseTime95th": 200,
      "throughput": 1000,
      "errorRate": 0.01
    },
    "database": {
      "queryTime95th": 500,
      "connectionPoolUtilization": 0.8
    }
  }
}
```

### Environment Variables

```bash
# Service URLs
AUTH_SERVICE_URL=http://localhost:3001
VEHICLE_SERVICE_URL=http://localhost:3002
PARTS_SERVICE_URL=http://localhost:3003
SEARCH_SERVICE_URL=http://localhost:3004
BASE_URL=http://localhost:3001

# Database Configuration
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=garhub_performance_test
DATABASE_USER=postgres
DATABASE_PASSWORD=postgres

# Test Configuration
TEST_USERS=1000
TEST_PARTS=100000
TEST_VEHICLES=10000
```

## Monitoring and Reporting

### Real-time Monitoring

The monitoring script tracks:
- **System Metrics**: CPU, memory, disk usage
- **Database Metrics**: Connections, query performance, cache hit ratios
- **Redis Metrics**: Operations per second, memory usage, hit rates
- **Service Health**: Endpoint response times, availability

**Start Monitoring**:
```bash
node scripts/real-time-monitor.js
```

### Report Generation

Comprehensive reports include:
- Executive summary
- Performance grades and scores
- Bottleneck analysis
- Optimization recommendations
- Risk assessment
- Capacity planning insights

**Generate Report**:
```bash
node scripts/generate-reports.js
```

### Alert Thresholds

- **CPU Usage**: >80%
- **Memory Usage**: >85%
- **Disk Usage**: >90%
- **Response Time**: >2000ms
- **Error Rate**: >5%

## Test Data Management

### Setting up Test Data

```bash
# Generate comprehensive test dataset
npm run setup:test-data

# This creates:
# - 1,000 test users
# - 100,000 parts records
# - 10,000 vehicle records
# - 50,000 marketplace listings
# - 25,000 order records
```

### Data Scenarios

**User Types**:
- 80% Regular customers
- 20% Dealers/B2B users

**Product Categories**:
- Engine components
- Braking system
- Suspension
- Electrical
- Body parts
- Transmission

**Geographic Distribution**:
- UAE: 60%
- Saudi Arabia: 20%
- Other GCC: 20%

## Performance Optimization Checklist

### Database Optimization

- [ ] Query optimization with EXPLAIN ANALYZE
- [ ] Index coverage for all critical queries
- [ ] Connection pool tuning
- [ ] Read replica setup for read-heavy operations
- [ ] Partitioning for large tables
- [ ] Materialized views for complex analytics

### Application Optimization

- [ ] API response caching (Redis)
- [ ] Database query result caching
- [ ] Connection keep-alive optimization
- [ ] Compression for large responses
- [ ] CDN implementation for static assets
- [ ] Asynchronous processing for bulk operations

### Infrastructure Optimization

- [ ] Load balancer configuration
- [ ] Auto-scaling policies
- [ ] Container orchestration optimization
- [ ] Network latency optimization
- [ ] SSL/TLS optimization
- [ ] Monitoring and alerting setup

## Troubleshooting

### Common Issues

1. **Database Connection Errors**
   ```bash
   # Check connection pool settings
   # Verify database is running
   # Check network connectivity
   ```

2. **High Response Times**
   ```bash
   # Run database performance tests
   # Check slow query logs
   # Monitor resource utilization
   ```

3. **Memory Issues**
   ```bash
   # Monitor heap usage
   # Check for memory leaks
   # Verify garbage collection settings
   ```

### Performance Debugging

1. **Database Debugging**:
   ```sql
   -- Check slow queries
   SELECT query, mean_exec_time, calls
   FROM pg_stat_statements
   ORDER BY mean_exec_time DESC
   LIMIT 10;

   -- Check index usage
   SELECT schemaname, tablename, attname, n_distinct, correlation
   FROM pg_stats
   WHERE tablename = 'parts';
   ```

2. **Application Debugging**:
   ```bash
   # Enable Node.js profiling
   node --prof app.js

   # Generate flame graph
   node --prof-process isolate-*.log > processed.txt
   ```

## Best Practices

### Test Execution

1. **Baseline Establishment**: Always establish a performance baseline before optimizations
2. **Consistent Environment**: Use consistent test environments for comparable results
3. **Multiple Runs**: Execute tests multiple times and average results
4. **Gradual Load Increase**: Increase load gradually to identify breaking points
5. **Monitoring During Tests**: Always monitor system resources during test execution

### Performance Monitoring

1. **Continuous Monitoring**: Set up continuous performance monitoring in production
2. **Alerting**: Configure alerts for performance degradation
3. **Baseline Comparison**: Compare current performance against established baselines
4. **Trend Analysis**: Monitor performance trends over time
5. **Capacity Planning**: Use performance data for capacity planning

### Test Data Management

1. **Realistic Data**: Use realistic test data that mirrors production scenarios
2. **Data Privacy**: Ensure test data doesn't contain sensitive information
3. **Data Volume**: Test with production-like data volumes
4. **Data Variation**: Use varied test data to test different scenarios

## Integration with CI/CD

### GitHub Actions Example

```yaml
name: Performance Tests
on: [push, pull_request]

jobs:
  performance-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
        with:
          node-version: '18'

      - name: Install dependencies
        run: |
          cd performance-testing
          npm install

      - name: Run database performance tests
        run: |
          cd performance-testing
          npm run test:database

      - name: Run API performance tests
        run: |
          cd performance-testing
          npm run test:api

      - name: Generate performance report
        run: |
          cd performance-testing
          npm run report

      - name: Upload performance reports
        uses: actions/upload-artifact@v2
        with:
          name: performance-reports
          path: performance-testing/reports/
```

## Performance Score Calculation

The performance score is calculated based on:

- **Response Time Performance (30%)**: P95 response times vs targets
- **Throughput Performance (25%)**: Requests per second vs targets
- **Error Rate (20%)**: Percentage of failed requests
- **Resource Utilization (15%)**: CPU, memory, database efficiency
- **Scalability (10%)**: Performance under increasing load

**Grade Scale**:
- A (90-100): Excellent performance
- B (80-89): Good performance
- C (70-79): Acceptable performance
- D (60-69): Needs improvement
- F (0-59): Critical issues

## Support and Maintenance

### Regular Maintenance Tasks

1. **Weekly**: Run baseline performance tests
2. **Monthly**: Review performance trends and capacity needs
3. **Quarterly**: Comprehensive performance review and optimization
4. **Annually**: Architecture performance review and scalability planning

### Performance Regression Testing

- Run performance tests with every major release
- Compare results against established baselines
- Flag any performance regressions for immediate attention
- Document performance improvements and degradations

### Contact and Support

For performance testing issues or questions:
- Create an issue in the project repository
- Include performance test results and system specifications
- Provide detailed steps to reproduce any issues
- Include system logs and monitoring data