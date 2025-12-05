#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

class ComprehensiveTestRunner {
  constructor() {
    this.startTime = Date.now();
    this.results = {
      phase1: { status: 'pending', results: {}, duration: 0 },
      phase2: { status: 'pending', results: {}, duration: 0 },
      phase3: { status: 'pending', results: {}, duration: 0 },
      phase4: { status: 'pending', results: {}, duration: 0 },
      overall: { score: 0, status: 'pending' }
    };
    this.testResultsDir = path.join(__dirname, '../test-results');
    this.ensureTestResultsDir();
  }

  ensureTestResultsDir() {
    if (!fs.existsSync(this.testResultsDir)) {
      fs.mkdirSync(this.testResultsDir, { recursive: true });
    }
  }

  log(message, phase = 'INFO') {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${phase}] ${message}`;
    console.log(logMessage);

    // Log to file
    const logFile = path.join(this.testResultsDir, 'test-execution.log');
    fs.appendFileSync(logFile, logMessage + '\n');
  }

  executeCommand(command, description, timeout = 300000) {
    this.log(`Starting: ${description}`);
    this.log(`Command: ${command}`);

    try {
      const startTime = Date.now();
      const output = execSync(command, {
        encoding: 'utf8',
        stdio: 'pipe',
        timeout: timeout
      });
      const duration = Date.now() - startTime;

      this.log(`Completed: ${description} (${duration}ms)`);
      return { success: true, output, duration };
    } catch (error) {
      this.log(`Failed: ${description} - ${error.message}`, 'ERROR');
      return {
        success: false,
        error: error.message,
        output: error.stdout,
        duration: 0
      };
    }
  }

  async runPhase1_EndToEndTesting() {
    this.log('\n🚀 Starting Phase 1: End-to-End Testing');
    const phaseStartTime = Date.now();

    try {
      // Setup test environment
      this.log('Setting up test environment...');
      this.executeCommand('npm run docker:test:down', 'Stop existing test containers');
      this.executeCommand('npm run docker:test', 'Start test environment', 120000);

      // Wait for services to be ready
      this.log('Waiting for services to be ready...');
      await this.sleep(30000);

      // Run database migrations and seed data
      this.executeCommand('npm run migrate:test', 'Run database migrations');
      this.executeCommand('npm run seed:test', 'Seed test data');

      // Run unit tests
      this.log('Running Unit Tests...');
      const unitTestResult = this.executeCommand('npm run test:unit', 'Unit Tests', 180000);
      this.results.phase1.results.unitTests = unitTestResult;

      // Run integration tests
      this.log('Running Integration Tests...');
      const integrationTestResult = this.executeCommand('npm run test:integration', 'Integration Tests', 240000);
      this.results.phase1.results.integrationTests = integrationTestResult;

      // Run end-to-end tests
      this.log('Running E2E Tests...');
      const e2eTestResult = this.executeCommand('npm run test:e2e', 'End-to-End Tests', 300000);
      this.results.phase1.results.e2eTests = e2eTestResult;

      // Calculate phase 1 score
      this.results.phase1.score = this.calculatePhaseScore(this.results.phase1.results);
      this.results.phase1.status = 'completed';
      this.results.phase1.duration = Date.now() - phaseStartTime;

      this.log(`Phase 1 completed with score: ${this.results.phase1.score}/100`);

    } catch (error) {
      this.log(`Phase 1 failed: ${error.message}`, 'ERROR');
      this.results.phase1.status = 'failed';
      this.results.phase1.duration = Date.now() - phaseStartTime;
    }
  }

  async runPhase2_SecurityValidation() {
    this.log('\n🔒 Starting Phase 2: Security Validation');
    const phaseStartTime = Date.now();

    try {
      // Run security audit
      this.log('Running Security Audit...');
      const securityAuditResult = this.executeCommand('npm run security:audit', 'Security Audit');
      this.results.phase2.results.securityAudit = securityAuditResult;

      // Run penetration testing
      this.log('Running Penetration Tests...');
      const penTestResult = this.executeCommand('node tests/security/penetration-test.js', 'Penetration Testing', 180000);
      this.results.phase2.results.penTesting = penTestResult;

      // Run OWASP ZAP scan
      this.log('Running OWASP ZAP Security Scan...');
      const zapResult = this.executeCommand('npm run security:zap', 'OWASP ZAP Scan', 300000);
      this.results.phase2.results.zapScan = zapResult;

      // Run dependency vulnerability scan
      this.log('Running Dependency Vulnerability Scan...');
      const depScanResult = this.executeCommand('npx snyk test --severity-threshold=medium', 'Dependency Scan', 120000);
      this.results.phase2.results.dependencyScan = depScanResult;

      // Calculate phase 2 score
      this.results.phase2.score = this.calculateSecurityScore(this.results.phase2.results);
      this.results.phase2.status = 'completed';
      this.results.phase2.duration = Date.now() - phaseStartTime;

      this.log(`Phase 2 completed with score: ${this.results.phase2.score}/100`);

    } catch (error) {
      this.log(`Phase 2 failed: ${error.message}`, 'ERROR');
      this.results.phase2.status = 'failed';
      this.results.phase2.duration = Date.now() - phaseStartTime;
    }
  }

  async runPhase3_QualityAssurance() {
    this.log('\n🔍 Starting Phase 3: Quality Assurance');
    const phaseStartTime = Date.now();

    try {
      // Run code quality checks
      this.log('Running Code Quality Checks...');
      const lintResult = this.executeCommand('npm run lint', 'ESLint Linting');
      this.results.phase3.results.linting = lintResult;

      // Run type checking
      this.log('Running TypeScript Type Checking...');
      const typeCheckResult = this.executeCommand('npm run typecheck', 'TypeScript Type Check');
      this.results.phase3.results.typeChecking = typeCheckResult;

      // Run code formatting check
      this.log('Running Code Formatting Check...');
      const formatResult = this.executeCommand('npx prettier --check .', 'Prettier Formatting Check');
      this.results.phase3.results.formatting = formatResult;

      // Calculate phase 3 score
      this.results.phase3.score = this.calculateQualityScore(this.results.phase3.results);
      this.results.phase3.status = 'completed';
      this.results.phase3.duration = Date.now() - phaseStartTime;

      this.log(`Phase 3 completed with score: ${this.results.phase3.score}/100`);

    } catch (error) {
      this.log(`Phase 3 failed: ${error.message}`, 'ERROR');
      this.results.phase3.status = 'failed';
      this.results.phase3.duration = Date.now() - phaseStartTime;
    }
  }

  async runPhase4_PerformanceTesting() {
    this.log('\n⚡ Starting Phase 4: Performance Testing');
    const phaseStartTime = Date.now();

    try {
      // Run local load testing
      this.log('Running Local Load Testing...');
      const loadTestResult = this.executeCommand('npm run test:performance', 'Local Load Testing', 600000);
      this.results.phase4.results.loadTesting = loadTestResult;

      // Run database performance tests
      this.log('Running Database Performance Tests...');
      const dbPerfResult = this.executeCommand('node scripts/database-benchmark.js', 'Database Performance', 120000);
      this.results.phase4.results.databasePerformance = dbPerfResult;

      // Run API performance tests
      this.log('Running API Performance Tests...');
      const apiPerfResult = this.executeCommand('node scripts/api-benchmark.js', 'API Performance', 180000);
      this.results.phase4.results.apiPerformance = apiPerfResult;

      // Calculate phase 4 score
      this.results.phase4.score = this.calculatePerformanceScore(this.results.phase4.results);
      this.results.phase4.status = 'completed';
      this.results.phase4.duration = Date.now() - phaseStartTime;

      this.log(`Phase 4 completed with score: ${this.results.phase4.score}/100`);

    } catch (error) {
      this.log(`Phase 4 failed: ${error.message}`, 'ERROR');
      this.results.phase4.status = 'failed';
      this.results.phase4.duration = Date.now() - phaseStartTime;
    }
  }

  calculatePhaseScore(results) {
    let totalScore = 0;
    let weightSum = 0;

    if (results.unitTests) {
      const unitScore = results.unitTests.success ? 90 : 0;
      totalScore += unitScore * 0.3;
      weightSum += 0.3;
    }

    if (results.integrationTests) {
      const intScore = results.integrationTests.success ? 85 : 0;
      totalScore += intScore * 0.3;
      weightSum += 0.3;
    }

    if (results.e2eTests) {
      const e2eScore = results.e2eTests.success ? 95 : 0;
      totalScore += e2eScore * 0.4;
      weightSum += 0.4;
    }

    return weightSum > 0 ? Math.round(totalScore / weightSum) : 0;
  }

  calculateSecurityScore(results) {
    let score = 100;
    const deductions = [];

    if (results.securityAudit && !results.securityAudit.success) {
      score -= 20;
      deductions.push('Security Audit Issues');
    }

    if (results.penTesting && !results.penTesting.success) {
      score -= 30;
      deductions.push('Penetration Test Issues');
    }

    if (results.zapScan && !results.zapScan.success) {
      score -= 25;
      deductions.push('OWASP ZAP Issues');
    }

    if (results.dependencyScan && !results.dependencyScan.success) {
      score -= 15;
      deductions.push('Dependency Vulnerabilities');
    }

    return Math.max(0, score);
  }

  calculateQualityScore(results) {
    let score = 100;

    if (results.linting && !results.linting.success) {
      score -= 30;
    }

    if (results.typeChecking && !results.typeChecking.success) {
      score -= 40;
    }

    if (results.formatting && !results.formatting.success) {
      score -= 20;
    }

    return Math.max(0, score);
  }

  calculatePerformanceScore(results) {
    let totalScore = 0;
    let weightSum = 0;

    if (results.loadTesting) {
      const loadScore = results.loadTesting.success ? 80 : 0;
      totalScore += loadScore * 0.4;
      weightSum += 0.4;
    }

    if (results.databasePerformance) {
      const dbScore = results.databasePerformance.success ? 90 : 0;
      totalScore += dbScore * 0.3;
      weightSum += 0.3;
    }

    if (results.apiPerformance) {
      const apiScore = results.apiPerformance.success ? 85 : 0;
      totalScore += apiScore * 0.3;
      weightSum += 0.3;
    }

    return weightSum > 0 ? Math.round(totalScore / weightSum) : 0;
  }

  calculateOverallScore() {
    const phaseWeights = {
      phase1: 0.35, // E2E Testing
      phase2: 0.30, // Security
      phase3: 0.15, // Quality
      phase4: 0.20  // Performance
    };

    let totalScore = 0;
    for (const [phase, weight] of Object.entries(phaseWeights)) {
      totalScore += (this.results[phase].score || 0) * weight;
    }

    this.results.overall.score = Math.round(totalScore);

    if (this.results.overall.score >= 95) {
      this.results.overall.status = 'excellent';
    } else if (this.results.overall.score >= 85) {
      this.results.overall.status = 'good';
    } else if (this.results.overall.score >= 70) {
      this.results.overall.status = 'acceptable';
    } else {
      this.results.overall.status = 'needs_improvement';
    }
  }

  generateFinalReport() {
    const totalDuration = Date.now() - this.startTime;
    const report = {
      timestamp: new Date().toISOString(),
      totalDuration: totalDuration,
      summary: {
        overallScore: this.results.overall.score,
        status: this.results.overall.status,
        phasesCompleted: Object.values(this.results).filter(r => r.status === 'completed').length - 1, // Exclude overall
        totalPhases: 4
      },
      phases: this.results,
      recommendations: this.generateRecommendations(),
      productionReadiness: this.assessProductionReadiness()
    };

    // Save detailed report
    const reportPath = path.join(this.testResultsDir, 'comprehensive-test-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    // Generate human-readable summary
    this.generateSummaryReport(report);

    return report;
  }

  generateRecommendations() {
    const recommendations = [];

    if (this.results.phase1.score < 90) {
      recommendations.push({
        phase: 'End-to-End Testing',
        priority: 'high',
        action: 'Review and fix failing E2E tests'
      });
    }

    if (this.results.phase2.score < 95) {
      recommendations.push({
        phase: 'Security',
        priority: 'critical',
        action: 'Address security vulnerabilities immediately'
      });
    }

    if (this.results.phase3.score < 85) {
      recommendations.push({
        phase: 'Code Quality',
        priority: 'medium',
        action: 'Improve code quality and fix linting issues'
      });
    }

    if (this.results.phase4.score < 80) {
      recommendations.push({
        phase: 'Performance',
        priority: 'high',
        action: 'Optimize performance bottlenecks'
      });
    }

    return recommendations;
  }

  assessProductionReadiness() {
    const criteria = {
      minimumScore: 85,
      securityScore: 95,
      e2eScore: 90,
      noCriticalVulns: true,
      allPhasesCompleted: Object.values(this.results).filter(r => r.status === 'completed').length >= 4
    };

    const isReady =
      this.results.overall.score >= criteria.minimumScore &&
      this.results.phase2.score >= criteria.securityScore &&
      this.results.phase1.score >= criteria.e2eScore &&
      criteria.allPhasesCompleted;

    return {
      ready: isReady,
      criteria: criteria,
      blockers: isReady ? [] : this.identifyBlockers()
    };
  }

  identifyBlockers() {
    const blockers = [];

    if (this.results.phase2.score < 95) {
      blockers.push('Security score below threshold');
    }

    if (this.results.phase1.score < 90) {
      blockers.push('E2E testing score below threshold');
    }

    const failedPhases = Object.entries(this.results)
      .filter(([key, value]) => key !== 'overall' && value.status === 'failed')
      .map(([key]) => key);

    if (failedPhases.length > 0) {
      blockers.push(`Failed phases: ${failedPhases.join(', ')}`);
    }

    return blockers;
  }

  generateSummaryReport(report) {
    const summary = `
# GarHub Comprehensive Testing Report

## Executive Summary
- **Overall Score**: ${report.summary.overallScore}/100 (${report.summary.status})
- **Total Duration**: ${Math.round(report.totalDuration / 1000 / 60)} minutes
- **Phases Completed**: ${report.summary.phasesCompleted}/${report.summary.totalPhases}
- **Production Ready**: ${report.productionReadiness.ready ? '✅ YES' : '❌ NO'}

## Phase Results

### Phase 1: End-to-End Testing
- **Score**: ${this.results.phase1.score}/100
- **Status**: ${this.results.phase1.status}
- **Duration**: ${Math.round(this.results.phase1.duration / 1000 / 60)} minutes

### Phase 2: Security Validation
- **Score**: ${this.results.phase2.score}/100
- **Status**: ${this.results.phase2.status}
- **Duration**: ${Math.round(this.results.phase2.duration / 1000 / 60)} minutes

### Phase 3: Quality Assurance
- **Score**: ${this.results.phase3.score}/100
- **Status**: ${this.results.phase3.status}
- **Duration**: ${Math.round(this.results.phase3.duration / 1000 / 60)} minutes

### Phase 4: Performance Testing
- **Score**: ${this.results.phase4.score}/100
- **Status**: ${this.results.phase4.status}
- **Duration**: ${Math.round(this.results.phase4.duration / 1000 / 60)} minutes

## Recommendations
${report.recommendations.map(r => `- **${r.phase}** (${r.priority}): ${r.action}`).join('\n')}

## Production Readiness
${report.productionReadiness.ready ?
  '🎉 System is READY for production deployment!' :
  '⚠️ System is NOT ready for production. Address the following blockers:\n' +
  report.productionReadiness.blockers.map(b => `- ${b}`).join('\n')}

---
*Report generated at ${report.timestamp}*
*Detailed results available in test-results/comprehensive-test-report.json*
    `;

    const summaryPath = path.join(this.testResultsDir, 'test-summary.md');
    fs.writeFileSync(summaryPath, summary);

    console.log('\n' + summary);
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async runAll() {
    console.log('🧪 Starting GarHub Comprehensive Testing Suite');
    console.log('=================================================');

    try {
      await this.runPhase1_EndToEndTesting();
      await this.runPhase2_SecurityValidation();
      await this.runPhase3_QualityAssurance();
      await this.runPhase4_PerformanceTesting();

      this.calculateOverallScore();
      const report = this.generateFinalReport();

      console.log('\n🎉 Comprehensive Testing Completed!');
      console.log(`Final Score: ${this.results.overall.score}/100`);
      console.log(`Status: ${this.results.overall.status.toUpperCase()}`);
      console.log(`Production Ready: ${report.productionReadiness.ready ? '✅ YES' : '❌ NO'}`);

      // Cleanup test environment
      this.log('Cleaning up test environment...');
      this.executeCommand('npm run docker:test:down', 'Stop test containers');

      return report;

    } catch (error) {
      this.log(`Test suite failed: ${error.message}`, 'ERROR');
      throw error;
    }
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  const runner = new ComprehensiveTestRunner();
  runner.runAll().catch(error => {
    console.error('Test execution failed:', error);
    process.exit(1);
  });
}

module.exports = ComprehensiveTestRunner;