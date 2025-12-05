import { CreatePaymentRequest } from '../models/Payment';
import { FRAUD_RULES, PCI_CONTROLS } from '../config/pci-compliance';
import { logger } from '../config/logger';
import { EventEmitter } from 'events';

export interface FraudDetectionResult {
  score: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  reasons: string[];
  recommendations: string[];
  blocked: boolean;
}

export interface FraudPattern {
  id: string;
  name: string;
  description: string;
  weight: number;
  enabled: boolean;
  conditions: {
    field: string;
    operator: 'equals' | 'not_equals' | 'greater_than' | 'less_than' | 'contains' | 'not_contains';
    value: any;
  }[];
}

export interface FraudAlert {
  id: string;
  type: 'payment' | 'account' | 'behavioral';
  severity: 'low' | 'medium' | 'high' | 'critical';
  userId?: string;
  paymentId?: string;
  description: string;
  data: Record<string, any>;
  createdAt: Date;
  reviewedAt?: Date;
  reviewedBy?: string;
  resolution?: 'false_positive' | 'confirmed_fraud' | 'investigating';
}

export class FraudDetectionService extends EventEmitter {
  private fraudPatterns: Map<string, FraudPattern> = new Map();
  private velocityTracker: Map<string, any[]> = new Map();

  constructor() {
    super();
    this.initializeFraudPatterns();
  }

  async analyzePayment(data: CreatePaymentRequest): Promise<FraudDetectionResult> {
    try {
      logger.info('Starting fraud analysis for payment', {
        orderId: data.orderId,
        amount: data.amount,
        currency: data.currency,
        gateway: data.gateway
      });

      const result: FraudDetectionResult = {
        score: 0,
        riskLevel: 'low',
        reasons: [],
        recommendations: [],
        blocked: false
      };

      // Run all fraud detection checks
      await Promise.all([
        this.checkVelocityRules(data, result),
        this.checkAmountRules(data, result),
        this.checkGeographicRules(data, result),
        this.checkDeviceRules(data, result),
        this.checkBehavioralRules(data, result),
        this.checkPatternMatching(data, result)
      ]);

      // Determine risk level and actions
      this.determineRiskLevel(result);

      // Log fraud detection result
      if (result.score > 0.5) {
        logger.warn('Potential fraud detected', {
          orderId: data.orderId,
          score: result.score,
          riskLevel: result.riskLevel,
          reasons: result.reasons
        });
      }

      // Emit fraud detection event
      this.emit('fraud-analysis-completed', { paymentData: data, result });

      return result;

    } catch (error) {
      logger.error('Error during fraud analysis', { error: error.message, data });
      throw error;
    }
  }

  async createFraudAlert(alert: Omit<FraudAlert, 'id' | 'createdAt'>): Promise<FraudAlert> {
    const fraudAlert: FraudAlert = {
      id: this.generateId(),
      createdAt: new Date(),
      ...alert
    };

    // Store alert (in real implementation, save to database)
    logger.warn('Fraud alert created', {
      alertId: fraudAlert.id,
      type: fraudAlert.type,
      severity: fraudAlert.severity,
      userId: fraudAlert.userId,
      paymentId: fraudAlert.paymentId
    });

    // Emit fraud alert event
    this.emit('fraud-alert-created', fraudAlert);

    // Send notifications for high/critical severity
    if (['high', 'critical'].includes(fraudAlert.severity)) {
      this.emit('high-severity-fraud-alert', fraudAlert);
    }

    return fraudAlert;
  }

  async updateFraudAlert(
    alertId: string,
    updates: {
      reviewedAt?: Date;
      reviewedBy?: string;
      resolution?: 'false_positive' | 'confirmed_fraud' | 'investigating';
    }
  ): Promise<void> {
    // Update alert in database (in real implementation)
    logger.info('Fraud alert updated', {
      alertId,
      ...updates
    });

    this.emit('fraud-alert-updated', { alertId, updates });
  }

  async getFraudAlerts(filters: {
    type?: string;
    severity?: string;
    startDate?: Date;
    endDate?: Date;
    userId?: string;
  } = {}): Promise<FraudAlert[]> {
    // Get alerts from database (in real implementation)
    // Placeholder implementation
    return [];
  }

  async updateFraudPatterns(patterns: FraudPattern[]): Promise<void> {
    for (const pattern of patterns) {
      this.fraudPatterns.set(pattern.id, pattern);
    }

    logger.info('Fraud patterns updated', { count: patterns.length });
    this.emit('fraud-patterns-updated', patterns);
  }

  async getFraudStatistics(options: {
    startDate: Date;
    endDate: Date;
  }): Promise<{
    totalAlerts: number;
    alertsBySeverity: Record<string, number>;
    alertsByType: Record<string, number>;
    blockedTransactions: number;
    falsePositives: number;
    confirmedFraud: number;
    averageRiskScore: number;
  }> {
    // Calculate statistics from alerts database
    // Placeholder implementation
    return {
      totalAlerts: 0,
      alertsBySeverity: {},
      alertsByType: {},
      blockedTransactions: 0,
      falsePositives: 0,
      confirmedFraud: 0,
      averageRiskScore: 0
    };
  }

  private initializeFraudPatterns(): void {
    // Initialize common fraud patterns
    const patterns: FraudPattern[] = [
      {
        id: 'high_value_transaction',
        name: 'High Value Transaction',
        description: 'Transaction amount exceeds threshold',
        weight: 0.3,
        enabled: true,
        conditions: [
          { field: 'amount', operator: 'greater_than', value: 10000 }
        ]
      },
      {
        id: 'rapid_transactions',
        name: 'Rapid Transactions',
        description: 'Multiple transactions within short time period',
        weight: 0.4,
        enabled: true,
        conditions: [
          { field: 'velocityCount', operator: 'greater_than', value: 5 }
        ]
      },
      {
        id: 'unusual_device',
        name: 'Unusual Device',
        description: 'Transaction from unrecognized device',
        weight: 0.2,
        enabled: true,
        conditions: [
          { field: 'newDevice', operator: 'equals', value: true }
        ]
      },
      {
        id: 'suspicious_country',
        name: 'Suspicious Country',
        description: 'Transaction from high-risk country',
        weight: 0.3,
        enabled: true,
        conditions: [
          { field: 'country', operator: 'contains', value: 'XX' }
        ]
      }
    ];

    for (const pattern of patterns) {
      this.fraudPatterns.set(pattern.id, pattern);
    }
  }

  private async checkVelocityRules(data: CreatePaymentRequest, result: FraudDetectionResult): Promise<void> {
    const userId = data.customerData?.email || data.orderId;
    const now = Date.now();
    const window = FRAUD_RULES.velocity.window;

    // Get existing transactions for this user
    const userTransactions = this.velocityTracker.get(userId) || [];
    const recentTransactions = userTransactions.filter(
      (t: any) => now - t.timestamp < window
    );

    // Add current transaction
    recentTransactions.push({
      timestamp: now,
      amount: data.amount,
      gateway: data.gateway
    });

    // Update tracker
    this.velocityTracker.set(userId, recentTransactions);

    // Check velocity rules
    if (recentTransactions.length > FRAUD_RULES.velocity.maxTransactions) {
      result.score += FRAUD_RULES.velocity.weight || 0.4;
      result.reasons.push(`Excessive transaction velocity: ${recentTransactions.length} transactions in ${window / 60000} minutes`);
      result.recommendations.push('Implement CAPTCHA or additional verification');
    }

    // Check total amount in window
    const totalAmount = recentTransactions.reduce((sum: number, t: any) => sum + t.amount, 0);
    if (totalAmount > FRAUD_RULES.velocity.maxAmount) {
      result.score += 0.3;
      result.reasons.push(`High total transaction amount: ${totalAmount} in velocity window`);
      result.recommendations.push('Manual review recommended');
    }

    // Check rapid transactions rule
    if (recentTransactions.length >= FRAUD_RULES.velocity.rapidTransactions) {
      result.score += 0.5;
      result.reasons.push('Rapid succession of transactions detected');
      result.recommendations.push('Block further transactions temporarily');
    }
  }

  private async checkAmountRules(data: CreatePaymentRequest, result: FraudDetectionResult): Promise<void> {
    // Check high value transactions
    if (data.amount > FRAUD_RULES.amount.highValueThreshold) {
      result.score += 0.3;
      result.reasons.push(`High value transaction: ${data.amount}`);
      result.recommendations.push('Additional verification required');
    }

    // Check round numbers (potential indicator of fraud)
    if (data.amount % 100 === 0 && data.amount > 1000) {
      result.score += 0.1;
      result.reasons.push('Round number transaction amount');
    }

    // Check for unusual amount patterns
    if (data.amount % 7 === 0 && data.amount > 777) {
      result.score += 0.15;
      result.reasons.push('Suspicious amount pattern detected');
    }
  }

  private async checkGeographicRules(data: CreatePaymentRequest, result: FraudDetectionResult): Promise<void> {
    // This would check IP-based geolocation and other geographic data
    // Placeholder implementation
    const ip = data.metadata?.ip;
    const country = data.metadata?.country;

    if (country && FRAUD_RULES.geographic.suspiciousCountries.includes(country)) {
      result.score += 0.4;
      result.reasons.push(`Transaction from high-risk country: ${country}`);
      result.recommendations.push('Enhanced verification required');
    }

    if (!FRAUD_RULES.geographic.allowedCountries.includes(country || 'AE')) {
      result.score += 0.5;
      result.reasons.push(`Transaction from unsupported country: ${country}`);
      result.recommendations.push('Transaction blocked - contact support');
    }
  }

  private async checkDeviceRules(data: CreatePaymentRequest, result: FraudDetectionResult): Promise<void> {
    // This would check device fingerprinting and user agent analysis
    const userAgent = data.metadata?.userAgent;
    const deviceId = data.metadata?.deviceId;

    // Check for suspicious user agents
    if (userAgent) {
      const suspiciousAgents = FRAUD_RULES.device.suspiciousUserAgents;
      const isSuspicious = suspiciousAgents.some(agent => userAgent.toLowerCase().includes(agent));

      if (isSuspicious) {
        result.score += 0.3;
        result.reasons.push('Suspicious user agent detected');
        result.recommendations.push('Additional verification required');
      }
    }

    // Check device limits (would require database lookup)
    const deviceCount = 1; // Placeholder
    if (deviceCount > FRAUD_RULES.device.maxDevicesPerUser) {
      result.score += 0.25;
      result.reasons.push('Exceeded device limit for user');
    }
  }

  private async checkBehavioralRules(data: CreatePaymentRequest, result: FraudDetectionResult): Promise<void> {
    // This would analyze user behavior patterns
    // Check for unusual timing
    const hour = new Date().getHours();
    if (hour >= 1 && hour <= 5) {
      result.score += 0.1;
      result.reasons.push('Unusual transaction time');
    }

    // Check for rapid address changes (would require historical data)
    const addressCount = 1; // Placeholder
    if (addressCount > 1 && FRAUD_RULES.behavioral.rapidAddressChanges) {
      result.score += 0.2;
      result.reasons.push('Multiple shipping addresses in short period');
    }

    // Check for multiple cards in session
    const cardsInSession = 1; // Placeholder
    if (cardsInSession > 1 && FRAUD_RULES.behavioral.multipleCardsInSession) {
      result.score += 0.3;
      result.reasons.push('Multiple payment cards used in session');
    }
  }

  private async checkPatternMatching(data: CreatePaymentRequest, result: FraudDetectionResult): Promise<void> {
    // Check against known fraud patterns
    for (const [id, pattern] of this.fraudPatterns) {
      if (!pattern.enabled) continue;

      const matches = this.evaluatePattern(pattern, data);
      if (matches) {
        result.score += pattern.weight;
        result.reasons.push(pattern.description);
        result.recommendations.push(`Review: ${pattern.name}`);
      }
    }
  }

  private evaluatePattern(pattern: FraudPattern, data: CreatePaymentRequest): boolean {
    // Evaluate all conditions in the pattern
    for (const condition of pattern.conditions) {
      if (!this.evaluateCondition(condition, data)) {
        return false;
      }
    }
    return true;
  }

  private evaluateCondition(
    condition: FraudPattern['conditions'][0],
    data: CreatePaymentRequest
  ): boolean {
    const value = this.getFieldValue(data, condition.field);

    switch (condition.operator) {
      case 'equals':
        return value === condition.value;
      case 'not_equals':
        return value !== condition.value;
      case 'greater_than':
        return Number(value) > Number(condition.value);
      case 'less_than':
        return Number(value) < Number(condition.value);
      case 'contains':
        return String(value).toLowerCase().includes(String(condition.value).toLowerCase());
      case 'not_contains':
        return !String(value).toLowerCase().includes(String(condition.value).toLowerCase());
      default:
        return false;
    }
  }

  private getFieldValue(data: CreatePaymentRequest, field: string): any {
    const parts = field.split('.');
    let value: any = data;

    for (const part of parts) {
      value = value?.[part];
    }

    return value;
  }

  private determineRiskLevel(result: FraudDetectionResult): void {
    if (result.score >= 0.8) {
      result.riskLevel = 'critical';
      result.blocked = true;
      result.recommendations.push('Transaction blocked - immediate review required');
    } else if (result.score >= 0.6) {
      result.riskLevel = 'high';
      result.blocked = true;
      result.recommendations.push('Transaction blocked - manual verification required');
    } else if (result.score >= 0.4) {
      result.riskLevel = 'medium';
      result.blocked = false;
      result.recommendations.push('Additional verification recommended');
    } else {
      result.riskLevel = 'low';
      result.blocked = false;
    }
  }

  private generateId(): string {
    return `fraud_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  }
}