const axios = require('axios');
const { performance } = require('perf_hooks');
const winston = require('winston');
const config = require('../../config/test-config.json');

// Logger setup
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'reports/api-performance.log' }),
    new winston.transports.Console()
  ]
});

class APIPerformanceTests {
  constructor() {
    this.services = {
      auth: axios.create({
        baseURL: config.services.auth.baseUrl,
        timeout: config.services.auth.timeout
      }),
      vehicle: axios.create({
        baseURL: config.services.vehicle.baseUrl,
        timeout: config.services.vehicle.timeout
      }),
      parts: axios.create({
        baseURL: config.services.parts.baseUrl,
        timeout: config.services.parts.timeout
      }),
      search: axios.create({
        baseURL: config.services.search.baseUrl,
        timeout: config.services.search.timeout
      })
    };

    this.authTokens = new Map();
    this.testData = {
      users: [],
      parts: [],
      vehicles: [],
      orders: []
    };

    this.results = {
      authTests: [],
      vehicleTests: [],
      partsTests: [],
      searchTests: [],
      integrationTests: [],
      loadTests: []
    };

    this.targets = config.performanceTargets.api;
  }

  async runAllTests() {
    logger.info('Starting API performance tests');

    try {
      await this.setupTestData();
      await this.testAuthenticationEndpoints();
      await this.testVehicleService();
      await this.testPartsService();
      await this.testSearchService();
      await this.testIntegrationFlows();
      await this.testUnderLoad();

      this.generateReport();
    } catch (error) {
      logger.error('API performance tests failed', { error: error.message });
    }
  }

  async setupTestData() {
    logger.info('Setting up test data...');

    // Create test users
    for (let i = 0; i < 100; i++) {
      const userData = {
        email: `testuser${i}@example.com`,
        password: 'TestPassword123!',
        firstName: `Test${i}`,
        lastName: `User${i}`,
        companyName: `Test Company ${i}`,
        phone: `+97150${Math.floor(Math.random() * 10000000).toString().padStart(8, '0')}`,
        role: i % 10 === 0 ? 'dealer' : 'customer'
      };

      this.testData.users.push(userData);
    }

    logger.info('Test data setup complete');
  }

  async testAuthenticationEndpoints() {
    logger.info('Testing authentication endpoints...');

    await this.testUserRegistration();
    await this.testUserLogin();
    await this.testTokenValidation();
    await this.testTokenRefresh();
    await this.testProfileOperations();
    await this.testLogout();
  }

  async testUserRegistration() {
    const iterations = 50;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      const userData = this.testData.users[i % this.testData.users.length];

      try {
        const start = performance.now();
        const response = await this.services.auth.post('/api/v1/auth/register', userData);
        const end = performance.now();

        if (response.data.success) {
          const token = response.data.data.token;
          this.authTokens.set(userData.email, token);

          times.push({
            iteration: i,
            responseTime: end - start,
            statusCode: response.status,
            success: true
          });
        }
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('User Registration', times, this.results.authTests);
  }

  async testUserLogin() {
    const iterations = 200;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      const userData = this.testData.users[i % this.testData.users.length];
      const loginData = {
        email: userData.email,
        password: userData.password
      };

      try {
        const start = performance.now();
        const response = await this.services.auth.post('/api/v1/auth/login', loginData);
        const end = performance.now();

        if (response.data.success) {
          const token = response.data.data.token;
          this.authTokens.set(userData.email, token);

          times.push({
            iteration: i,
            responseTime: end - start,
            statusCode: response.status,
            success: true
          });
        }
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('User Login', times, this.results.authTests);
  }

  async testTokenValidation() {
    const tokens = Array.from(this.authTokens.values()).slice(0, 50);
    const times = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];

      try {
        const start = performance.now();
        const response = await this.services.auth.get('/api/v1/auth/validate', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          statusCode: response.status,
          success: true
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Token Validation', times, this.results.authTests);
  }

  async testTokenRefresh() {
    const tokens = Array.from(this.authTokens.entries()).slice(0, 30);
    const times = [];

    for (let i = 0; i < tokens.length; i++) {
      const [email, token] = tokens[i];

      try {
        const start = performance.now();
        const response = await this.services.auth.post('/api/v1/auth/refresh', {}, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const end = performance.now();

        if (response.data.success) {
          const newToken = response.data.data.token;
          this.authTokens.set(email, newToken);
        }

        times.push({
          iteration: i,
          responseTime: end - start,
          statusCode: response.status,
          success: response.data.success
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Token Refresh', times, this.results.authTests);
  }

  async testProfileOperations() {
    const tokens = Array.from(this.authTokens.values()).slice(0, 40);
    const times = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];

      try {
        // Get profile
        const start = performance.now();
        const getResponse = await this.services.auth.get('/api/v1/auth/me', {
          headers: { Authorization: `Bearer ${token}` }
        });

        // Update profile
        const updateData = {
          firstName: `Updated${i}`,
          lastName: `User${i}`,
          phone: `+97150${Math.floor(Math.random() * 10000000).toString().padStart(8, '0')}`
        };

        const updateResponse = await this.services.auth.put('/api/v1/auth/profile', updateData, {
          headers: { Authorization: `Bearer ${token}` }
        });

        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          statusCode: Math.max(getResponse.status, updateResponse.status),
          success: getResponse.status === 200 && updateResponse.status === 200
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Profile Operations', times, this.results.authTests);
  }

  async testVehicleService() {
    logger.info('Testing vehicle service endpoints...');

    await this.testVINDecoding();
    await this.testVehicleCompatibility();
    await this.testVehicleSearch();
  }

  async testVINDecoding() {
    const testVINs = [
      '1HGCM82633A004352',
      '2FTRX18W1XCA12345',
      '5NPEB4AC9BH123456',
      'JH4KA8260MC000000',
      '1FTSW21R14EB12345'
    ];

    const iterations = testVINs.length * 10; // Test each VIN 10 times
    const times = [];

    for (let i = 0; i < iterations; i++) {
      const vin = testVINs[i % testVINs.length];

      try {
        const start = performance.now();
        const response = await this.services.vehicle.post('/api/v1/vehicles/vin-decode', { vin });
        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          statusCode: response.status,
          success: response.data.success
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('VIN Decoding', times, this.results.vehicleTests);
  }

  async testVehicleCompatibility() {
    // Test compatibility lookups for different parts
    const partIds = [1, 2, 3, 4, 5];
    const iterations = partIds.length * 8;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      const partId = partIds[i % partIds.length];

      try {
        const start = performance.now();
        const response = await this.services.vehicle.get(`/api/v1/vehicles/compatibility/${partId}`);
        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          statusCode: response.status,
          success: response.data.success
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Vehicle Compatibility', times, this.results.vehicleTests);
  }

  async testVehicleSearch() {
    const searchQueries = [
      { make: 'Toyota', model: 'Camry' },
      { make: 'Honda', model: 'Civic' },
      { year: 2020, make: 'Ford' },
      { category: 'SUV' },
      { make: 'BMW', model: 'X5', year: 2021 }
    ];

    const iterations = searchQueries.length * 6;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      const query = searchQueries[i % searchQueries.length];

      try {
        const start = performance.now();
        const response = await this.services.vehicle.get('/api/v1/vehicles/search', { params: query });
        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          statusCode: response.status,
          success: response.data.success
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Vehicle Search', times, this.results.vehicleTests);
  }

  async testPartsService() {
    logger.info('Testing parts service endpoints...');

    await this.testPartsSearch();
    await this.testPartsDetails();
    await this.testPartsCategories();
  }

  async testPartsSearch() {
    const searchQueries = [
      { query: 'oil filter', limit: 20 },
      { query: 'brake pads', category: 1, limit: 25 },
      { query: 'spark plug', brand: 1, limit: 15 },
      { category: 2, priceRange: { min: 50, max: 500 }, limit: 30 },
      { query: 'air filter', make: 'Toyota', limit: 20 }
    ];

    const iterations = searchQueries.length * 10;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      const query = searchQueries[i % searchQueries.length];

      try {
        const start = performance.now();
        const response = await this.services.parts.get('/api/v1/parts/search', { params: query });
        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          statusCode: response.status,
          success: response.data.success
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Parts Search', times, this.results.partsTests);
  }

  async testPartsDetails() {
    const partIds = [1, 2, 3, 4, 5, 10, 15, 20, 25, 30];
    const iterations = partIds.length * 5;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      const partId = partIds[i % partIds.length];

      try {
        const start = performance.now();
        const response = await this.services.parts.get(`/api/v1/parts/${partId}`);
        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          statusCode: response.status,
          success: response.data.success
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Parts Details', times, this.results.partsTests);
  }

  async testPartsCategories() {
    const iterations = 30;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      try {
        const start = performance.now();
        const response = await this.services.parts.get('/api/v1/parts/categories');
        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          statusCode: response.status,
          success: response.data.success
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Parts Categories', times, this.results.partsTests);
  }

  async testSearchService() {
    logger.info('Testing search service endpoints...');

    await this.testAdvancedSearch();
    await this.testAutoComplete();
    await this.testRecommendations();
  }

  async testAdvancedSearch() {
    const searchQueries = [
      { q: 'toyota camry brake pads', filters: { inStock: true, priceRange: [50, 200] } },
      { q: 'honda civic oil filter', filters: { brand: ['Bosch', 'Mann-Filter'] } },
      { q: 'bmw x5 spark plugs', filters: { category: 'Ignition', year: [2018, 2019, 2020] } },
      { q: 'ford f150 air filter', filters: { compatible: true, rating: 4 } },
      { q: 'mercedes benz brake rotors', filters: { inStock: true, featured: true } }
    ];

    const iterations = searchQueries.length * 8;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      const query = searchQueries[i % searchQueries.length];

      try {
        const start = performance.now();
        const response = await this.services.search.post('/api/v1/search/advanced', query);
        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          statusCode: response.status,
          success: response.data.success
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Advanced Search', times, this.results.searchTests);
  }

  async testAutoComplete() {
    const queries = ['oil', 'brake', 'filter', 'toyota', 'honda', 'bmw', 'spark', 'air', 'pads', 'plug'];
    const iterations = queries.length * 10;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      const query = queries[i % queries.length];

      try {
        const start = performance.now();
        const response = await this.services.search.get('/api/v1/search/autocomplete', {
          params: { q: query, limit: 10 }
        });
        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          statusCode: response.status,
          success: response.data.success
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('AutoComplete', times, this.results.searchTests);
  }

  async testRecommendations() {
    const partIds = [1, 2, 3, 4, 5];
    const iterations = partIds.length * 6;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      const partId = partIds[i % partIds.length];

      try {
        const start = performance.now();
        const response = await this.services.search.get(`/api/v1/search/recommendations/${partId}`, {
          params: { limit: 5 }
        });
        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          statusCode: response.status,
          success: response.data.success
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: error.response ? 0 : performance.now() - start,
          statusCode: error.response?.status || 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Recommendations', times, this.results.searchTests);
  }

  async testIntegrationFlows() {
    logger.info('Testing integration flows...');

    await this.testDealerWorkflow();
    await this.testCustomerSearchFlow();
    await this.testBulkOperationsFlow();
  }

  async testDealerWorkflow() {
    const iterations = 20;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      try {
        const token = Array.from(this.authTokens.values())[i % this.authTokens.size];
        const start = performance.now();

        // 1. Get dealer's inventory
        await this.services.parts.get('/api/v1/inventory/my-listings', {
          headers: { Authorization: `Bearer ${token}` }
        });

        // 2. Add new listing
        await this.services.parts.post('/api/v1/inventory/listings', {
          partId: 1,
          quantity: 10,
          basePrice: 99.99,
          condition: 'new'
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });

        // 3. Search for parts to add
        await this.services.parts.get('/api/v1/parts/search', {
          params: { query: 'oil filter', limit: 10 }
        });

        // 4. Get recent orders
        await this.services.auth.get('/api/v1/orders/recent', {
          headers: { Authorization: `Bearer ${token}` }
        });

        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          success: true
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Dealer Workflow', times, this.results.integrationTests);
  }

  async testCustomerSearchFlow() {
    const iterations = 30;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      try {
        const token = Array.from(this.authTokens.values())[i % this.authTokens.size];
        const start = performance.now();

        // 1. Search for parts
        await this.services.search.post('/api/v1/search/advanced', {
          q: 'toyota camry',
          filters: { inStock: true }
        });

        // 2. Get part details
        await this.services.parts.get('/api/v1/parts/1');

        // 3. Check compatibility
        await this.services.vehicle.get('/api/v1/vehicles/compatibility/1', {
          params: { vin: '1HGCM82633A004352' }
        });

        // 4. Get seller information
        await this.services.auth.get('/api/v1/sellers/1');

        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          success: true
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Customer Search Flow', times, this.results.integrationTests);
  }

  async testBulkOperationsFlow() {
    const iterations = 10;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      try {
        const token = Array.from(this.authTokens.values())[i % this.authTokens.size];
        const start = performance.now();

        // 1. Start bulk import
        const importResponse = await this.services.parts.post('/api/v1/inventory/bulk-import', {
          format: 'csv',
          data: this.generateBulkCSVData(100)
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });

        // 2. Check import status
        const jobId = importResponse.data.data.jobId;
        await this.services.parts.get(`/api/v1/inventory/import-status/${jobId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        // 3. Export inventory
        await this.services.parts.post('/api/v1/inventory/export', {
          format: 'csv',
          filters: { status: 'active' }
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });

        const end = performance.now();

        times.push({
          iteration: i,
          responseTime: end - start,
          success: true
        });
      } catch (error) {
        times.push({
          iteration: i,
          responseTime: 0,
          success: false,
          error: error.message
        });
      }
    }

    this.analyzeResults('Bulk Operations Flow', times, this.results.integrationTests);
  }

  async testUnderLoad() {
    logger.info('Testing APIs under load...');

    const loadLevels = [
      { name: 'Low Load', requests: 50, concurrency: 5 },
      { name: 'Medium Load', requests: 200, concurrency: 20 },
      { name: 'High Load', requests: 500, concurrency: 50 },
      { name: 'Peak Load', requests: 1000, concurrency: 100 }
    ];

    for (const loadLevel of loadLevels) {
      await this.testLoadLevel(loadLevel);
    }
  }

  async testLoadLevel(loadLevel) {
    const promises = [];
    const startTime = performance.now();

    for (let i = 0; i < loadLevel.requests; i++) {
      promises.push(this.runLoadTestRequest(i));
    }

    // Execute requests in batches based on concurrency
    const results = [];
    for (let i = 0; i < promises.length; i += loadLevel.concurrency) {
      const batch = promises.slice(i, i + loadLevel.concurrency);
      const batchResults = await Promise.all(batch);
      results.push(...batchResults);
    }

    const endTime = performance.now();
    const totalTime = endTime - startTime;

    const successCount = results.filter(r => r.success).length;
    const avgResponseTime = results.reduce((sum, r) => sum + r.responseTime, 0) / results.length;
    const throughput = loadLevel.requests / (totalTime / 1000);

    this.results.loadTests.push({
      loadLevel: loadLevel.name,
      totalRequests: loadLevel.requests,
      concurrency: loadLevel.concurrency,
      totalTime: totalTime,
      successfulRequests: successCount,
      failedRequests: loadLevel.requests - successCount,
      averageResponseTime: avgResponseTime,
      throughput: throughput,
      passed: successCount >= loadLevel.requests * 0.99 && avgResponseTime < 1000
    });

    logger.info(`Load test "${loadLevel.name}": ${throughput.toFixed(2)} req/s, Success rate: ${(successCount / loadLevel.requests * 100).toFixed(1)}%`);
  }

  async runLoadTestRequest(requestId) {
    const endpoints = [
      () => this.services.auth.get('/health'),
      () => this.services.parts.get('/api/v1/parts/categories'),
      () => this.services.search.get('/api/v1/search/autocomplete', { params: { q: 'oil' } })
    ];

    try {
      const start = performance.now();
      const response = await endpoints[requestId % endpoints.length]();
      const end = performance.now();

      return {
        requestId: requestId,
        responseTime: end - start,
        success: response.status < 400
      };
    } catch (error) {
      return {
        requestId: requestId,
        responseTime: 0,
        success: false,
        error: error.message
      };
    }
  }

  analyzeResults(testName, results, targetArray) {
    const successfulResults = results.filter(r => r.success);
    const responseTimes = successfulResults.map(r => r.responseTime);

    const stats = {
      testName: testName,
      totalRequests: results.length,
      successfulRequests: successfulResults.length,
      failedRequests: results.length - successfulResults.length,
      successRate: (successfulResults.length / results.length) * 100,
      averageResponseTime: responseTimes.length > 0 ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0,
      p95ResponseTime: this.calculatePercentile(responseTimes, 95),
      p99ResponseTime: this.calculatePercentile(responseTimes, 99),
      passed: false
    };

    stats.passed = stats.successRate >= 99 && stats.p95ResponseTime <= this.targets.responseTime95th;

    targetArray.push(stats);

    logger.info(`${testName}: ${stats.averageResponseTime.toFixed(2)}ms avg, ${stats.successRate.toFixed(1)}% success, P95: ${stats.p95ResponseTime.toFixed(2)}ms`);
  }

  calculatePercentile(values, percentile) {
    if (values.length === 0) return 0;
    const sorted = values.sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index];
  }

  generateBulkCSVData(recordCount) {
    const headers = 'part_id,quantity,base_price,condition,description\n';
    const rows = [];

    for (let i = 1; i <= recordCount; i++) {
      const row = `${i % 100 + 1},${Math.floor(Math.random() * 100) + 1},${(Math.random() * 500 + 10).toFixed(2)},new,"Test part ${i}"`;
      rows.push(row);
    }

    return headers + rows.join('\n');
  }

  generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalTests: 0,
        passedTests: 0,
        failedTests: 0,
        overallStatus: 'PASS'
      },
      results: this.results,
      recommendations: this.generateRecommendations(),
      targets: this.targets
    };

    // Count tests
    Object.values(this.results).forEach(testGroup => {
      testGroup.forEach(test => {
        report.summary.totalTests++;
        if (test.passed) {
          report.summary.passedTests++;
        } else {
          report.summary.failedTests++;
          report.summary.overallStatus = 'FAIL';
        }
      });
    });

    // Save report
    const fs = require('fs');
    const reportPath = `reports/api-performance-${Date.now()}.json`;
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    logger.info(`API performance report generated: ${reportPath}`);
    logger.info(`Overall status: ${report.summary.overallStatus} (${report.summary.passedTests}/${report.summary.totalTests} tests passed)`);

    return report;
  }

  generateRecommendations() {
    const recommendations = [];

    // Analyze authentication performance
    const authTests = this.results.authTests;
    const loginTest = authTests.find(t => t.testName === 'User Login');
    if (loginTest && !loginTest.passed) {
      recommendations.push({
        priority: 'HIGH',
        category: 'Authentication',
        issue: 'Login endpoint exceeds performance targets',
        recommendation: 'Implement JWT token caching and optimize database queries'
      });
    }

    // Analyze search performance
    const searchTests = this.results.searchTests;
    const advancedSearchTest = searchTests.find(t => t.testName === 'Advanced Search');
    if (advancedSearchTest && !advancedSearchTest.passed) {
      recommendations.push({
        priority: 'HIGH',
        category: 'Search',
        issue: 'Advanced search exceeds 1s response time',
        recommendation: 'Implement search result caching and optimize Elasticsearch queries'
      });
    }

    // Analyze load test results
    const loadTests = this.results.loadTests;
    const peakLoadTest = loadTests.find(t => t.loadLevel === 'Peak Load');
    if (peakLoadTest && !peakLoadTest.passed) {
      recommendations.push({
        priority: 'CRITICAL',
        category: 'Scalability',
        issue: 'System cannot handle peak load effectively',
        recommendation: 'Implement horizontal scaling and load balancing'
      });
    }

    return recommendations;
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  const tests = new APIPerformanceTests();
  tests.runAllTests().catch(console.error);
}

module.exports = APIPerformanceTests;