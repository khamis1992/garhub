// PCI-DSS Level 1 Compliance Configuration
export interface PCIComplianceConfig {
  encryption: {
    algorithm: string;
    keySize: number;
    saltLength: number;
    iterations: number;
  };
  tokenization: {
    enabled: boolean;
    tokenExpiry: string;
    tokenLength: number;
    allowedChars: string;
  };
  logging: {
    maskSensitiveData: boolean;
    excludeFullCardNumbers: boolean;
    excludeCvv: boolean;
    excludeExpiryDates: boolean;
    logLevel: string;
  };
  validation: {
    require3DSecure: boolean;
    requireAVS: boolean;
    requireCVV: boolean;
    maxAttempts: number;
    lockoutDuration: number;
  };
  monitoring: {
    fraudDetection: boolean;
    anomalyDetection: boolean;
    realTimeMonitoring: boolean;
    alertThresholds: {
      failedAttempts: number;
      largeTransactions: number;
      rapidTransactions: number;
    };
  };
  storage: {
    encryptAllCardData: boolean;
    neverStoreCVV: boolean;
    limitedDataRetention: boolean;
    retentionPeriod: number;
  };
}

export const PCI_COMPLIANCE_CONFIG: PCIComplianceConfig = {
  encryption: {
    algorithm: 'aes-256-gcm',
    keySize: 32,
    saltLength: 16,
    iterations: 100000,
  },
  tokenization: {
    enabled: true,
    tokenExpiry: '1h',
    tokenLength: 32,
    allowedChars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
  },
  logging: {
    maskSensitiveData: true,
    excludeFullCardNumbers: true,
    excludeCvv: true,
    excludeExpiryDates: true,
    logLevel: 'error',
  },
  validation: {
    require3DSecure: true,
    requireAVS: true,
    requireCVV: true,
    maxAttempts: 3,
    lockoutDuration: 1800000, // 30 minutes
  },
  monitoring: {
    fraudDetection: true,
    anomalyDetection: true,
    realTimeMonitoring: true,
    alertThresholds: {
      failedAttempts: 5,
      largeTransactions: 10000,
      rapidTransactions: 5,
    },
  },
  storage: {
    encryptAllCardData: true,
    neverStoreCVV: true,
    limitedDataRetention: true,
    retentionPeriod: 90, // days
  },
};

export const SENSITIVE_DATA_PATTERNS = {
  creditCard: /\b(?:\d[ -]*?){13,16}\b/,
  cvv: /\b(?:cvv|cvc|cvn|security code)[\s:]*\d{3,4}\b/i,
  expiry: /\b(?:exp|expiry|expires)[\s:]*\d{2}[\/-]\d{2,4}\b/i,
  accountNumber: /\b(?:account|acc)[\s:]*\d{6,}\b/i,
  routingNumber: /\b(?:routing|rtn)[\s:]*\d{9}\b/i,
};

export const MASKED_REPLACEMENTS = {
  creditCard: (match: string) => {
    const clean = match.replace(/\D/g, '');
    return clean.length >= 4 ? `${clean.slice(0, 4)}${'*'.repeat(clean.length - 4)}` : match;
  },
  cvv: () => '***',
  expiry: () => '**/**',
  accountNumber: (match: string) => {
    const clean = match.replace(/\D/g, '');
    return clean.length >= 4 ? `${clean.slice(0, 4)}${'*'.repeat(clean.length - 4)}` : match;
  },
  routingNumber: () => '*****',
};

export const PCI_CONTROLS = {
  accessControl: {
    needToKnow: true,
    uniqueIdentifiers: true,
    physicalAccess: true,
    electronicAccess: true,
    leastPrivilege: true,
  },
  cardholderData: {
    renderingCardholderData: false,
    secureStorage: true,
    encryptionKeyManagement: true,
    dataRetention: true,
    secureDeletion: true,
  },
  networkSecurity: {
    firewall: true,
    secureProtocols: true,
    wirelessNetworks: true,
    networkSegmentation: true,
  },
  vulnerabilityManagement: {
    vulnerabilityTesting: true,
    penetrationTesting: true,
    intrusionDetection: true,
    patchManagement: true,
  },
  monitoring: {
    auditTrails: true,
    securityTesting: true,
    incidentResponse: true,
    loggingAndMonitoring: true,
  },
};

export const FRAUD_RULES = {
  velocity: {
    window: 300000, // 5 minutes
    maxTransactions: 3,
    maxAmount: 5000,
  },
  geographic: {
    allowedCountries: ['AE', 'SA', 'KW', 'BH', 'QA', 'OM'],
    suspiciousCountries: ['XX', 'ZZ'],
  },
  amount: {
    maxSingleTransaction: 100000,
    maxDailyTotal: 500000,
    highValueThreshold: 10000,
  },
  device: {
    maxDevicesPerUser: 3,
    suspiciousUserAgents: ['bot', 'crawler', 'scraper'],
    require2FAForNewDevices: true,
  },
  behavioral: {
    unusualTimePatterns: true,
    rapidAddressChanges: true,
    multipleCardsInSession: true,
  },
};