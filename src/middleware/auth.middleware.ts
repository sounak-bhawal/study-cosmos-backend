import {
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from "express";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import ApiError from "../lib/apiErrorHandler.js";
import ApiResponse from "../lib/apiResponseHandler.js";

interface AccessTokenPayload {
  userId: string;
  email: string;
}

const getJwtSecretKey = (): string => {
  const secretKey = process.env.JWT_SECRET_KEY;
  if (!secretKey) {
    throw new ApiError(
      500,
      "JWT secret key is not defined in environment variables.",
    );
  }

  return secretKey;
};

const createAuthRateLimiter = (options: {
  windowMs: number;
  max: number;
  message: string;
}): RequestHandler =>
  rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    handler: (_request: Request, response: Response) => {
      return response
        .status(429)
        .json(new ApiResponse(429, null, options.message));
    },
  }) as unknown as RequestHandler;

export const registerRateLimiter: RequestHandler = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Too many register attempts. Please try again later.",
});

export const loginRateLimiter: RequestHandler = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many login attempts. Please try again later.",
});

export const refreshTokenRateLimiter: RequestHandler = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: "Too many token refresh attempts. Please try again later.",
});

export const passwordResetRateLimiter: RequestHandler = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many password reset attempts. Please try again later.",
});

export const verifyAccessToken = (
  request: Request,
  response: Response,
  next: NextFunction,
) => {
  try {
    const authorizationHeader = request.headers.authorization;
    const bearerToken = authorizationHeader?.startsWith("Bearer ")
      ? authorizationHeader.slice(7).trim()
      : null;

    if (!bearerToken) {
      return response
        .status(401)
        .json(new ApiResponse(401, null, "Access token is missing."));
    }

    const decodedToken = jwt.verify(bearerToken, getJwtSecretKey());

    if (
      !decodedToken ||
      typeof decodedToken !== "object" ||
      typeof decodedToken.userId !== "string" ||
      typeof decodedToken.email !== "string"
    ) {
      return response
        .status(401)
        .json(new ApiResponse(401, null, "Invalid access token."));
    }

    response.locals.accessToken = decodedToken as AccessTokenPayload;
    return next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return response
        .status(401)
        .json(new ApiResponse(401, null, "Access token has expired."));
    }

    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.NotBeforeError
    ) {
      return response
        .status(401)
        .json(new ApiResponse(401, null, "Invalid access token."));
    }

    return response
      .status(500)
      .json(
        new ApiResponse(
          500,
          null,
          "An error occurred while validating access token.",
        ),
      );
  }
};
