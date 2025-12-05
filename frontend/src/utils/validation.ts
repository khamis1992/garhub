import { VALIDATION_PATTERNS } from './constants';

// Base validation interface
export interface ValidationResult {
  isValid: boolean;
  error?: string;
  field?: string;
}

export interface ValidationRule {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  custom?: (value: any) => string | undefined;
  message?: string;
}

// Common validation functions
export const validateRequired = (value: any, fieldName?: string): ValidationResult => {
  const isValid = value !== null && value !== undefined && value !== '' &&
                 (Array.isArray(value) ? value.length > 0 : true);

  return {
    isValid,
    error: isValid ? undefined : `${fieldName || 'This field'} is required`,
    field: fieldName,
  };
};

export const validateEmail = (email: string): ValidationResult => {
  if (!email) {
    return { isValid: false, error: 'Email is required', field: 'email' };
  }

  const isValid = VALIDATION_PATTERNS.EMAIL.test(email);
  return {
    isValid,
    error: isValid ? undefined : 'Please enter a valid email address',
    field: 'email',
  };
};

export const validatePassword = (password: string): ValidationResult => {
  if (!password) {
    return { isValid: false, error: 'Password is required', field: 'password' };
  }

  const errors: string[] = [];

  if (password.length < 8) {
    errors.push('at least 8 characters');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('one lowercase letter');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('one uppercase letter');
  }
  if (!/\d/.test(password)) {
    errors.push('one number');
  }
  if (!/[@$!%*?&]/.test(password)) {
    errors.push('one special character');
  }

  return {
    isValid: errors.length === 0 && VALIDATION_PATTERNS.PASSWORD.test(password),
    error: errors.length > 0 ? `Password must contain ${errors.join(', ')}` : undefined,
    field: 'password',
  };
};

export const validateConfirmPassword = (
  password: string,
  confirmPassword: string
): ValidationResult => {
  const isValid = password === confirmPassword;

  return {
    isValid,
    error: isValid ? undefined : 'Passwords do not match',
    field: 'confirmPassword',
  };
};

export const validatePhone = (phone: string): ValidationResult => {
  if (!phone) {
    return { isValid: false, error: 'Phone number is required', field: 'phone' };
  }

  const isValid = VALIDATION_PATTERNS.PHONE.test(phone);
  return {
    isValid,
    error: isValid ? undefined : 'Please enter a valid phone number',
    field: 'phone',
  };
};

export const validateVIN = (vin: string): ValidationResult => {
  if (!vin) {
    return { isValid: false, error: 'VIN is required', field: 'vin' };
  }

  const cleanedVin = vin.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const isValid = VALIDATION_PATTERNS.VIN.test(cleanedVin);

  return {
    isValid,
    error: isValid ? undefined : 'Please enter a valid 17-character VIN',
    field: 'vin',
  };
};

export const validatePartNumber = (partNumber: string): ValidationResult => {
  if (!partNumber) {
    return { isValid: false, error: 'Part number is required', field: 'partNumber' };
  }

  const isValid = VALIDATION_PATTERNS.PART_NUMBER.test(partNumber);
  return {
    isValid,
    error: isValid ? undefined : 'Please enter a valid part number',
    field: 'partNumber',
  };
};

export const validateUrl = (url: string): ValidationResult => {
  if (!url) {
    return { isValid: false, error: 'URL is required', field: 'url' };
  }

  const isValid = VALIDATION_PATTERNS.URL.test(url);
  return {
    isValid,
    error: isValid ? undefined : 'Please enter a valid URL (https://...)',
    field: 'url',
  };
};

export const validateNumber = (
  value: string | number,
  options: {
    min?: number;
    max?: number;
    required?: boolean;
    fieldName?: string;
  } = {}
): ValidationResult => {
  const { min, max, required = false, fieldName = 'This field' } = options;

  if (!value && required) {
    return { isValid: false, error: `${fieldName} is required`, field: fieldName };
  }

  if (!value && !required) {
    return { isValid: true };
  }

  const numValue = typeof value === 'string' ? parseFloat(value) : value;

  if (isNaN(numValue)) {
    return { isValid: false, error: `${fieldName} must be a valid number`, field: fieldName };
  }

  if (min !== undefined && numValue < min) {
    return { isValid: false, error: `${fieldName} must be at least ${min}`, field: fieldName };
  }

  if (max !== undefined && numValue > max) {
    return { isValid: false, error: `${fieldName} must be no more than ${max}`, field: fieldName };
  }

  return { isValid: true };
};

export const validateText = (
  value: string,
  options: {
    minLength?: number;
    maxLength?: number;
    required?: boolean;
    fieldName?: string;
    pattern?: RegExp;
    custom?: (value: string) => string | undefined;
  } = {}
): ValidationResult => {
  const {
    minLength,
    maxLength,
    required = false,
    fieldName = 'This field',
    pattern,
    custom,
  } = options;

  if (!value && required) {
    return { isValid: false, error: `${fieldName} is required`, field: fieldName };
  }

  if (!value && !required) {
    return { isValid: true };
  }

  if (minLength !== undefined && value.length < minLength) {
    return {
      isValid: false,
      error: `${fieldName} must be at least ${minLength} characters`,
      field: fieldName,
    };
  }

  if (maxLength !== undefined && value.length > maxLength) {
    return {
      isValid: false,
      error: `${fieldName} must be no more than ${maxLength} characters`,
      field: fieldName,
    };
  }

  if (pattern && !pattern.test(value)) {
    return {
      isValid: false,
      error: `${fieldName} format is invalid`,
      field: fieldName,
    };
  }

  if (custom) {
    const customError = custom(value);
    if (customError) {
      return { isValid: false, error: customError, field: fieldName };
    }
  }

  return { isValid: true };
};

// Form validation
export const validateForm = (
  data: Record<string, any>,
  rules: Record<string, ValidationRule>
): { isValid: boolean; errors: Record<string, string> } => {
  const errors: Record<string, string> = {};

  Object.keys(rules).forEach((field) => {
    const value = data[field];
    const rule = rules[field];
    let isValid = true;
    let error: string | undefined;

    // Required validation
    if (rule.required && !value) {
      isValid = false;
      error = `${field} is required`;
    } else if (value) {
      // Length validation for strings
      if (typeof value === 'string') {
        if (rule.minLength && value.length < rule.minLength) {
          isValid = false;
          error = `${field} must be at least ${rule.minLength} characters`;
        } else if (rule.maxLength && value.length > rule.maxLength) {
          isValid = false;
          error = `${field} must be no more than ${rule.maxLength} characters`;
        }
      }

      // Range validation for numbers
      if (typeof value === 'number' || (typeof value === 'string' && !isNaN(parseFloat(value)))) {
        const numValue = typeof value === 'string' ? parseFloat(value) : value;
        if (rule.min !== undefined && numValue < rule.min) {
          isValid = false;
          error = `${field} must be at least ${rule.min}`;
        } else if (rule.max !== undefined && numValue > rule.max) {
          isValid = false;
          error = `${field} must be no more than ${rule.max}`;
        }
      }

      // Pattern validation
      if (rule.pattern && typeof value === 'string' && !rule.pattern.test(value)) {
        isValid = false;
        error = rule.message || `${field} format is invalid`;
      }

      // Custom validation
      if (isValid && rule.custom) {
        const customError = rule.custom(value);
        if (customError) {
          isValid = false;
          error = customError;
        }
      }
    }

    if (!isValid && error) {
      errors[field] = error;
    }
  });

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

// Specific business validations
export const validateVehicleCompatibility = (
  compatibility: {
    make: string;
    model: string;
    year: number;
    trim?: string;
    engine?: string;
  }
): ValidationResult => {
  const errors: string[] = [];

  if (!compatibility.make) {
    errors.push('Vehicle make is required');
  }
  if (!compatibility.model) {
    errors.push('Vehicle model is required');
  }
  if (!compatibility.year || compatibility.year < 1900 || compatibility.year > new Date().getFullYear() + 1) {
    errors.push('Valid vehicle year is required');
  }

  return {
    isValid: errors.length === 0,
    error: errors.length > 0 ? errors.join(', ') : undefined,
    field: 'compatibility',
  };
};

export const validatePricing = (
  pricing: {
    listPrice: number;
    salePrice?: number;
    costPrice?: number;
  }
): ValidationResult => {
  const errors: string[] = [];

  if (!pricing.listPrice || pricing.listPrice <= 0) {
    errors.push('List price must be greater than 0');
  }

  if (pricing.salePrice && pricing.salePrice < 0) {
    errors.push('Sale price cannot be negative');
  }

  if (pricing.costPrice && pricing.costPrice < 0) {
    errors.push('Cost price cannot be negative');
  }

  if (pricing.salePrice && pricing.costPrice && pricing.salePrice < pricing.costPrice) {
    errors.push('Sale price cannot be less than cost price');
  }

  return {
    isValid: errors.length === 0,
    error: errors.length > 0 ? errors.join(', ') : undefined,
    field: 'pricing',
  };
};

export const validateInventory = (
  inventory: {
    quantity: number;
    reorderPoint: number;
    maxStock: number;
  }
): ValidationResult => {
  const errors: string[] = [];

  if (inventory.quantity < 0) {
    errors.push('Quantity cannot be negative');
  }

  if (inventory.reorderPoint < 0) {
    errors.push('Reorder point cannot be negative');
  }

  if (inventory.maxStock <= inventory.reorderPoint) {
    errors.push('Max stock must be greater than reorder point');
  }

  if (inventory.quantity > inventory.maxStock) {
    errors.push('Quantity cannot exceed max stock');
  }

  return {
    isValid: errors.length === 0,
    error: errors.length > 0 ? errors.join(', ') : undefined,
    field: 'inventory',
  };
};

export const validateFile = (
  file: File,
  options: {
    allowedTypes?: string[];
    maxSize?: number;
    required?: boolean;
  } = {}
): ValidationResult => {
  const { allowedTypes = [], maxSize = 10 * 1024 * 1024, required = false } = options;

  if (!file) {
    return required
      ? { isValid: false, error: 'File is required', field: 'file' }
      : { isValid: true };
  }

  const errors: string[] = [];

  // File type validation
  if (allowedTypes.length > 0 && !allowedTypes.includes(file.type)) {
    errors.push(`File type ${file.type} is not allowed`);
  }

  // File size validation
  if (file.size > maxSize) {
    const maxSizeMB = maxSize / (1024 * 1024);
    errors.push(`File size must be less than ${maxSizeMB}MB`);
  }

  return {
    isValid: errors.length === 0,
    error: errors.length > 0 ? errors.join(', ') : undefined,
    field: 'file',
  };
};

// Async validation
export const validateEmailUnique = async (email: string): Promise<ValidationResult> => {
  try {
    // This would make an API call to check if email exists
    const response = await fetch(`/api/auth/check-email?email=${encodeURIComponent(email)}`);
    const data = await response.json();

    return {
      isValid: !data.exists,
      error: data.exists ? 'Email is already registered' : undefined,
      field: 'email',
    };
  } catch (error) {
    return {
      isValid: true,
      error: 'Unable to verify email uniqueness',
      field: 'email',
    };
  }
};

export const validatePartNumberUnique = async (
  partNumber: string,
  excludeId?: string
): Promise<ValidationResult> => {
  try {
    const url = excludeId
      ? `/api/parts/check-part-number?partNumber=${encodeURIComponent(partNumber)}&excludeId=${excludeId}`
      : `/api/parts/check-part-number?partNumber=${encodeURIComponent(partNumber)}`;

    const response = await fetch(url);
    const data = await response.json();

    return {
      isValid: !data.exists,
      error: data.exists ? 'Part number already exists' : undefined,
      field: 'partNumber',
    };
  } catch (error) {
    return {
      isValid: true,
      error: 'Unable to verify part number uniqueness',
      field: 'partNumber',
    };
  }
};

// Utility functions
export const sanitizeInput = (input: string): string => {
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove potential HTML tags
    .replace(/javascript:/gi, '') // Remove potential JavaScript
    .replace(/on\w+=/gi, ''); // Remove potential event handlers
};

export const isValidUrl = (url: string): boolean => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

export const isValidDate = (date: string | Date): boolean => {
  const d = new Date(date);
  return d instanceof Date && !isNaN(d.getTime());
};

export const isValidCreditCard = (cardNumber: string): boolean => {
  // Remove spaces and dashes
  const cleaned = cardNumber.replace(/[\s-]/g, '');

  // Check if it contains only digits and has valid length
  if (!/^\d+$/.test(cleaned) || cleaned.length < 13 || cleaned.length > 19) {
    return false;
  }

  // Luhn algorithm
  let sum = 0;
  let isEven = false;

  for (let i = cleaned.length - 1; i >= 0; i--) {
    let digit = parseInt(cleaned[i], 10);

    if (isEven) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }

    sum += digit;
    isEven = !isEven;
  }

  return sum % 10 === 0;
};