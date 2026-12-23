import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { AuthService } from '../services/authService';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: AuthenticatedRequest, res: Response) => {
    const result = await this.authService.register(
      req.body,
      req.get('user-agent') ?? null
    );
    res.status(201).json(result);
  };

  login = async (req: AuthenticatedRequest, res: Response) => {
    const result = await this.authService.login(
      req.body,
      req.get('user-agent') ?? null
    );
    res.status(200).json(result);
  };

  refresh = async (req: AuthenticatedRequest, res: Response) => {
    const result = await this.authService.refresh(req.body);
    res.status(200).json(result);
  };

  logout = async (req: AuthenticatedRequest, res: Response) => {
    await this.authService.logout(req.body.refreshToken);
    res.status(204).send();
  };

  verifyEmail = async (req: AuthenticatedRequest, res: Response) => {
    const result = await this.authService.verifyEmail(req.body);
    res.status(200).json(result);
  };

  resendVerification = async (req: AuthenticatedRequest, res: Response) => {
    const result = await this.authService.resendVerification(req.auth!.userId);
    res.status(200).json(result);
  };

  forgotPassword = async (req: AuthenticatedRequest, res: Response) => {
    const result = await this.authService.forgotPassword(req.body);
    res.status(200).json(result);
  };

  resetPassword = async (req: AuthenticatedRequest, res: Response) => {
    const result = await this.authService.resetPassword(req.body);
    res.status(200).json(result);
  };

  google = async (req: AuthenticatedRequest, res: Response) => {
    const result = await this.authService.googleLogin(
      req.body.idToken,
      req.get('user-agent') ?? null
    );
    res.status(200).json(result);
  };

  me = async (req: AuthenticatedRequest, res: Response) => {
    const user = await this.authService.getCurrentUser(req.auth!.userId);
    res.status(200).json({ user });
  };
}
