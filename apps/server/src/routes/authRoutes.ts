import { Router } from 'express';
import {
  forgotPasswordInputSchema,
  googleAuthInputSchema,
  loginInputSchema,
  refreshTokenInputSchema,
  registerInputSchema,
  resetPasswordInputSchema,
  verifyEmailInputSchema,
} from '@routinely/shared';
import { AuthController } from '../controllers/authController';
import { requireAuth, validateBody } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimit';

export function createAuthRouter(
  controller: AuthController,
  jwtAccessSecret: string,
  enableRateLimit = true
): Router {
  const router = Router();
  if (enableRateLimit) {
    router.use(authRateLimiter);
  }

  router.post(
    '/register',
    validateBody(registerInputSchema),
    controller.register
  );
  router.post('/login', validateBody(loginInputSchema), controller.login);
  router.post(
    '/refresh',
    validateBody(refreshTokenInputSchema),
    controller.refresh
  );
  router.post(
    '/logout',
    validateBody(refreshTokenInputSchema),
    controller.logout
  );
  router.post(
    '/verify-email',
    validateBody(verifyEmailInputSchema),
    controller.verifyEmail
  );
  router.post(
    '/resend-verification',
    requireAuth(jwtAccessSecret),
    controller.resendVerification
  );
  router.post(
    '/forgot-password',
    validateBody(forgotPasswordInputSchema),
    controller.forgotPassword
  );
  router.post(
    '/reset-password',
    validateBody(resetPasswordInputSchema),
    controller.resetPassword
  );
  router.post(
    '/google',
    validateBody(googleAuthInputSchema),
    controller.google
  );
  router.get('/me', requireAuth(jwtAccessSecret), controller.me);

  return router;
}
