#!/usr/bin/env node

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const winston = require('winston');
const PerformanceReportGenerator = require('./scripts/generate-reports');
const RealTimeMonitor = require('./scripts/real-time-monitor');

// Logger setup
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.colorize(),
    winston.format.simple()
  ),
  transports: [
    new winston.transports.File({ filename: 'reports/test-execution.log' }),
    new winston.transports.Console()
  ]
});

class PerformanceTestRunner {
  constructor() {
    this.config = {
      reportsDirectory: './reports',
      testTimeout: 30 * 60 * 1000, // 30 minutes
      parallelTests: false,
      monitoringEnabled: true,
      generateReports: true
    };

    this.testSuites = [
      { name: 'Database Performance', command: 'node', args: ['tests/database/performance-tests.js'], file: 'database-performance.json' },
      { name: 'API Performance', command: 'node', args: ['tests/api/api-performance-tests.js'], file: 'api-performance.json' },
      { name: 'Load Testing', command: 'artillery', args: ['run', 'tests/load/load-testing.yml'], file: 'load-testing.json' },
      { name: 'Concurrent Users', command: 'artillery', args: ['run', 'tests/concurrent/concurrent-users.yml'], file: 'concurrent-users.json' },
      { name: 'Search Performance', command: 'node', args: ['tests/search/search-performance-tests.js'], file: 'search-performance.json' },
      { name: 'Bulk Operations', command: 'node', args: ['tests/bulk-operations/bulk-performance-tests.js'], file: 'bulk-performance.json' },
      { name: 'Stress Testing', command: 'artillery', args: ['run', 'tests/stress/stress-testing.yml'], file: 'stress-testing.json' }
    ];

    this.results = {
      startTime: new Date(),
      testResults: [],
      summary: {
        totalTests: 0,
        passedTests: 0,
        failedTests: 0,
        overallStatus: 'RUNNING'
      }
    };

    this.monitor = null;
  }

  async runAllTests() {
    logger.info('🚀 Starting GarHub Performance Test Suite');
    logger.info('=====================================');

    try {
      // Ensure reports directory exists
      if (!fs.existsSync(this.config.reportsDirectory)) {
        fs.mkdirSync(this.config.reportsDirectory, { recursive: true });
      }

      // Start real-time monitoring if enabled
      if (this.config.monitoringEnabled) {
        await this.startMonitoring();
      }

      // Run pre-flight checks
      await this.runPreFlightChecks();

      // Execute test suites
      if (this.config.parallelTests) {
        await this.runTestsParallel();
      } else {
        await this.runTestsSequential();
      }

      // Stop monitoring
      if (this.monitor) {
        await this.stopMonitoring();
      }

      // Generate comprehensive report
      if (this.config.generateReports) {
        await this.generateComprehensiveReport();
      }

      // Display final summary
      this.displayFinalSummary();

      logger.info('✅ Performance test suite completed successfully');
      process.exit(this.results.summary.failedTests === 0 ? 0 : 1);

    } catch (error) {
      logger.error('❌ Performance test suite failed', { error: error.message });

      if (this.monitor) {
        await this.stopMonitoring();
      }

      process.exit(1);
    }
  }

  async runPreFlightChecks() {
    logger.info('🔍 Running pre-flight checks...');

    const checks = [
      this.checkNodeVersion(),
      this.checkDatabaseConnection(),
      this.checkRedisConnection(),
      this.checkServiceHealth()
    ];

    const results = await Promise.allSettled(checks);
    const failures = results.filter(r => r.status === 'rejected');

    if (failures.length > 0) {
      logger.error('❌ Pre-flight checks failed');
      failures.forEach(failure => {
        logger.error(`   ${failure.reason}`);
      });
      throw new Error('Pre-flight checks failed');
    }

    logger.info('✅ All pre-flight checks passed');
  }

  async checkNodeVersion() {
    const nodeVersion = process.version;
    const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);

    if (majorVersion < 18) {
      throw new Error(`Node.js version ${nodeVersion} is not supported. Requires Node.js 18+`);
    }

    return true;
  }

  async checkDatabaseConnection() {
    return new Promise((resolve, reject) => {
      const { Pool } = require('pg');
      const config = require('./config/test-config.json');

      const pool = new Pool({
        host: config.database.host,
        port: config.database.port,
        database: config.database.database,
        user: config.database.username,
        password: config.database.password,
        connectionTimeoutMillis: 5000
      });

      pool.query('SELECT 1')
        .then(() => {
          pool.end();
          resolve(true);
        })
        .catch(error => {
          pool.end();
          reject(new Error(`Database connection failed: ${error.message}`));
        });
    });
  }

  async checkRedisConnection() {
    return new Promise((resolve, reject) => {
      const redis = require('redis');
      const config = require('./config/test-config.json');

      const client = redis.createClient({
        host: config.redis.host,
        port: config.redis.port
      });

      client.ping()
        .then(() => {
          client.quit();
          resolve(true);
        })
        .catch(error => {
          client.quit();
          reject(new Error(`Redis connection failed: ${error.message}`));
        });
    });
  }

  async checkServiceHealth() {
    const config = require('./config/test-config.json');
    const axios = require('axios');

    const healthChecks = Object.entries(config.services).map(async ([key, service]) => {
      try {
        const response = await axios.get(`${service.baseUrl}${service.healthEndpoint}`, {
          timeout: 5000
        });
        return { service: key, status: 'healthy', statusCode: response.status };
      } catch (error) {
        return { service: key, status: 'unhealthy', error: error.message };
      }
    });

    const results = await Promise.all(healthChecks);
    const unhealthyServices = results.filter(r => r.status === 'unhealthy');

    if (unhealthyServices.length > 0) {
      logger.warn('⚠️  Some services are unhealthy:', unhealthyServices.map(s => s.service));
      // Don't fail for unhealthy services in test environment
    }

    return true;
  }

  async startMonitoring() {
    logger.info('📊 Starting real-time monitoring...');

    this.monitor = new RealTimeMonitor();
    await this.monitor.start();
  }

  async stopMonitoring() {
    if (this.monitor) {
      logger.info('⏹️  Stopping real-time monitoring...');
      await this.monitor.stop();
    }
  }

  async runTestsSequential() {
    logger.info('🔄 Running test suites sequentially...');

    for (const suite of this.testSuites) {
      await this.runTestSuite(suite);
    }
  }

  async runTestsParallel() {
    logger.info('🔄 Running test suites in parallel...');

    const promises = this.testSuites.map(suite => this.runTestSuite(suite));
    await Promise.all(promises);
  }

  async runTestSuite(suite) {
    logger.info(`\n🧪 Running ${suite.name}...`);

    const startTime = Date.now();

    try {
      const result = await this.executeCommand(suite.command, suite.args);
      const endTime = Date.now();
      const duration = endTime - startTime;

      const testResult = {
        suite: suite.name,
        status: 'PASSED',
        duration: duration,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        outputFile: path.join(this.config.reportsDirectory, suite.file)
      };

      this.results.testResults.push(testResult);
      this.results.summary.passedTests++;

      logger.info(`✅ ${suite.name} completed in ${(duration / 1000).toFixed(2)}s`);

    } catch (error) {
      const endTime = Date.now();
      const duration = endTime - startTime;

      const testResult = {
        suite: suite.name,
        status: 'FAILED',
        duration: duration,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        error: error.message,
        outputFile: path.join(this.config.reportsDirectory, suite.file)
      };

      this.results.testResults.push(testResult);
      this.results.summary.failedTests++;

      logger.error(`❌ ${suite.name} failed: ${error.message}`);
    }

    this.results.summary.totalTests++;
  }

  async executeCommand(command, args) {
    return new Promise((resolve, reject) => {
      const child = spawn(command, args, {
        stdio: 'pipe',
        shell: true
      });

      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      child.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      child.on('close', (code) => {
        if (code === 0) {
          resolve({ stdout, stderr });
        } else {
          reject(new Error(`Command failed with exit code ${code}: ${stderr}`));
        }
      });

      child.on('error', (error) => {
        reject(new Error(`Command execution failed: ${error.message}`));
      });

      // Set timeout
      const timeout = setTimeout(() => {
        child.kill('SIGKILL');
        reject(new Error(`Command timed out after ${this.config.testTimeout / 1000} seconds`));
      }, this.config.testTimeout);

      child.on('close', () => {
        clearTimeout(timeout);
      });
    });
  }

  async generateComprehensiveReport() {
    logger.info('\n📈 Generating comprehensive performance report...');

    try {
      const reportGenerator = new PerformanceReportGenerator();
      await reportGenerator.generateComprehensiveReport();

      logger.info('✅ Comprehensive report generated successfully');
    } catch (error) {
      logger.error('❌ Failed to generate comprehensive report:', error.message);
    }
  }

  displayFinalSummary() {
    const endTime = new Date();
    const totalDuration = endTime - this.results.startTime;
    const passedTests = this.results.summary.passedTests;
    const failedTests = this.results.summary.failedTests;
    const totalTests = this.results.summary.totalTests;

    logger.info('\n' + '='.repeat(60));
    logger.info('📊 PERFORMANCE TEST SUITE SUMMARY');
    logger.info('='.repeat(60));
    logger.info(`Start Time:       ${this.results.startTime.toLocaleString()}`);
    logger.info(`End Time:         ${endTime.toLocaleString()}`);
    logger.info(`Total Duration:   ${(totalDuration / 1000 / 60).toFixed(2)} minutes`);
    logger.info(`Total Tests:      ${totalTests}`);
    logger.info(`Passed:           ${passedTests} ✅`);
    logger.info(`Failed:           ${failedTests} ${failedTests > 0 ? '❌' : '✅'}`);
    logger.info(`Success Rate:     ${((passedTests / totalTests) * 100).toFixed(1)}%`);

    if (failedTests > 0) {
      logger.info('\n❌ Failed Tests:');
      this.results.testResults
        .filter(test => test.status === 'FAILED')
        .forEach(test => {
          logger.info(`   • ${test.suite}: ${test.error}`);
        });
    }

    logger.info('\n📁 Reports generated in: ./reports/');
    logger.info('='.repeat(60));

    // Update overall status
    this.results.summary.overallStatus = failedTests === 0 ? 'PASSED' : 'FAILED';
  }
}

// CLI interface
function main() {
  const args = process.argv.slice(2);
  const runner = new PerformanceTestRunner();

  // Parse command line arguments
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
GarHub Performance Test Runner

Usage: node run-performance-tests.js [options]

Options:
  --help, -h              Show this help message
  --parallel, -p          Run tests in parallel (default: sequential)
  --no-monitoring         Disable real-time monitoring
  --no-reports            Skip report generation
  --suite <name>          Run specific test suite only
  --timeout <seconds>     Set test timeout (default: 1800)

Available test suites:
  - database
  - api
  - load
  - concurrent
  - search
  - bulk
  - stress

Examples:
  node run-performance-tests.js                    # Run all tests sequentially
  node run-performance-tests.js --parallel          # Run all tests in parallel
  node run-performance-tests.js --suite api         # Run only API tests
  node run-performance-tests.js --timeout 3600      # Set 1 hour timeout
    `);
    process.exit(0);
  }

  if (args.includes('--parallel') || args.includes('-p')) {
    runner.config.parallelTests = true;
  }

  if (args.includes('--no-monitoring')) {
    runner.config.monitoringEnabled = false;
  }

  if (args.includes('--no-reports')) {
    runner.config.generateReports = false;
  }

  const suiteIndex = args.indexOf('--suite');
  if (suiteIndex !== -1 && args[suiteIndex + 1]) {
    const suiteName = args[suiteIndex + 1];
    const suite = runner.testSuites.find(s => s.name.toLowerCase().includes(suiteName.toLowerCase()));

    if (suite) {
      runner.testSuites = [suite];
    } else {
      console.error(`Unknown test suite: ${suiteName}`);
      console.log('Available suites:', runner.testSuites.map(s => s.name).join(', '));
      process.exit(1);
    }
  }

  const timeoutIndex = args.indexOf('--timeout');
  if (timeoutIndex !== -1 && args[timeoutIndex + 1]) {
    const timeout = parseInt(args[timeoutIndex + 1]);
    if (!isNaN(timeout)) {
      runner.config.testTimeout = timeout * 1000;
    }
  }

  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    logger.info('\n🛑 Test execution interrupted by user');

    if (runner.monitor) {
      await runner.stopMonitoring();
    }

    process.exit(130);
  });

  process.on('SIGTERM', async () => {
    logger.info('\n🛑 Test execution terminated');

    if (runner.monitor) {
      await runner.stopMonitoring();
    }

    process.exit(143);
  });

  // Run the tests
  runner.runAllTests().catch(error => {
    logger.error('❌ Fatal error during test execution:', error);
    process.exit(1);
  });
}

// Run if this file is executed directly
if (require.main === module) {
  main();
}

module.exports = PerformanceTestRunner;