import { Router } from 'express';
import { body } from 'express-validator';
import { authController } from '../controllers/AuthController';
import { validateRequest } from '@shared/middleware/errorHandler';
import { authenticate } from '@shared/middleware/auth';
import securityMiddleware from '../middleware/security';

const router = Router();

// Enhanced validation rules with security requirements
const registerValidation = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail()
    .blacklist('<>{}[]|\\^`'),
  body('password')
    .isLength({ min: 12, max: 128 })
    .withMessage('Password must be between 12 and 128 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain uppercase, lowercase, number, and special character')
    .not()
    .matches(/(.)\1{2,}/)
    .withMessage('Password cannot contain 3 or more repeated characters in a row'),
  body('firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters')
    .blacklist('<>{}[]|\\^`'),
  body('lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters')
    .blacklist('<>{}[]|\\^`'),
  body('phone')
    .optional()
    .isMobilePhone('any')
    .withMessage('Please provide a valid phone number')
    .blacklist('<>{}[]|\\^`'),
  body('companyName')
    .optional()
    .trim()
    .isLength({ max: 255 })
    .withMessage('Company name must be less than 255 characters')
    .blacklist('<>{}[]|\\^`'),
  body('businessType')
    .optional()
    .isIn(['individual', 'sole_proprietorship', 'partnership', 'llc', 'corporation', 'government'])
    .withMessage('Invalid business type'),
  body('preferredLanguage')
    .optional()
    .isIn(['en', 'ar', 'ur', 'fa', 'hi'])
    .withMessage('Invalid language preference'),
  body('role')
    .optional()
    .isIn([
      'individual_buyer',
      'professional_buyer',
      'repair_shop',
      'fleet_manager',
      'parts_seller',
      'wholesaler',
      'distributor',
    ])
    .withMessage('Invalid user role'),
  body('tenantId')
    .optional()
    .isUUID()
    .withMessage('Invalid tenant ID format'),
];

const loginValidation = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  body('rememberMe')
    .optional()
    .isBoolean()
    .withMessage('Remember me must be a boolean'),
];

const refreshTokenValidation = [
  body('refreshToken')
    .notEmpty()
    .withMessage('Refresh token is required')
    .isLength({ min: 32 })
    .withMessage('Invalid refresh token format'),
];

// Additional validation rules for new security endpoints
const emailVerificationValidation = [
  body('token')
    .notEmpty()
    .withMessage('Verification token is required')
    .isLength({ min: 32 })
    .withMessage('Invalid verification token format'),
];

const passwordResetRequestValidation = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
];

const passwordResetValidation = [
  body('token')
    .notEmpty()
    .withMessage('Reset token is required')
    .isLength({ min: 32 })
    .withMessage('Invalid reset token format'),
  body('newPassword')
    .isLength({ min: 12, max: 128 })
    .withMessage('Password must be between 12 and 128 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain uppercase, lowercase, number, and special character'),
];

const changePasswordValidation = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 12, max: 128 })
    .withMessage('New password must be between 12 and 128 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('New password must contain uppercase, lowercase, number, and special character'),
];

// Public routes with comprehensive security middleware
router.post(
  '/register',
  securityMiddleware.registrationRateLimit,
  securityMiddleware.passwordStrengthCheck,
  registerValidation,
  validateRequest,
  authController.register
);

router.post(
  '/login',
  securityMiddleware.authRateLimit,
  securityMiddleware.accountLockoutCheck,
  loginValidation,
  validateRequest,
  authController.login
);

router.post(
  '/refresh',
  securityMiddleware.progressiveRateLimit,
  refreshTokenValidation,
  validateRequest,
  authController.refresh
);

// Email verification routes
router.post(
  '/verify-email',
  securityMiddleware.emailVerificationCheck,
  emailVerificationValidation,
  validateRequest,
  authController.verifyEmail
);

router.post(
  '/request-password-reset',
  securityMiddleware.passwordResetRateLimit,
  passwordResetRequestValidation,
  validateRequest,
  authController.requestPasswordReset
);

router.post(
  '/reset-password',
  passwordResetValidation,
  validateRequest,
  authController.resetPassword
);

// Protected routes (require authentication)
router.post(
  '/logout',
  authenticate,
  securityMiddleware.progressiveRateLimit,
  refreshTokenValidation,
  validateRequest,
  authController.logout
);

router.post(
  '/logout-all',
  authenticate,
  securityMiddleware.progressiveRateLimit,
  authController.logoutFromAllDevices
);

router.get(
  '/validate',
  securityMiddleware.progressiveRateLimit,
  authController.validate
);

router.get(
  '/me',
  authenticate,
  authController.me
);

router.post(
  '/change-password',
  authenticate,
  securityMiddleware.progressiveRateLimit,
  securityMiddleware.passwordStrengthCheck,
  changePasswordValidation,
  validateRequest,
  authController.changePassword
);

router.get(
  '/security-status',
  authenticate,
  securityMiddleware.progressiveRateLimit,
  authController.getSecurityStatus
);

// MFA routes (placeholder for future implementation)
router.post(
  '/enable-mfa',
  authenticate,
  securityMiddleware.progressiveRateLimit,
  authController.enableMfa
);

router.post(
  '/verify-mfa-setup',
  authenticate,
  securityMiddleware.progressiveRateLimit,
  authController.verifyMfaSetup
);

export default router;