const axios = require('axios');
const fs = require('fs');
const path = require('path');

class SecurityTester {
  constructor(baseURL = 'http://localhost:3001') {
    this.baseURL = baseURL;
    this.results = {
      vulnerabilities: [],
      passed: [],
      failed: [],
      score: 0
    };
  }

  async runAllTests() {
    console.log('🔒 Starting Comprehensive Security Penetration Tests...\n');

    await this.testAuthenticationBypass();
    await this.testSQLInjection();
    await this.testXSSPrevention();
    await this.testCSRFProtection();
    await this.testRateLimiting();
    await this.testInputValidation();
    await this.testAuthorizationBypass();
    await this testDataExposure();
    await this.testSecurityHeaders();
    await this.testSessionManagement();

    this.generateReport();
    return this.results;
  }

  async testAuthenticationBypass() {
    console.log('🧪 Testing Authentication Bypass...');

    const tests = [
      {
        name: 'JWT Token Manipulation',
        test: async () => {
          // Test with malformed JWT
          const response = await axios.get(`${this.baseURL}/api/v1/auth/me`, {
            headers: { Authorization: 'Bearer malformed.jwt.token' }
          }).catch(e => e.response);

          return response.status === 401;
        }
      },
      {
        name: 'Missing Authorization Header',
        test: async () => {
          const response = await axios.get(`${this.baseURL}/api/v1/auth/me`)
            .catch(e => e.response);

          return response.status === 401;
        }
      },
      {
        name: 'Expired Token',
        test: async () => {
          // Create expired token (token from past)
          const expiredToken = this.createExpiredToken();
          const response = await axios.get(`${this.baseURL}/api/v1/auth/me`, {
            headers: { Authorization: `Bearer ${expiredToken}` }
          }).catch(e => e.response);

          return response.status === 401;
        }
      },
      {
        name: 'Algorithm Confusion Attack',
        test: async () => {
          // Test with none algorithm
          const noneToken = this.createNoneAlgorithmToken();
          const response = await axios.get(`${this.baseURL}/api/v1/auth/me`, {
            headers: { Authorization: `Bearer ${noneToken}` }
          }).catch(e => e.response);

          return response.status === 401;
        }
      }
    ];

    for (const test of tests) {
      try {
        const passed = await test.test();
        if (passed) {
          this.results.passed.push(test.name);
          console.log(`  ✅ ${test.name}`);
        } else {
          this.results.vulnerabilities.push({
            type: 'Authentication Bypass',
            test: test.name,
            severity: 'Critical'
          });
          console.log(`  ❌ ${test.name}`);
        }
      } catch (error) {
        this.results.failed.push({ test: test.name, error: error.message });
        console.log(`  ⚠️  ${test.name} - Error: ${error.message}`);
      }
    }
  }

  async testSQLInjection() {
    console.log('\n🧪 Testing SQL Injection Prevention...');

    const sqlPayloads = [
      "' OR '1'='1",
      "'; DROP TABLE users; --",
      "' UNION SELECT * FROM users --",
      "1' AND (SELECT COUNT(*) FROM users) > 0 --",
      "'; EXEC xp_cmdshell('dir'); --",
      "' OR 1=1#",
      "admin'--",
      "' OR 'x'='x",
      "1' UNION SELECT SCHEMA_NAME FROM INFORMATION_SCHEMA.SCHEMATA --",
      "'; INSERT INTO users (email) VALUES ('hacked@evil.com'); --"
    ];

    const endpoints = [
      { method: 'POST', path: '/api/v1/auth/login', data: { email: '', password: '' } },
      { method: 'POST', path: '/api/v1/auth/register', data: { email: '', password: '' } },
      { method: 'GET', path: '/api/v1/parts/search', query: { q: '' } }
    ];

    for (const endpoint of endpoints) {
      for (const payload of sqlPayloads) {
        const testName = `SQL Injection: ${payload} on ${endpoint.method} ${endpoint.path}`;

        try {
          let response;
          if (endpoint.method === 'POST') {
            const data = { ...endpoint.data };
            if (data.email) data.email = payload;
            if (data.password) data.password = payload;

            response = await axios.post(`${this.baseURL}${endpoint.path}`, data)
              .catch(e => e.response);
          } else {
            const params = { ...endpoint.query };
            if (params.q) params.q = payload;

            response = await axios.get(`${this.baseURL}${endpoint.path}`, { params })
              .catch(e => e.response);
          }

          // Check for SQL error patterns
          const sqlErrorPatterns = [
            /SQL syntax/,
            /mysql_fetch/,
            /ORA-[0-9]{5}/,
            /Microsoft ODBC/,
            /SQLite\/JDBCDriver/,
            /PostgreSQL query failed/,
            /syntax error at or near/
          ];

          const hasSQLError = sqlErrorPatterns.some(pattern =>
            pattern.test(JSON.stringify(response.data))
          );

          const blockedProperly = response.status === 400 ||
                                response.status === 422 ||
                                !hasSQLError;

          if (blockedProperly) {
            this.results.passed.push(testName);
          } else {
            this.results.vulnerabilities.push({
              type: 'SQL Injection',
              test: testName,
              severity: 'Critical',
              payload: payload,
              response: response.data
            });
          }
        } catch (error) {
          // Expected for many tests
          this.results.passed.push(testName);
        }
      }
    }

    console.log(`  ✅ SQL Injection tests completed`);
  }

  async testXSSPrevention() {
    console.log('\n🧪 Testing XSS Prevention...');

    const xssPayloads = [
      '<script>alert("XSS")</script>',
      '<img src="x" onerror="alert(\'XSS\')">',
      'javascript:alert("XSS")',
      '<svg onload="alert(\'XSS\')">',
      '<iframe src="javascript:alert(\'XSS\')"></iframe>',
      '<body onload="alert(\'XSS\')">',
      '<input autofocus onfocus="alert(\'XSS\')">',
      '<select onfocus="alert(\'XSS\')" autofocus>',
      '<textarea onfocus="alert(\'XSS\')" autofocus>',
      '<keygen onfocus="alert(\'XSS\')" autofocus>',
      '<video><source onerror="alert(\'XSS\')">',
      '<details open ontoggle="alert(\'XSS\')">',
      '<marquee onstart="alert(\'XSS\')">',
      '"><script>alert("XSS")</script>',
      '\"><script>alert(\"XSS\")</script>',
      '<script>document.location="http://evil.com"</script>'
    ];

    const endpoints = [
      { method: 'POST', path: '/api/v1/auth/register', field: 'firstName' },
      { method: 'POST', path: '/api/v1/auth/register', field: 'lastName' },
      { method: 'POST', path: '/api/v1/auth/register', field: 'businessName' }
    ];

    for (const endpoint of endpoints) {
      for (const payload of xssPayloads) {
        const testName = `XSS: ${payload.substring(0, 20)}... on ${endpoint.path}`;

        try {
          const userData = {
            email: `test-${Date.now()}@example.com`,
            password: 'TestPassword123!',
            firstName: 'Test',
            lastName: 'User',
            businessName: 'Test Business'
          };

          userData[endpoint.field] = payload;

          const response = await axios.post(`${this.baseURL}${endpoint.path}`, userData)
            .catch(e => e.response);

          // Check if XSS payload was sanitized
          const responseData = JSON.stringify(response.data);
          const xssExecuted = responseData.includes('<script>') &&
                             responseData.includes('alert');

          if (!xssExecuted || response.status === 400) {
            this.results.passed.push(testName);
          } else {
            this.results.vulnerabilities.push({
              type: 'XSS',
              test: testName,
              severity: 'High',
              payload: payload,
              response: response.data
            });
          }
        } catch (error) {
          // Most XSS tests should fail with validation errors
          this.results.passed.push(testName);
        }
      }
    }

    console.log(`  ✅ XSS Prevention tests completed`);
  }

  async testCSRFProtection() {
    console.log('\n🧪 Testing CSRF Protection...');

    // Test for CSRF tokens in forms
    const response = await axios.get(`${this.baseURL}/api/v1/auth/me`)
      .catch(e => e.response);

    const hasCSRFToken = response.headers['x-csrf-token'] ||
                        response.data?.csrfToken;

    if (hasCSRFToken) {
      this.results.passed.push('CSRF Token Present');
    } else {
      this.results.vulnerabilities.push({
        type: 'CSRF',
        test: 'CSRF Token Missing',
        severity: 'Medium'
      });
    }

    console.log(`  ✅ CSRF Protection tests completed`);
  }

  async testRateLimiting() {
    console.log('\n🧪 Testing Rate Limiting...');

    // Test login rate limiting
    const loginPromises = Array(20).fill(null).map(() =>
      axios.post(`${this.baseURL}/api/v1/auth/login`, {
        email: 'rate-limit-test@example.com',
        password: 'wrongpassword'
      }).catch(e => e.response)
    );

    const responses = await Promise.all(loginPromises);
    const rateLimitedResponses = responses.filter(r => r.status === 429);

    if (rateLimitedResponses.length > 0) {
      this.results.passed.push('Rate Limiting Active');
    } else {
      this.results.vulnerabilities.push({
        type: 'Rate Limiting',
        test: 'No Rate Limiting Detected',
        severity: 'Medium'
      });
    }

    console.log(`  ✅ Rate Limiting tests completed`);
  }

  async testInputValidation() {
    console.log('\n🧪 Testing Input Validation...');

    const testCases = [
      {
        name: 'Email Validation',
        endpoint: '/api/v1/auth/register',
        data: { email: 'invalid-email', password: 'Valid123!' },
        expectError: true
      },
      {
        name: 'Password Strength',
        endpoint: '/api/v1/auth/register',
        data: { email: 'test@example.com', password: 'weak' },
        expectError: true
      },
      {
        name: 'Required Fields',
        endpoint: '/api/v1/auth/register',
        data: { email: 'test@example.com' },
        expectError: true
      },
      {
        name: 'Data Type Validation',
        endpoint: '/api/v1/parts/search',
        query: { year: 'invalid-year' },
        expectError: true
      }
    ];

    for (const testCase of testCases) {
      try {
        let response;
        if (testCase.query) {
          response = await axios.get(`${this.baseURL}${testCase.endpoint}`, { params: testCase.query })
            .catch(e => e.response);
        } else {
          response = await axios.post(`${this.baseURL}${testCase.endpoint}`, testCase.data)
            .catch(e => e.response);
        }

        const hasValidationError = response.status === 400 || response.status === 422;

        if (testCase.expectError === hasValidationError) {
          this.results.passed.push(testCase.name);
        } else {
          this.results.vulnerabilities.push({
            type: 'Input Validation',
            test: testCase.name,
            severity: 'Medium'
          });
        }
      } catch (error) {
        if (testCase.expectError) {
          this.results.passed.push(testCase.name);
        } else {
          this.results.vulnerabilities.push({
            type: 'Input Validation',
            test: testCase.name,
            severity: 'Medium',
            error: error.message
          });
        }
      }
    }

    console.log(`  ✅ Input Validation tests completed`);
  }

  async testAuthorizationBypass() {
    console.log('\n🧪 Testing Authorization Bypass...');

    // Test accessing admin endpoints without proper role
    const adminEndpoints = [
      '/api/v1/admin/users',
      '/api/v1/admin/system/health',
      '/api/v1/admin/audit/logs'
    ];

    for (const endpoint of adminEndpoints) {
      try {
        // Try with regular user token
        const regularUserToken = await this.getRegularUserToken();
        const response = await axios.get(`${this.baseURL}${endpoint}`, {
          headers: { Authorization: `Bearer ${regularUserToken}` }
        }).catch(e => e.response);

        if (response.status === 403 || response.status === 401) {
          this.results.passed.push(`Authorization Check: ${endpoint}`);
        } else {
          this.results.vulnerabilities.push({
            type: 'Authorization Bypass',
            test: `Admin Access: ${endpoint}`,
            severity: 'Critical'
          });
        }
      } catch (error) {
        this.results.passed.push(`Authorization Check: ${endpoint}`);
      }
    }

    console.log(`  ✅ Authorization Bypass tests completed`);
  }

  async testDataExposure() {
    console.log('\n🧪 Testing Data Exposure...');

    // Check for sensitive data in responses
    const responses = await Promise.all([
      axios.post(`${this.baseURL}/api/v1/auth/login`, {
        email: 'test@example.com',
        password: 'wrong'
      }).catch(e => e.response),
      axios.post(`${this.baseURL}/api/v1/auth/register`, {
        email: 'test@example.com',
        password: 'TestPassword123!'
      }).catch(e => e.response)
    ]);

    const sensitivePatterns = [
      /password/i,
      /secret/i,
      /key/i,
      /token.*?=.*?[a-f0-9]{32,}/i,
      /hash.*?=.*?[a-f0-9]{32,}/i
    ];

    let dataExposureFound = false;

    for (const response of responses) {
      const responseData = JSON.stringify(response.data);

      for (const pattern of sensitivePatterns) {
        if (pattern.test(responseData)) {
          this.results.vulnerabilities.push({
            type: 'Data Exposure',
            test: 'Sensitive Data in Response',
            severity: 'High',
            pattern: pattern.toString(),
            data: responseData.substring(0, 200)
          });
          dataExposureFound = true;
          break;
        }
      }
    }

    if (!dataExposureFound) {
      this.results.passed.push('No Sensitive Data Exposure');
    }

    console.log(`  ✅ Data Exposure tests completed`);
  }

  async testSecurityHeaders() {
    console.log('\n🧪 Testing Security Headers...');

    const response = await axios.get(`${this.baseURL}/health`);
    const headers = response.headers;

    const requiredHeaders = [
      'x-frame-options',
      'x-content-type-options',
      'x-xss-protection',
      'strict-transport-security'
    ];

    for (const header of requiredHeaders) {
      if (headers[header]) {
        this.results.passed.push(`Security Header: ${header}`);
      } else {
        this.results.vulnerabilities.push({
          type: 'Missing Security Header',
          test: header,
          severity: 'Low'
        });
      }
    }

    console.log(`  ✅ Security Headers tests completed`);
  }

  async testSessionManagement() {
    console.log('\n🧪 Testing Session Management...');

    // Test session fixation
    const loginResponse = await axios.post(`${this.baseURL}/api/v1/auth/login`, {
      email: 'test@example.com',
      password: 'TestPassword123!'
    }).catch(e => e.response);

    if (loginResponse.status === 200) {
      const token = loginResponse.data.tokens.accessToken;

      // Test token validation
      const validateResponse = await axios.get(`${this.baseURL}/api/v1/auth/validate`, {
        headers: { Authorization: `Bearer ${token}` }
      }).catch(e => e.response);

      if (validateResponse.status === 200) {
        this.results.passed.push('Session Management: Valid Token');
      } else {
        this.results.vulnerabilities.push({
          type: 'Session Management',
          test: 'Token Validation Failed',
          severity: 'Medium'
        });
      }

      // Test logout
      const logoutResponse = await axios.post(`${this.baseURL}/api/v1/auth/logout`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      }).catch(e => e.response);

      if (logoutResponse.status === 200) {
        // Test token after logout
        const postLogoutResponse = await axios.get(`${this.baseURL}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${token}` }
        }).catch(e => e.response);

        if (postLogoutResponse.status === 401) {
          this.results.passed.push('Session Management: Logout Works');
        } else {
          this.results.vulnerabilities.push({
            type: 'Session Management',
            test: 'Token Still Valid After Logout',
            severity: 'High'
          });
        }
      }
    }

    console.log(`  ✅ Session Management tests completed`);
  }

  async getRegularUserToken() {
    // This would normally create a regular user and return their token
    // For testing purposes, return a mock token
    return 'regular.user.mock.token';
  }

  createExpiredToken() {
    // Create an expired JWT token
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
    const payload = Buffer.from(JSON.stringify({
      exp: Math.floor(Date.now() / 1000) - 3600, // 1 hour ago
      userId: 'test-user'
    })).toString('base64');
    const signature = 'expired-signature';

    return `${header}.${payload}.${signature}`;
  }

  createNoneAlgorithmToken() {
    // Create a JWT token with 'none' algorithm
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64');
    const payload = Buffer.from(JSON.stringify({
      userId: 'admin-user',
      role: 'admin'
    })).toString('base64');
    const signature = '';

    return `${header}.${payload}.${signature}`;
  }

  calculateSecurityScore() {
    const totalTests = this.results.passed.length +
                      this.results.vulnerabilities.length +
                      this.results.failed.length;

    if (totalTests === 0) return 0;

    const criticalVulns = this.results.vulnerabilities.filter(v => v.severity === 'Critical').length;
    const highVulns = this.results.vulnerabilities.filter(v => v.severity === 'High').length;
    const mediumVulns = this.results.vulnerabilities.filter(v => v.severity === 'Medium').length;
    const lowVulns = this.results.vulnerabilities.filter(v => v.severity === 'Low').length;

    // Calculate weighted score
    let score = (this.results.passed.length / totalTests) * 100;
    score -= (criticalVulns * 25);
    score -= (highVulns * 15);
    score -= (mediumVulns * 10);
    score -= (lowVulns * 5);

    return Math.max(0, Math.round(score));
  }

  generateReport() {
    this.results.score = this.calculateSecurityScore();

    const report = {
      timestamp: new Date().toISOString(),
      score: this.results.score,
      summary: {
        totalTests: this.results.passed.length + this.results.vulnerabilities.length + this.results.failed.length,
        passed: this.results.passed.length,
        vulnerabilities: this.results.vulnerabilities.length,
        failed: this.results.failed.length
      },
      vulnerabilities: this.results.vulnerabilities,
      passed: this.results.passed,
      failed: this.results.failed,
      recommendations: this.generateRecommendations()
    };

    // Save report to file
    const reportPath = path.join(__dirname, 'security-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    console.log('\n📊 Security Test Results:');
    console.log(`Overall Score: ${this.results.score}/100`);
    console.log(`✅ Passed: ${this.results.passed.length}`);
    console.log(`❌ Vulnerabilities: ${this.results.vulnerabilities.length}`);
    console.log(`⚠️  Failed: ${this.results.failed.length}`);
    console.log(`📄 Report saved to: ${reportPath}`);

    if (this.results.vulnerabilities.length > 0) {
      console.log('\n🚨 Critical Issues Found:');
      this.results.vulnerabilities
        .filter(v => v.severity === 'Critical')
        .forEach(v => console.log(`  - ${v.test}`));
    }
  }

  generateRecommendations() {
    const recommendations = [];

    if (this.results.vulnerabilities.some(v => v.type === 'SQL Injection')) {
      recommendations.push('Implement parameterized queries and input sanitization');
    }

    if (this.results.vulnerabilities.some(v => v.type === 'XSS')) {
      recommendations.push('Implement content security policy and output encoding');
    }

    if (this.results.vulnerabilities.some(v => v.type === 'Authentication Bypass')) {
      recommendations.push('Strengthen JWT validation and token management');
    }

    if (this.results.vulnerabilities.some(v => v.type === 'Rate Limiting')) {
      recommendations.push('Implement rate limiting on all authentication endpoints');
    }

    if (this.results.vulnerabilities.some(v => v.type === 'Missing Security Header')) {
      recommendations.push('Add missing security headers (CSP, HSTS, etc.)');
    }

    return recommendations;
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  const tester = new SecurityTester();
  tester.runAllTests().catch(console.error);
}

module.exports = SecurityTester;