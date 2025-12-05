import { getConfig } from './config';

const config = getConfig();

export interface PaymentGatewayConfig {
  name: string;
  enabled: boolean;
  currencies: string[];
  supportedMethods: string[];
  features: string[];
}

export const PAYMENT_GATEWAYS: Record<string, PaymentGatewayConfig> = {
  moyasar: {
    name: 'Moyasar',
    enabled: config.paymentGateways.moyasar.enabled,
    currencies: ['SAR', 'AED', 'KWD', 'BHD', 'QAR', 'OMR'],
    supportedMethods: ['credit_card', 'apple_pay', 'stc_pay'],
    features: ['tokenization', '3d_secure', 'recurring_payments'],
  },
  tap: {
    name: 'Tap Payments',
    enabled: config.paymentGateways.tap.enabled,
    currencies: ['AED', 'SAR', 'KWD', 'BHD', 'QAR', 'OMR', 'EGP', 'JOD'],
    supportedMethods: ['credit_card', 'apple_pay', 'google_pay', 'stc_pay', 'knet'],
    features: ['tokenization', '3d_secure', 'installments'],
  },
  stripe: {
    name: 'Stripe',
    enabled: config.paymentGateways.stripe.enabled,
    currencies: ['AED', 'SAR', 'KWD', 'BHD', 'QAR', 'OMR', 'USD', 'EUR'],
    supportedMethods: ['credit_card', 'apple_pay', 'google_pay'],
    features: ['tokenization', '3d_secure', 'fraud_detection', 'dispute_management'],
  },
};

export interface PaymentMethod {
  id: string;
  name: string;
  displayName: string;
  gateway: string;
  type: 'credit_card' | 'digital_wallet' | 'bank_transfer' | 'cash_on_delivery';
  supportedCurrencies: string[];
  fees: {
    percentage?: number;
    fixed?: number;
  };
  limits: {
    min?: number;
    max?: number;
  };
  enabled: boolean;
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: 'moyasar_credit_card',
    name: 'moyasar_credit_card',
    displayName: 'Credit Card (Moyasar)',
    gateway: 'moyasar',
    type: 'credit_card',
    supportedCurrencies: ['SAR', 'AED', 'KWD', 'BHD', 'QAR', 'OMR'],
    fees: { percentage: 2.75, fixed: 1 },
    limits: { min: 1, max: 100000 },
    enabled: PAYMENT_GATEWAYS.moyasar.enabled,
  },
  {
    id: 'tap_credit_card',
    name: 'tap_credit_card',
    displayName: 'Credit Card (Tap)',
    gateway: 'tap',
    type: 'credit_card',
    supportedCurrencies: ['AED', 'SAR', 'KWD', 'BHD', 'QAR', 'OMR'],
    fees: { percentage: 2.9, fixed: 1 },
    limits: { min: 1, max: 100000 },
    enabled: PAYMENT_GATEWAYS.tap.enabled,
  },
  {
    id: 'tap_knet',
    name: 'tap_knet',
    displayName: 'KNET (Tap)',
    gateway: 'tap',
    type: 'credit_card',
    supportedCurrencies: ['KWD'],
    fees: { percentage: 1.0, fixed: 0.25 },
    limits: { min: 0.5, max: 5000 },
    enabled: PAYMENT_GATEWAYS.tap.enabled,
  },
  {
    id: 'moyasar_stcpay',
    name: 'moyasar_stcpay',
    displayName: 'STC Pay (Moyasar)',
    gateway: 'moyasar',
    type: 'digital_wallet',
    supportedCurrencies: ['SAR'],
    fees: { percentage: 1.5 },
    limits: { min: 1, max: 20000 },
    enabled: PAYMENT_GATEWAYS.moyasar.enabled,
  },
  {
    id: 'bank_transfer',
    name: 'bank_transfer',
    displayName: 'Bank Transfer',
    gateway: 'manual',
    type: 'bank_transfer',
    supportedCurrencies: ['AED', 'SAR', 'KWD', 'BHD', 'QAR', 'OMR'],
    fees: { fixed: 0 },
    limits: { min: 100, max: 1000000 },
    enabled: true,
  },
  {
    id: 'cash_on_delivery',
    name: 'cash_on_delivery',
    displayName: 'Cash on Delivery',
    gateway: 'manual',
    type: 'cash_on_delivery',
    supportedCurrencies: ['AED', 'SAR', 'KWD', 'BHD', 'QAR', 'OMR'],
    fees: { fixed: 10 },
    limits: { min: 10, max: 10000 },
    enabled: true,
  },
];

export const getEnabledPaymentMethods = (currency: string): PaymentMethod[] => {
  return PAYMENT_METHODS.filter(
    method =>
      method.enabled &&
      method.supportedCurrencies.includes(currency) &&
      (method.gateway === 'manual' || PAYMENT_GATEWAYS[method.gateway].enabled)
  );
};

export const getPaymentGateway = (gatewayName: string): PaymentGatewayConfig | null => {
  return PAYMENT_GATEWAYS[gatewayName] || null;
};

export const getPaymentMethod = (methodId: string): PaymentMethod | null => {
  return PAYMENT_METHODS.find(method => method.id === methodId) || null;
};