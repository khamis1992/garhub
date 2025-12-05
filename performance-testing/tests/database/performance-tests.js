const { Pool } = require('pg');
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
    new winston.transports.File({ filename: 'reports/database-performance.log' }),
    new winston.transports.Console()
  ]
});

class DatabasePerformanceTests {
  constructor() {
    this.pool = new Pool({
      host: config.database.host,
      port: config.database.port,
      database: config.database.database,
      user: config.database.username,
      password: config.database.password,
      max: config.database.maxConnections,
      connectionTimeoutMillis: config.database.connectionTimeout,
      idleTimeoutMillis: 30000
    });

    this.results = {
      connectionTests: [],
      queryTests: [],
      indexingTests: [],
      concurrencyTests: [],
      bulkOperationTests: []
    };
  }

  async runAllTests() {
    logger.info('Starting database performance tests');

    try {
      await this.testConnectionPerformance();
      await this.testQueryPerformance();
      await this.testIndexingEffectiveness();
      await this.testConnectionConcurrency();
      await this.testBulkOperations();
      await this.testMultiTenantPerformance();

      this.generateReport();
    } catch (error) {
      logger.error('Database performance tests failed', { error: error.message });
    } finally {
      await this.pool.end();
    }
  }

  async testConnectionPerformance() {
    logger.info('Testing connection performance...');

    const connectionTests = [];
    const iterations = 100;

    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      const client = await this.pool.connect();

      try {
        await client.query('SELECT 1');
        const end = performance.now();
        const duration = end - start;

        connectionTests.push({
          iteration: i,
          connectionTime: duration,
          timestamp: new Date().toISOString()
        });
      } finally {
        client.release();
      }
    }

    const avgConnectionTime = connectionTests.reduce((sum, test) => sum + test.connectionTime, 0) / iterations;
    const maxConnectionTime = Math.max(...connectionTests.map(t => t.connectionTime));

    this.results.connectionTests = {
      averageConnectionTime: avgConnectionTime,
      maxConnectionTime: maxConnectionTime,
      targetConnectionTime: 100, // ms
      passed: avgConnectionTime < 100,
      details: connectionTests
    };

    logger.info(`Connection performance: Average ${avgConnectionTime.toFixed(2)}ms, Max ${maxConnectionTime.toFixed(2)}ms`);
  }

  async testQueryPerformance() {
    logger.info('Testing query performance...');

    const queries = [
      {
        name: 'Simple SELECT by ID',
        sql: 'SELECT * FROM parts WHERE id = $1',
        params: [1]
      },
      {
        name: 'Complex search with filters',
        sql: `
          SELECT p.*, c.name as category_name, b.name as brand_name
          FROM parts p
          JOIN parts_categories c ON p.category_id = c.id
          JOIN parts_brands b ON p.brand_id = b.id
          WHERE p.status = 'active'
            AND p.category_id = $1
            AND p.msrp BETWEEN $2 AND $3
          ORDER BY p.created_at DESC
          LIMIT 20
        `,
        params: [1, 50, 500]
      },
      {
        name: 'VIN compatibility lookup',
        sql: `
          SELECT DISTINCT p.*, pc.compatibility_confidence
          FROM parts p
          JOIN part_compatibility pc ON p.id = pc.part_id
          WHERE pc.vehicle_id = $1
            AND pc.status = 'confirmed'
          ORDER BY pc.compatibility_confidence DESC
          LIMIT 50
        `,
        params: [1]
      },
      {
        name: 'Marketplace search with pagination',
        sql: `
          SELECT ml.*, p.name as part_name, p.part_number
          FROM marketplace_listings ml
          JOIN parts p ON ml.part_id = p.id
          WHERE ml.status = 'active'
            AND ml.quantity_available > 0
            AND ml.base_price BETWEEN $1 AND $2
          ORDER BY ml.featured DESC, ml.created_at DESC
          LIMIT $3 OFFSET $4
        `,
        params: [10, 1000, 20, 0]
      },
      {
        name: 'Analytics aggregation query',
        sql: `
          SELECT
            DATE_TRUNC('day', created_at) as order_date,
            COUNT(*) as order_count,
            SUM(total_amount) as daily_revenue,
            AVG(total_amount) as avg_order_value
          FROM orders
          WHERE created_at >= NOW() - INTERVAL '30 days'
            AND status = 'completed'
          GROUP BY DATE_TRUNC('day', created_at)
          ORDER BY order_date DESC
        `,
        params: []
      }
    ];

    for (const query of queries) {
      await this.testSingleQuery(query);
    }
  }

  async testSingleQuery(queryTest) {
    const iterations = 50;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      const start = performance.now();

      try {
        const result = await this.pool.query(queryTest.sql, queryTest.params);
        const end = performance.now();

        times.push({
          iteration: i,
          executionTime: end - start,
          rowCount: result.rowCount,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        logger.error(`Query failed: ${queryTest.name}`, { error: error.message });
      }
    }

    const avgTime = times.reduce((sum, t) => sum + t.executionTime, 0) / times.length;
    const p95Time = this.calculatePercentile(times.map(t => t.executionTime), 95);
    const p99Time = this.calculatePercentile(times.map(t => t.executionTime), 99);

    this.results.queryTests.push({
      queryName: queryTest.name,
      averageTime: avgTime,
      p95Time: p95Time,
      p99Time: p99Time,
      targetTime: 500, // ms
      passed: p95Time < 500,
      details: times
    });

    logger.info(`Query "${queryTest.name}": Avg ${avgTime.toFixed(2)}ms, P95 ${p95Time.toFixed(2)}ms`);
  }

  async testIndexingEffectiveness() {
    logger.info('Testing indexing effectiveness...');

    const indexingTests = [
      {
        name: 'Parts search index',
        query: `
          EXPLAIN ANALYZE SELECT * FROM parts
          WHERE status = 'active'
            AND category_id = 1
            AND brand_id = 1
        `
      },
      {
        name: 'Full-text search index',
        query: `
          EXPLAIN ANALYZE SELECT * FROM parts
          WHERE to_tsvector('english', name || ' ' || COALESCE(description, ''))
            @@ to_tsquery('english', 'oil & filter')
        `
      },
      {
        name: 'Marketplace listings index',
        query: `
          EXPLAIN ANALYZE SELECT * FROM marketplace_listings
          WHERE status = 'active'
            AND quantity_available > 0
          ORDER BY featured DESC
        `
      },
      {
        name: 'Orders analytics index',
        query: `
          EXPLAIN ANALYZE SELECT COUNT(*), SUM(total_amount)
          FROM orders
          WHERE created_at >= NOW() - INTERVAL '30 days'
            AND status = 'completed'
        `
      }
    ];

    for (const test of indexingTests) {
      await this.testIndexPerformance(test);
    }
  }

  async testIndexPerformance(indexTest) {
    try {
      const result = await this.pool.query(indexTest.query);
      const explainOutput = result.rows.map(row => row['QUERY PLAN']).join('\n');

      // Parse execution time from EXPLAIN ANALYZE output
      const executionTimeMatch = explainOutput.match(/Execution Time: ([\d.]+) ms/);
      const planningTimeMatch = explainOutput.match(/Planning Time: ([\d.]+) ms/);
      const indexScanMatch = explainOutput.match(/Index Scan/);
      const indexOnlyScanMatch = explainMatch(/Index Only Scan/);

      const executionTime = executionTimeMatch ? parseFloat(executionTimeMatch[1]) : null;
      const planningTime = planningTimeMatch ? parseFloat(planningTimeMatch[1]) : null;
      const usesIndex = indexScanMatch || indexOnlyScanMatch;

      this.results.indexingTests.push({
        testName: indexTest.name,
        executionTime: executionTime,
        planningTime: planningTime,
        usesIndex: usesIndex,
        explainOutput: explainOutput,
        passed: usesIndex && executionTime < 100
      });

      logger.info(`Index test "${indexTest.name}": Uses index=${usesIndex}, Time=${executionTime}ms`);
    } catch (error) {
      logger.error(`Index test failed: ${indexTest.name}`, { error: error.message });
    }
  }

  async testConnectionConcurrency() {
    logger.info('Testing connection concurrency...');

    const concurrentLevels = [10, 25, 50, 75, 100];

    for (const level of concurrentLevels) {
      await this.testConcurrentConnections(level);
    }
  }

  async testConcurrentConnections(connectionCount) {
    const start = performance.now();
    const promises = [];

    for (let i = 0; i < connectionCount; i++) {
      promises.push(this.runConcurrentQuery(i));
    }

    try {
      const results = await Promise.all(promises);
      const end = performance.now();

      const totalTime = end - start;
      const avgTime = results.reduce((sum, r) => sum + r.time, 0) / results.length;
      const errors = results.filter(r => r.error).length;

      this.results.concurrencyTests.push({
        connectionCount: connectionCount,
        totalTime: totalTime,
        averageQueryTime: avgTime,
        errorCount: errors,
        throughput: connectionCount / (totalTime / 1000),
        passed: errors === 0 && avgTime < 1000
      });

      logger.info(`Concurrency test (${connectionCount} connections): Throughput=${(connectionCount / (totalTime / 1000)).toFixed(2)} req/s`);
    } catch (error) {
      logger.error(`Concurrency test failed at ${connectionCount} connections`, { error: error.message });
    }
  }

  async runConcurrentQueries(queryId) {
    const start = performance.now();

    try {
      const client = await this.pool.connect();
      await client.query('SELECT pg_sleep(0.1), $1 as query_id', [queryId]);
      client.release();

      return {
        queryId: queryId,
        time: performance.now() - start,
        error: null
      };
    } catch (error) {
      return {
        queryId: queryId,
        time: performance.now() - start,
        error: error.message
      };
    }
  }

  async testBulkOperations() {
    logger.info('Testing bulk operation performance...');

    // Test bulk INSERT
    await this.testBulkInsert();

    // Test bulk UPDATE
    await this.testBulkUpdate();

    // Test bulk SELECT with large result sets
    await this.testBulkSelect();
  }

  async testBulkInsert() {
    const insertCounts = [100, 500, 1000, 5000];

    for (const count of insertCounts) {
      const start = performance.now();

      try {
        // Create test data
        const values = [];
        const placeholders = [];

        for (let i = 0; i < count; i++) {
          values.push(`Test Part ${i}`, `PART${i.toString().padStart(6, '0')}`, i + 1, i + 1, 99.99);
          placeholders.push(`($${i * 5 + 1}, $${i * 5 + 2}, $${i * 5 + 3}, $${i * 5 + 4}, $${i * 5 + 5})`);
        }

        const sql = `
          INSERT INTO performance_test_parts (name, part_number, category_id, brand_id, msrp)
          VALUES ${placeholders.join(', ')}
        `;

        await this.pool.query(sql, values);

        const end = performance.now();
        const duration = end - start;
        const throughput = count / (duration / 1000);

        // Clean up
        await this.pool.query('DELETE FROM performance_test_parts WHERE name LIKE \'Test Part%\'');

        this.results.bulkOperationTests.push({
          operation: 'bulk_insert',
          recordCount: count,
          duration: duration,
          throughput: throughput,
          passed: throughput > 100 // records per second
        });

        logger.info(`Bulk INSERT (${count} records): ${throughput.toFixed(2)} records/s`);
      } catch (error) {
        logger.error(`Bulk INSERT test failed for ${count} records`, { error: error.message });
      }
    }
  }

  async testBulkUpdate() {
    const start = performance.now();

    try {
      // Create test data first
      await this.pool.query(`
        INSERT INTO performance_test_parts (name, part_number, category_id, brand_id, msrp)
        SELECT 'Test Part ' || g, 'PART' || g, 1, 1, 99.99
        FROM generate_series(1, 1000) g
      `);

      const updateStart = performance.now();

      // Update all test records
      await this.pool.query(`
        UPDATE performance_test_parts
        SET msrp = msrp * 1.1, updated_at = NOW()
        WHERE name LIKE 'Test Part%'
      `);

      const updateEnd = performance.now();
      const updateDuration = updateEnd - updateStart;
      const throughput = 1000 / (updateDuration / 1000);

      // Clean up
      await this.pool.query('DELETE FROM performance_test_parts WHERE name LIKE \'Test Part%\'');

      this.results.bulkOperationTests.push({
        operation: 'bulk_update',
        recordCount: 1000,
        duration: updateDuration,
        throughput: throughput,
        passed: throughput > 500 // records per second
      });

      logger.info(`Bulk UPDATE (1000 records): ${throughput.toFixed(2)} records/s`);
    } catch (error) {
      logger.error('Bulk UPDATE test failed', { error: error.message });
    }
  }

  async testBulkSelect() {
    const querySizes = [100, 1000, 10000];

    for (const size of querySizes) {
      const start = performance.now();

      try {
        // Create test data
        await this.pool.query(`
          INSERT INTO performance_test_parts (name, part_number, category_id, brand_id, msrp)
          SELECT 'Test Part ' || g, 'PART' || g, 1, 1, 99.99
          FROM generate_series(1, ${size}) g
        `);

        const selectStart = performance.now();

        // Select large result set
        const result = await this.pool.query(`
          SELECT * FROM performance_test_parts
          WHERE name LIKE 'Test Part%'
          ORDER BY id
        `);

        const selectEnd = performance.now();
        const selectDuration = selectEnd - selectStart;
        const throughput = result.rowCount / (selectDuration / 1000);

        // Clean up
        await this.pool.query('DELETE FROM performance_test_parts WHERE name LIKE \'Test Part%\'');

        this.results.bulkOperationTests.push({
          operation: 'bulk_select',
          recordCount: result.rowCount,
          duration: selectDuration,
          throughput: throughput,
          passed: selectDuration < 5000 // max 5 seconds
        });

        logger.info(`Bulk SELECT (${result.rowCount} records): ${throughput.toFixed(2)} records/s in ${selectDuration.toFixed(2)}ms`);
      } catch (error) {
        logger.error(`Bulk SELECT test failed for ${size} records`, { error: error.message });
      }
    }
  }

  async testMultiTenantPerformance() {
    logger.info('Testing multi-tenant performance...');

    const tenantCounts = [10, 50, 100, 500];

    for (const tenantCount of tenantCounts) {
      await this.testTenantIsolation(tenantCount);
    }
  }

  async testTenantIsolation(tenantCount) {
    const start = performance.now();
    const promises = [];

    for (let i = 1; i <= tenantCount; i++) {
      promises.push(this.runTenantQuery(i));
    }

    try {
      const results = await Promise.all(promises);
      const end = performance.now();

      const totalTime = end - start;
      const avgTime = results.reduce((sum, r) => sum + r.time, 0) / results.length;
      const errors = results.filter(r => r.error).length;

      this.results.multiTenantTests.push({
        tenantCount: tenantCount,
        totalTime: totalTime,
        averageQueryTime: avgTime,
        errorCount: errors,
        throughput: tenantCount / (totalTime / 1000),
        passed: errors === 0 && avgTime < 500
      });

      logger.info(`Multi-tenant test (${tenantCount} tenants): Throughput=${(tenantCount / (totalTime / 1000)).toFixed(2)} req/s`);
    } catch (error) {
      logger.error(`Multi-tenant test failed for ${tenantCount} tenants`, { error: error.message });
    }
  }

  async runTenantQuery(tenantId) {
    const start = performance.now();

    try {
      const client = await this.pool.connect();

      // Simulate tenant-isolated query using RLS
      await client.query('SET app.current_tenant_id = $1', [tenantId]);
      const result = await client.query(`
        SELECT COUNT(*) as count
        FROM marketplace_listings
        WHERE tenant_id = $1
      `, [tenantId]);

      client.release();

      return {
        tenantId: tenantId,
        time: performance.now() - start,
        count: parseInt(result.rows[0].count),
        error: null
      };
    } catch (error) {
      return {
        tenantId: tenantId,
        time: performance.now() - start,
        count: 0,
        error: error.message
      };
    }
  }

  calculatePercentile(values, percentile) {
    const sorted = values.sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index];
  }

  generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalTests: Object.keys(this.results).length,
        passedTests: 0,
        failedTests: 0,
        overallStatus: 'PASS'
      },
      results: this.results,
      recommendations: this.generateRecommendations()
    };

    // Count passed/failed tests
    Object.values(this.results).forEach(testGroup => {
      if (Array.isArray(testGroup)) {
        testGroup.forEach(test => {
          if (test.passed !== undefined) {
            if (test.passed) {
              report.summary.passedTests++;
            } else {
              report.summary.failedTests++;
              report.summary.overallStatus = 'FAIL';
            }
          }
        });
      } else if (testGroup.passed !== undefined) {
        if (testGroup.passed) {
          report.summary.passedTests++;
        } else {
          report.summary.failedTests++;
          report.summary.overallStatus = 'FAIL';
        }
      }
    });

    // Save report
    const fs = require('fs');
    const reportPath = `reports/database-performance-${Date.now()}.json`;
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    logger.info(`Database performance report generated: ${reportPath}`);
    logger.info(`Overall status: ${report.summary.overallStatus} (${report.summary.passedTests}/${report.summary.totalTests} tests passed)`);

    return report;
  }

  generateRecommendations() {
    const recommendations = [];

    // Analyze connection performance
    if (this.results.connectionTests.averageConnectionTime > 100) {
      recommendations.push({
        priority: 'HIGH',
        category: 'Connections',
        issue: 'Average connection time exceeds 100ms',
        recommendation: 'Increase connection pool size or implement connection caching'
      });
    }

    // Analyze query performance
    this.results.queryTests.forEach(query => {
      if (!query.passed) {
        recommendations.push({
          priority: 'HIGH',
          category: 'Queries',
          issue: `Query "${query.queryName}" exceeds performance targets`,
          recommendation: 'Add appropriate indexes or optimize query structure'
        });
      }
    });

    // Analyze indexing
    this.results.indexingTests.forEach(indexTest => {
      if (!indexTest.usesIndex) {
        recommendations.push({
          priority: 'HIGH',
          category: 'Indexing',
          issue: `Query "${indexTest.testName}" is not using indexes`,
          recommendation: 'Create appropriate indexes for this query pattern'
        });
      }
    });

    return recommendations;
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  const tests = new DatabasePerformanceTests();
  tests.runAllTests().catch(console.error);
}

module.exports = DatabasePerformanceTests;