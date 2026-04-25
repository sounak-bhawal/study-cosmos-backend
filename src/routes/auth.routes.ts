import { Router, type Request, type Response } from "express";
import AuthController from "../controllers/auth.controller.js";
import ApiResponse from "../lib/apiResponseHandler.js";
import {
  loginRateLimiter,
  refreshTokenRateLimiter,
  registerRateLimiter,
} from "../middleware/auth.middleware.js";

const router: Router = Router();
const authController = new AuthController();

router.post(
  "/register",
  registerRateLimiter,
  authController.register.bind(authController),
);

router.post(
  "/login",
  loginRateLimiter,
  authController.login.bind(authController),
);

router.post(
  "/refresh-token",
  refreshTokenRateLimiter,
  authController.refreshToken.bind(authController),
);

router.post(
  "/logout",
  refreshTokenRateLimiter,
  authController.logout.bind(authController),
);

export default router;
