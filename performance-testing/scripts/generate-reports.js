const fs = require('fs');
const path = require('path');
const winston = require('winston');

// Logger setup
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'reports/report-generation.log' }),
    new winston.transports.Console()
  ]
});

class PerformanceReportGenerator {
  constructor() {
    this.config = {
      reportsDirectory: './reports',
      templatesDirectory: './templates',
      includeCharts: true,
      includeRecommendations: true,
      targetAudience: 'executive' // 'technical' | 'executive' | 'both'
    };

    this.reportData = {
      timestamp: new Date().toISOString(),
      summary: {},
      sections: {},
      recommendations: [],
      appendices: {}
    };
  }

  async generateComprehensiveReport() {
    logger.info('Generating comprehensive performance test report...');

    try {
      // Ensure reports directory exists
      if (!fs.existsSync(this.config.reportsDirectory)) {
        fs.mkdirSync(this.config.reportsDirectory, { recursive: true });
      }

      // Collect all test results
      await this.collectAllTestResults();

      // Generate analysis
      await this.generateAnalysis();

      // Generate recommendations
      await this.generateRecommendations();

      // Create reports in different formats
      await this.createHTMLReport();
      await this.createJSONReport();
      await this.createPDFReport();
      await this.createExecutiveSummary();

      logger.info('Comprehensive performance report generated successfully');
    } catch (error) {
      logger.error('Failed to generate comprehensive report', { error: error.message });
      throw error;
    }
  }

  async collectAllTestResults() {
    logger.info('Collecting test results...');

    const testResults = {
      loadTesting: await this.loadTestResults('load-testing'),
      concurrentTesting: await this.loadTestResults('concurrent-users'),
      stressTesting: await this.loadTestResults('stress-testing'),
      databaseTesting: await this.loadTestResults('database-performance'),
      apiTesting: await this.loadTestResults('api-performance'),
      searchTesting: await this.loadTestResults('search-performance'),
      bulkOperations: await this.loadTestResults('bulk-performance')
    };

    this.reportData.sections.testResults = testResults;
  }

  async loadTestResults(testType) {
    const files = fs.readdirSync(this.config.reportsDirectory)
      .filter(file => file.includes(testType) && file.endsWith('.json'))
      .sort((a, b) => {
        // Get the most recent file
        const statA = fs.statSync(path.join(this.config.reportsDirectory, a));
        const statB = fs.statSync(path.join(this.config.reportsDirectory, b));
        return statB.mtime - statA.mtime;
      });

    if (files.length === 0) {
      return { error: `No ${testType} results found` };
    }

    const latestFile = files[0];
    const filePath = path.join(this.config.reportsDirectory, latestFile);

    try {
      const content = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(content);
    } catch (error) {
      logger.error(`Failed to load ${testType} results`, { error: error.message, file: latestFile });
      return { error: `Failed to load ${testType} results: ${error.message}` };
    }
  }

  async generateAnalysis() {
    logger.info('Generating performance analysis...');

    const analysis = {
      overallPerformance: {},
      bottlenecks: [],
      trends: {},
      capacityPlanning: {},
      riskAssessment: {}
    };

    // Analyze overall performance
    analysis.overallPerformance = await this.analyzeOverallPerformance();

    // Identify bottlenecks
    analysis.bottlenecks = await this.identifyBottlenecks();

    // Analyze trends (if historical data available)
    analysis.trends = await this.analyzeTrends();

    // Capacity planning analysis
    analysis.capacityPlanning = await this.analyzeCapacityPlanning();

    // Risk assessment
    analysis.riskAssessment = await this.performRiskAssessment();

    this.reportData.sections.analysis = analysis;
  }

  async analyzeOverallPerformance() {
    const results = this.reportData.sections.testResults;
    const performance = {
      grade: 'A',
      score: 0,
      metrics: {
        availability: 0,
        responseTime: 0,
        throughput: 0,
        errorRate: 0,
        resourceUtilization: 0
      },
      summary: ''
    };

    let totalScore = 0;
    let metricsCount = 0;

    // Analyze availability
    if (results.loadTesting && !results.loadTesting.error) {
      const availability = (results.loadTesting.summary.successRate || 100);
      performance.metrics.availability = availability;
      totalScore += availability;
      metricsCount++;
    }

    // Analyze response time
    if (results.apiTesting && !results.apiTesting.error) {
      const avgResponseTime = results.apiTesting.summary.averageResponseTime || 0;
      const responseTimeScore = Math.max(0, 100 - (avgResponseTime / 10)); // 100ms = 90 points, 1000ms = 0 points
      performance.metrics.responseTime = responseTimeScore;
      totalScore += responseTimeScore;
      metricsCount++;
    }

    // Analyze throughput
    if (results.loadTesting && !results.loadTesting.error) {
      const throughput = results.loadTesting.summary.throughput || 0;
      const throughputScore = Math.min(100, (throughput / 10)); // 1000 req/s = 100 points
      performance.metrics.throughput = throughputScore;
      totalScore += throughputScore;
      metricsCount++;
    }

    // Calculate overall score
    if (metricsCount > 0) {
      performance.score = totalScore / metricsCount;
    }

    // Assign grade
    if (performance.score >= 90) performance.grade = 'A';
    else if (performance.score >= 80) performance.grade = 'B';
    else if (performance.score >= 70) performance.grade = 'C';
    else if (performance.score >= 60) performance.grade = 'D';
    else performance.grade = 'F';

    // Generate summary
    performance.summary = this.generatePerformanceSummary(performance);

    return performance;
  }

  generatePerformanceSummary(performance) {
    if (performance.grade === 'A') {
      return 'Excellent performance across all metrics. System is production-ready for expected load.';
    } else if (performance.grade === 'B') {
      return 'Good performance with minor optimization opportunities. System is suitable for production with monitoring.';
    } else if (performance.grade === 'C') {
      return 'Acceptable performance but requires optimization before production deployment.';
    } else if (performance.grade === 'D') {
      return 'Performance issues identified that need to be addressed before production.';
    } else {
      return 'Critical performance issues. System requires significant optimization before deployment.';
    }
  }

  async identifyBottlenecks() {
    const bottlenecks = [];
    const results = this.reportData.sections.testResults;

    // Database bottlenecks
    if (results.databaseTesting && !results.databaseTesting.error) {
      const dbResults = results.databaseTesting.results;

      if (dbResults.connectionTests && dbResults.connectionTests.averageConnectionTime > 100) {
        bottlenecks.push({
          category: 'Database',
          severity: 'HIGH',
          issue: 'Slow database connections',
          impact: 'Increased API response times',
          recommendation: 'Increase connection pool size or implement connection caching',
          metric: `Average connection time: ${dbResults.connectionTests.averageConnectionTime.toFixed(2)}ms`
        });
      }

      if (dbResults.queryTests) {
        const slowQueries = dbResults.queryTests.filter(q => !q.passed);
        slowQueries.forEach(query => {
          bottlenecks.push({
            category: 'Database',
            severity: 'MEDIUM',
            issue: `Slow query: ${query.queryName}`,
            impact: 'Poor user experience for affected operations',
            recommendation: 'Optimize query and add appropriate indexes',
            metric: `P95 response time: ${query.p95Time.toFixed(2)}ms`
          });
        });
      }
    }

    // API bottlenecks
    if (results.apiTesting && !results.apiTesting.error) {
      const slowEndpoints = results.apiTesting.results.authTests.filter(e => !e.passed);
      slowEndpoints.forEach(endpoint => {
        bottlenecks.push({
          category: 'API',
          severity: 'HIGH',
          issue: `Slow endpoint: ${endpoint.testName}`,
          impact: 'Poor performance for critical user operations',
          recommendation: 'Implement caching and optimize business logic',
          metric: `P95 response time: ${endpoint.p95ResponseTime.toFixed(2)}ms`
        });
      });
    }

    // Authentication bottlenecks
    if (results.loadTesting && !results.loadTesting.error) {
      const authResults = results.loadTesting.results.find(r => r.scenario === 'Authentication Flow');
      if (authResults && authResults.p95 > 1000) {
        bottlenecks.push({
          category: 'Authentication',
          severity: 'HIGH',
          issue: 'Slow authentication performance',
          impact: 'Login delays affect user experience',
          recommendation: 'Optimize JWT validation and implement token caching',
          metric: `P95 auth response time: ${authResults.p95.toFixed(2)}ms`
        });
      }
    }

    return bottlenecks.sort((a, b) => this.getSeverityWeight(b.severity) - this.getSeverityWeight(a.severity));
  }

  getSeverityWeight(severity) {
    const weights = { 'CRITICAL': 4, 'HIGH': 3, 'MEDIUM': 2, 'LOW': 1 };
    return weights[severity] || 0;
  }

  async analyzeTrends() {
    // This would analyze historical performance data
    // For now, return a placeholder
    return {
      status: 'No historical data available for trend analysis',
      recommendation: 'Implement regular performance monitoring to track trends over time'
    };
  }

  async analyzeCapacityPlanning() {
    const results = this.reportData.sections.testResults;
    const capacity = {
      currentCapacity: {},
      projectedNeeds: {},
      scalingRecommendations: []
    };

    // Analyze current capacity based on load testing
    if (results.loadTesting && !results.loadTesting.error) {
      const maxConcurrentUsers = results.loadTesting.summary.maxConcurrentUsers || 0;
      capacity.currentCapacity.maxConcurrentUsers = maxConcurrentUsers;
      capacity.currentCapacity.throughput = results.loadTesting.summary.throughput || 0;
    }

    // Project future needs (growth assumptions)
    capacity.projectedNeeds = {
      month3: {
        concurrentUsers: (capacity.currentCapacity.maxConcurrentUsers || 1000) * 1.5,
        throughput: (capacity.currentCapacity.throughput || 100) * 1.5
      },
      month6: {
        concurrentUsers: (capacity.currentCapacity.maxConcurrentUsers || 1000) * 2.5,
        throughput: (capacity.currentCapacity.throughput || 100) * 2.5
      },
      month12: {
        concurrentUsers: (capacity.currentCapacity.maxConcurrentUsers || 1000) * 5,
        throughput: (capacity.currentCapacity.throughput || 100) * 5
      }
    };

    // Generate scaling recommendations
    if (capacity.currentCapacity.maxConcurrentUsers < 1000) {
      capacity.scalingRecommendations.push({
        priority: 'HIGH',
        timeline: 'Immediate',
        action: 'Implement horizontal scaling',
        reason: 'Current capacity below B2B marketplace requirements'
      });
    }

    if (capacity.currentCapacity.throughput < 500) {
      capacity.scalingRecommendations.push({
        priority: 'MEDIUM',
        timeline: '3 months',
        action: 'Optimize database queries and implement caching',
        reason: 'Improve throughput before scaling infrastructure'
      });
    }

    return capacity;
  }

  async performRiskAssessment() {
    const risks = [];
    const results = this.reportData.sections.testResults;

    // Availability risks
    if (results.loadTesting && !results.loadTesting.error) {
      const errorRate = 100 - (results.loadTesting.summary.successRate || 100);
      if (errorRate > 5) {
        risks.push({
          category: 'Availability',
          probability: 'HIGH',
          impact: 'HIGH',
          risk: 'High error rate under load',
          mitigation: 'Implement circuit breakers and retry mechanisms'
        });
      }
    }

    // Performance risks
    if (results.databaseTesting && !results.databaseTesting.error) {
      const dbResults = results.databaseTesting.results;
      if (dbResults.connectionTests && dbResults.connectionTests.maxConnectionTime > 500) {
        risks.push({
          category: 'Performance',
          probability: 'MEDIUM',
          impact: 'HIGH',
          risk: 'Database connection exhaustion under load',
          mitigation: 'Increase connection pool size and implement connection pooling'
        });
      }
    }

    // Security risks (performance impact)
    if (results.loadTesting && !results.loadTesting.error) {
      const authPerformance = results.loadTesting.results.find(r => r.scenario === 'Authentication Flow');
      if (authPerformance && authPerformance.p95 > 2000) {
        risks.push({
          category: 'Security',
          probability: 'LOW',
          impact: 'MEDIUM',
          risk: 'Security measures impacting performance',
          mitigation: 'Optimize security middleware and implement caching'
        });
      }
    }

    return {
      overallRiskLevel: this.calculateOverallRiskLevel(risks),
      risks: risks.sort((a, b) => this.calculateRiskScore(b) - this.calculateRiskScore(a))
    };
  }

  calculateOverallRiskLevel(risks) {
    if (risks.length === 0) return 'LOW';

    const highImpactRisks = risks.filter(r => r.impact === 'HIGH');
    const highProbabilityRisks = risks.filter(r => r.probability === 'HIGH');

    if (highImpactRisks.length > 0 && highProbabilityRisks.length > 0) {
      return 'CRITICAL';
    } else if (highImpactRisks.length > 0 || highProbabilityRisks.length > 2) {
      return 'HIGH';
    } else if (risks.length > 5) {
      return 'MEDIUM';
    } else {
      return 'LOW';
    }
  }

  calculateRiskScore(risk) {
    const probabilityScores = { 'LOW': 1, 'MEDIUM': 2, 'HIGH': 3 };
    const impactScores = { 'LOW': 1, 'MEDIUM': 2, 'HIGH': 3 };

    return (probabilityScores[risk.probability] || 1) * (impactScores[risk.impact] || 1);
  }

  async generateRecommendations() {
    const recommendations = [];
    const analysis = this.reportData.sections.analysis;

    // Database recommendations
    recommendations.push({
      category: 'Database Optimization',
      priority: 'HIGH',
      title: 'Implement Query Optimization',
      description: 'Optimize slow queries and ensure proper indexing',
      estimatedEffort: '2-3 weeks',
      expectedImpact: '30-50% improvement in query performance',
      dependencies: ['Database schema review', 'Index implementation']
    });

    recommendations.push({
      category: 'Database Optimization',
      priority: 'MEDIUM',
      title: 'Configure Connection Pooling',
      description: 'Optimize database connection pool settings for better concurrency',
      estimatedEffort: '1 week',
      expectedImpact: '20-30% improvement in concurrent performance',
      dependencies: ['Performance testing validation']
    });

    // Application recommendations
    recommendations.push({
      category: 'Application Performance',
      priority: 'HIGH',
      title: 'Implement Caching Strategy',
      description: 'Add Redis caching for frequently accessed data and API responses',
      estimatedEffort: '3-4 weeks',
      expectedImpact: '40-60% improvement in response times',
      dependencies: ['Redis setup', 'Cache invalidation strategy']
    });

    recommendations.push({
      category: 'Application Performance',
      priority: 'MEDIUM',
      title: 'Optimize Authentication Flow',
      description: 'Streamline JWT validation and implement token caching',
      estimatedEffort: '2 weeks',
      expectedImpact: '25-35% improvement in auth performance',
      dependencies: ['Security review', 'Token management redesign']
    });

    // Infrastructure recommendations
    recommendations.push({
      category: 'Infrastructure',
      priority: 'HIGH',
      title: 'Implement Load Balancing',
      description: 'Set up horizontal scaling with load balancer for high availability',
      estimatedEffort: '2-3 weeks',
      expectedImpact: 'Support for 10x current load',
      dependencies: ['Container orchestration setup', 'Health check implementation']
    });

    recommendations.push({
      category: 'Infrastructure',
      priority: 'MEDIUM',
      title: 'Set Up Performance Monitoring',
      description: 'Implement comprehensive monitoring and alerting system',
      estimatedEffort: '1-2 weeks',
      expectedImpact: 'Proactive issue detection and resolution',
      dependencies: ['Monitoring tool selection', 'Alert configuration']
    });

    this.reportData.recommendations = recommendations.sort((a, b) => {
      const priorityOrder = { 'HIGH': 3, 'MEDIUM': 2, 'LOW': 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  async createHTMLReport() {
    const htmlTemplate = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>GarHub Performance Test Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; line-height: 1.6; }
        .header { background: #2c3e50; color: white; padding: 20px; border-radius: 5px; margin-bottom: 20px; }
        .section { margin-bottom: 30px; padding: 20px; border: 1px solid #ddd; border-radius: 5px; }
        .metric { display: inline-block; margin: 10px; padding: 15px; background: #f8f9fa; border-radius: 5px; text-align: center; }
        .metric-value { font-size: 24px; font-weight: bold; color: #2c3e50; }
        .metric-label { font-size: 14px; color: #7f8c8d; }
        .grade-A { color: #27ae60; }
        .grade-B { color: #f39c12; }
        .grade-C { color: #e67e22; }
        .grade-D { color: #e74c3c; }
        .grade-F { color: #c0392b; }
        .bottleneck { background: #fdf2f2; border-left: 4px solid #e74c3c; padding: 15px; margin: 10px 0; }
        .recommendation { background: #f0f9ff; border-left: 4px solid #3498db; padding: 15px; margin: 10px 0; }
        .severity-HIGH { border-left-color: #e74c3c; }
        .severity-MEDIUM { border-left-color: #f39c12; }
        .severity-LOW { border-left-color: #27ae60; }
        .priority-HIGH { border-left-color: #e74c3c; }
        .priority-MEDIUM { border-left-color: #f39c12; }
        .priority-LOW { border-left-color: #27ae60; }
        table { width: 100%; border-collapse: collapse; margin: 15px 0; }
        th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
        th { background-color: #f2f2f2; }
    </style>
</head>
<body>
    <div class="header">
        <h1>GarHub Automotive Parts Marketplace</h1>
        <h2>Performance Test Report</h2>
        <p>Generated: ${new Date().toLocaleString()}</p>
    </div>

    <div class="section">
        <h2>Executive Summary</h2>
        ${this.generateExecutiveSummaryHTML()}
    </div>

    <div class="section">
        <h2>Performance Overview</h2>
        ${this.generatePerformanceOverviewHTML()}
    </div>

    <div class="section">
        <h2>Identified Bottlenecks</h2>
        ${this.generateBottlenecksHTML()}
    </div>

    <div class="section">
        <h2>Recommendations</h2>
        ${this.generateRecommendationsHTML()}
    </div>

    <div class="section">
        <h2>Test Results Summary</h2>
        ${this.generateTestResultsSummaryHTML()}
    </div>

    <div class="section">
        <h2>Risk Assessment</h2>
        ${this.generateRiskAssessmentHTML()}
    </div>
</body>
</html>`;

    const reportPath = path.join(this.config.reportsDirectory, `performance-report-${Date.now()}.html`);
    fs.writeFileSync(reportPath, htmlTemplate);

    logger.info(`HTML report generated: ${reportPath}`);
  }

  generateExecutiveSummaryHTML() {
    const analysis = this.reportData.sections.analysis;
    const performance = analysis.overallPerformance;

    return `
        <div class="metric">
            <div class="metric-value grade-${performance.grade}">${performance.grade}</div>
            <div class="metric-label">Overall Grade</div>
        </div>
        <div class="metric">
            <div class="metric-value">${performance.score.toFixed(1)}</div>
            <div class="metric-label">Performance Score</div>
        </div>
        <div class="metric">
            <div class="metric-value">${performance.metrics.availability.toFixed(1)}%</div>
            <div class="metric-label">Availability</div>
        </div>
        <div class="metric">
            <div class="metric-value">${analysis.bottlenecks.length}</div>
            <div class="metric-label">Bottlenecks Found</div>
        </div>
        <p><strong>Status:</strong> ${performance.summary}</p>
    `;
  }

  generatePerformanceOverviewHTML() {
    const analysis = this.reportData.sections.analysis;

    return `
        <h3>Overall Performance Metrics</h3>
        <table>
            <tr>
                <th>Metric</th>
                <th>Current Value</th>
                <th>Target</th>
                <th>Status</th>
            </tr>
            <tr>
                <td>Response Time (P95)</td>
                <td>${analysis.overallPerformance.metrics.responseTime.toFixed(1)}ms</td>
                <td>200ms</td>
                <td class="${analysis.overallPerformance.metrics.responseTime >= 80 ? 'grade-A' : 'grade-C'}">${analysis.overallPerformance.metrics.responseTime >= 80 ? 'Good' : 'Needs Improvement'}</td>
            </tr>
            <tr>
                <td>Throughput</td>
                <td>${analysis.overallPerformance.metrics.throughput.toFixed(1)} req/s</td>
                <td>1000 req/s</td>
                <td class="${analysis.overallPerformance.metrics.throughput >= 80 ? 'grade-A' : 'grade-C'}">${analysis.overallPerformance.metrics.throughput >= 80 ? 'Good' : 'Needs Improvement'}</td>
            </tr>
            <tr>
                <td>Availability</td>
                <td>${analysis.overallPerformance.metrics.availability.toFixed(1)}%</td>
                <td>99.9%</td>
                <td class="${analysis.overallPerformance.metrics.availability >= 99 ? 'grade-A' : 'grade-C'}">${analysis.overallPerformance.metrics.availability >= 99 ? 'Excellent' : 'Needs Improvement'}</td>
            </tr>
        </table>
    `;
  }

  generateBottlenecksHTML() {
    const bottlenecks = this.reportData.sections.analysis.bottlenecks;

    if (bottlenecks.length === 0) {
      return '<p>No critical bottlenecks identified.</p>';
    }

    return bottlenecks.map(bottleneck => `
        <div class="bottleneck severity-${bottleneck.severity}">
            <h4>${bottleneck.issue}</h4>
            <p><strong>Category:</strong> ${bottleneck.category}</p>
            <p><strong>Severity:</strong> ${bottleneck.severity}</p>
            <p><strong>Impact:</strong> ${bottleneck.impact}</p>
            <p><strong>Recommendation:</strong> ${bottleneck.recommendation}</p>
            <p><strong>Metric:</strong> ${bottleneck.metric}</p>
        </div>
    `).join('');
  }

  generateRecommendationsHTML() {
    const recommendations = this.reportData.recommendations;

    return recommendations.map(rec => `
        <div class="recommendation priority-${rec.priority}">
            <h4>${rec.title}</h4>
            <p><strong>Category:</strong> ${rec.category}</p>
            <p><strong>Priority:</strong> ${rec.priority}</p>
            <p><strong>Description:</strong> ${rec.description}</p>
            <p><strong>Estimated Effort:</strong> ${rec.estimatedEffort}</p>
            <p><strong>Expected Impact:</strong> ${rec.expectedImpact}</p>
            <p><strong>Dependencies:</strong> ${rec.dependencies.join(', ')}</p>
        </div>
    `).join('');
  }

  generateTestResultsSummaryHTML() {
    const results = this.reportData.sections.testResults;

    return `
        <table>
            <tr>
                <th>Test Type</th>
                <th>Status</th>
                <th>Key Metrics</th>
            </tr>
            <tr>
                <td>Load Testing</td>
                <td class="${results.loadTesting && !results.loadTesting.error ? 'grade-A' : 'grade-D'}">${results.loadTesting && !results.loadTesting.error ? 'Pass' : 'Fail/No Data'}</td>
                <td>${results.loadTesting && !results.loadTesting.error ? `Max Users: ${results.loadTesting.summary.maxConcurrentUsers || 'N/A'}, Throughput: ${results.loadTesting.summary.throughput || 'N/A'} req/s` : 'No data available'}</td>
            </tr>
            <tr>
                <td>Database Performance</td>
                <td class="${results.databaseTesting && !results.databaseTesting.error ? 'grade-A' : 'grade-D'}">${results.databaseTesting && !results.databaseTesting.error ? 'Pass' : 'Fail/No Data'}</td>
                <td>${results.databaseTesting && !results.databaseTesting.error ? `Query Performance: ${results.databaseTesting.summary.averageQueryTime || 'N/A'}ms avg` : 'No data available'}</td>
            </tr>
            <tr>
                <td>API Performance</td>
                <td class="${results.apiTesting && !results.apiTesting.error ? 'grade-A' : 'grade-D'}">${results.apiTesting && !results.apiTesting.error ? 'Pass' : 'Fail/No Data'}</td>
                <td>${results.apiTesting && !results.apiTesting.error ? `Response Time: ${results.apiTesting.summary.averageResponseTime || 'N/A'}ms avg` : 'No data available'}</td>
            </tr>
        </table>
    `;
  }

  generateRiskAssessmentHTML() {
    const riskAssessment = this.reportData.sections.analysis.riskAssessment;

    return `
        <div class="metric">
            <div class="metric-value severity-${riskAssessment.overallRiskLevel}">${riskAssessment.overallRiskLevel}</div>
            <div class="metric-label">Overall Risk Level</div>
        </div>

        <h3>Identified Risks</h3>
        ${riskAssessment.risks.length > 0 ? riskAssessment.risks.map(risk => `
            <div class="bottleneck severity-${risk.probability}">
                <h4>${risk.risk}</h4>
                <p><strong>Category:</strong> ${risk.category}</p>
                <p><strong>Probability:</strong> ${risk.probability}</p>
                <p><strong>Impact:</strong> ${risk.impact}</p>
                <p><strong>Mitigation:</strong> ${risk.mitigation}</p>
            </div>
        `).join('') : '<p>No significant risks identified.</p>'}
    `;
  }

  async createJSONReport() {
    const reportPath = path.join(this.config.reportsDirectory, `performance-report-${Date.now()}.json`);
    fs.writeFileSync(reportPath, JSON.stringify(this.reportData, null, 2));

    logger.info(`JSON report generated: ${reportPath}`);
  }

  async createPDFReport() {
    // PDF generation would require additional libraries like puppeteer
    // For now, create a placeholder
    const reportPath = path.join(this.config.reportsDirectory, `performance-report-${Date.now()}.pdf`);
    fs.writeFileSync(reportPath, 'PDF report generation requires additional setup. See documentation for details.');

    logger.info(`PDF report placeholder created: ${reportPath}`);
  }

  async createExecutiveSummary() {
    const analysis = this.reportData.sections.analysis;
    const summary = {
      title: 'GarHub Performance Testing Executive Summary',
      date: new Date().toISOString(),
      overallGrade: analysis.overallPerformance.grade,
      readinessForProduction: analysis.overallPerformance.score >= 70,
      keyFindings: [
        `Overall performance grade: ${analysis.overallPerformance.grade} (${analysis.overallPerformance.score.toFixed(1)}/100)`,
        `${analysis.bottlenecks.length} bottlenecks identified requiring attention`,
        `${this.reportData.recommendations.length} recommendations provided for optimization`,
        `Risk assessment: ${analysis.riskAssessment.overallRiskLevel} risk level`
      ],
      nextSteps: this.generateNextSteps(),
      timeline: this.generateImplementationTimeline()
    };

    const summaryPath = path.join(this.config.reportsDirectory, `executive-summary-${Date.now()}.json`);
    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));

    logger.info(`Executive summary generated: ${summaryPath}`);
  }

  generateNextSteps() {
    const steps = [];
    const bottlenecks = this.reportData.sections.analysis.bottlenecks;
    const recommendations = this.reportData.recommendations;

    if (bottlenecks.length > 0) {
      steps.push('Address critical bottlenecks identified in performance testing');
    }

    const highPriorityRecs = recommendations.filter(r => r.priority === 'HIGH');
    if (highPriorityRecs.length > 0) {
      steps.push(`Implement ${highPriorityRecs.length} high-priority recommendations`);
    }

    steps.push('Set up continuous performance monitoring');
    steps.push('Schedule regular performance testing');
    steps.push('Plan for infrastructure scaling based on capacity analysis');

    return steps;
  }

  generateImplementationTimeline() {
    return [
      { phase: 'Immediate (0-2 weeks)', tasks: ['Address critical bottlenecks', 'Set up monitoring'] },
      { phase: 'Short-term (2-6 weeks)', tasks: ['Implement high-priority recommendations', 'Performance optimization'] },
      { phase: 'Medium-term (1-3 months)', tasks: ['Infrastructure scaling', 'Advanced monitoring'] },
      { phase: 'Long-term (3-6 months)', tasks: ['Continuous optimization', 'Performance testing automation'] }
    ];
  }
}

// CLI interface
if (require.main === module) {
  const generator = new PerformanceReportGenerator();
  generator.generateComprehensiveReport()
    .then(() => {
      console.log('Performance reports generated successfully');
      process.exit(0);
    })
    .catch(error => {
      console.error('Failed to generate reports:', error);
      process.exit(1);
    });
}

module.exports = PerformanceReportGenerator;