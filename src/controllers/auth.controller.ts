import { type CookieOptions, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { prisma } from "../config/db.config.js";
import { AUTH_CONFIG } from "../config/auth.config.js";
import ApiError from "../lib/apiErrorHandler.js";
import ApiResponse from "../lib/apiResponseHandler.js";

interface RegisterRequestBody {
  email: string;
  password: string;
  fullname?: string;
}

interface LoginRequestBody {
  email: string;
  password: string;
  rememberMe?: boolean;
}

interface RegisterAndLoginResponseBody {
  userId: string;
  email: string;
  fullname: string | null;
  accessToken: string;
  accessTokenExpiresIn: number;
  createdAt: Date;
}

interface AccessTokenPayload {
  userId: string;
  email: string;
}

interface RefreshTokenPayload extends AccessTokenPayload {
  type: "refresh";
}

interface RefreshTokenResponseBody {
  accessToken: string;
  accessTokenExpiresIn: number;
}

class AuthController {
  private getJwtSecretKey(): string {
    const secretKey = process.env.JWT_SECRET_KEY;
    if (!secretKey) {
      throw new ApiError(
        500,
        "JWT secret key is not defined in environment variables.",
      );
    }
    return secretKey;
  }

  private getRefreshTokenCookieOptions(maxAgeMs: number): CookieOptions {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: maxAgeMs,
    };
  }

  private getRefreshTokenClearCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    };
  }

  private generateAccessToken(payload: AccessTokenPayload): string {
    return jwt.sign(payload, this.getJwtSecretKey(), {
      expiresIn: AUTH_CONFIG.accessTokenExpiresIn,
    });
  }

  public generateRefreshToken(payload: RefreshTokenPayload): string {
    return jwt.sign(payload, this.getJwtSecretKey(), {
      expiresIn: "15d",
    });
  }

  public async register(
    req: Request<
      {},
      ApiResponse<RegisterAndLoginResponseBody | null>,
      RegisterRequestBody
    >,
    res: Response<ApiResponse<RegisterAndLoginResponseBody | null>>,
  ) {
    try {
      const { email, password, fullname } = req.body;
      if (!email || !password) {
        throw new ApiError(400, "Email and password are required.");
      }

      const hashedPassword = await bcrypt.hash(
        password,
        AUTH_CONFIG.bcryptRounds,
      );

      let newUser;

      try {
        newUser = await prisma.user.create({
          data: {
            email,
            password: hashedPassword,
            fullname: fullname || null,
          },
        });
      } catch (error: unknown) {
        const prismaError = error as { code?: string };
        if (prismaError.code === "P2002") {
          throw new ApiError(409, "Email is already registered.");
        }
        throw error;
      }

      const accessToken = this.generateAccessToken({
        userId: newUser.id,
        email: newUser.email,
      });
      const refreshToken = this.generateRefreshToken({
        userId: newUser.id,
        email: newUser.email,
        type: "refresh",
      });
      const refreshTokenHash = await bcrypt.hash(
        refreshToken,
        AUTH_CONFIG.bcryptRounds,
      );

      await prisma.user.update({
        where: { id: newUser.id },
        data: { refreshToken: refreshTokenHash },
      });

      res.cookie(
        "refreshToken",
        refreshToken,
        this.getRefreshTokenCookieOptions(AUTH_CONFIG.refreshTokenMaxAgeMs),
      );

      const responseBody: RegisterAndLoginResponseBody = {
        userId: newUser.id,
        email: newUser.email,
        fullname: newUser.fullname,
        accessToken,
        accessTokenExpiresIn: AUTH_CONFIG.accessTokenExpiresInSeconds,
        createdAt: newUser.createdAt,
      };

      return res
        .status(201)
        .json(
          new ApiResponse(201, responseBody, "User registered successfully"),
        );
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        return res
          .status(error.statusCode)
          .json(
            new ApiResponse(
              error.statusCode,
              null,
              error.message,
              error.errors,
            ),
          );
      }

      return res
        .status(500)
        .json(
          new ApiResponse(
            500,
            null,
            "An error occurred during registration.",
            error instanceof Error ? [error.message] : [String(error)],
          ),
        );
    }
  }

  public async login(
    req: Request<
      {},
      ApiResponse<RegisterAndLoginResponseBody | null>,
      LoginRequestBody
    >,
    res: Response<ApiResponse<RegisterAndLoginResponseBody | null>>,
  ) {
    try {
      const { email, password, rememberMe } = req.body;
      if (!email || !password) {
        throw new ApiError(400, "Email and password are required.");
      }

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        throw new ApiError(401, "User not found.");
      }

      const isCorrectPassword = await bcrypt.compare(password, user.password);
      if (!isCorrectPassword) {
        throw new ApiError(401, "Incorrect password.");
      }

      const accessToken = this.generateAccessToken({
        userId: user.id,
        email: user.email,
      });
      const refreshToken = this.generateRefreshToken({
        userId: user.id,
        email: user.email,
        type: "refresh",
      });

      const refreshTokenHash = await bcrypt.hash(
        refreshToken,
        AUTH_CONFIG.bcryptRounds,
      );
      await prisma.user.update({
        where: { id: user.id },
        data: { refreshToken: refreshTokenHash },
      });

      const refreshCookieMaxAge = rememberMe
        ? AUTH_CONFIG.refreshTokenMaxAgeMs
        : 24 * 60 * 60 * 1000;

      res.cookie(
        "refreshToken",
        refreshToken,
        this.getRefreshTokenCookieOptions(refreshCookieMaxAge),
      );

      const responseBody: RegisterAndLoginResponseBody = {
        userId: user.id,
        email: user.email,
        fullname: user.fullname,
        accessToken,
        accessTokenExpiresIn: AUTH_CONFIG.accessTokenExpiresInSeconds,
        createdAt: user.createdAt,
      };

      return res
        .status(200)
        .json(
          new ApiResponse(200, responseBody, "User logged in successfully"),
        );
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        return res
          .status(error.statusCode)
          .json(
            new ApiResponse(
              error.statusCode,
              null,
              error.message,
              error.errors,
            ),
          );
      }

      return res
        .status(500)
        .json(
          new ApiResponse(
            500,
            null,
            "An error occurred during login.",
            error instanceof Error ? [error.message] : [String(error)],
          ),
        );
    }
  }

  public async refreshToken(
    req: Request,
    res: Response<ApiResponse<RefreshTokenResponseBody | null>>,
  ) {
    try {
      const refreshToken = req.cookies?.refreshToken;
      if (!refreshToken) {
        throw new ApiError(401, "No refresh token provided.");
      }

      const decoded = jwt.verify(
        refreshToken,
        this.getJwtSecretKey(),
      ) as RefreshTokenPayload;

      if (decoded.type !== "refresh") {
        res.clearCookie(
          "refreshToken",
          this.getRefreshTokenClearCookieOptions(),
        );
        throw new ApiError(
          401,
          "Invalid token type. Expected a refresh token.",
        );
      }

      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
      });

      if (!user) {
        res.clearCookie(
          "refreshToken",
          this.getRefreshTokenClearCookieOptions(),
        );
        throw new ApiError(
          401,
          "User not found for the provided refresh token.",
        );
      }

      if (!user.refreshToken) {
        res.clearCookie(
          "refreshToken",
          this.getRefreshTokenClearCookieOptions(),
        );
        throw new ApiError(401, "No refresh token found for user.");
      }

      const isRefreshTokenValid = await bcrypt.compare(
        refreshToken,
        user.refreshToken,
      );

      if (!isRefreshTokenValid) {
        await prisma.user.update({
          where: { id: user.id },
          data: { refreshToken: null },
        });

        res.clearCookie(
          "refreshToken",
          this.getRefreshTokenClearCookieOptions(),
        );
        throw new ApiError(401, "Invalid refresh token.");
      }

      const newAccessToken = this.generateAccessToken({
        userId: user.id,
        email: user.email,
      });

      const newRefreshToken = this.generateRefreshToken({
        userId: user.id,
        email: user.email,
        type: "refresh",
      });

      const newRefreshTokenHash = await bcrypt.hash(
        newRefreshToken,
        AUTH_CONFIG.bcryptRounds,
      );
      await prisma.user.update({
        where: { id: user.id },
        data: { refreshToken: newRefreshTokenHash },
      });

      res.cookie(
        "refreshToken",
        newRefreshToken,
        this.getRefreshTokenCookieOptions(AUTH_CONFIG.refreshTokenMaxAgeMs),
      );

      return res.status(200).json(
        new ApiResponse(
          200,
          {
            accessToken: newAccessToken,
            accessTokenExpiresIn: AUTH_CONFIG.accessTokenExpiresInSeconds,
          },
          "Access token refreshed successfully",
        ),
      );
    } catch (error: unknown) {
      if (error instanceof jwt.TokenExpiredError) {
        res.clearCookie(
          "refreshToken",
          this.getRefreshTokenClearCookieOptions(),
        );
        return res
          .status(401)
          .json(new ApiResponse(401, null, "Refresh token has expired."));
      }

      if (
        error instanceof jwt.JsonWebTokenError ||
        error instanceof jwt.NotBeforeError
      ) {
        res.clearCookie(
          "refreshToken",
          this.getRefreshTokenClearCookieOptions(),
        );
        return res
          .status(401)
          .json(new ApiResponse(401, null, "Invalid refresh token."));
      }

      if (error instanceof ApiError) {
        return res
          .status(error.statusCode)
          .json(
            new ApiResponse(
              error.statusCode,
              null,
              error.message,
              error.errors,
            ),
          );
      }

      return res
        .status(500)
        .json(
          new ApiResponse(
            500,
            null,
            "An error occurred while refreshing the access token.",
            error instanceof Error ? [error.message] : [String(error)],
          ),
        );
    }
  }

  public async logout(req: Request, res: Response<ApiResponse<null>>) {
    try {
      const refreshToken = req.cookies?.refreshToken;

      if (!refreshToken) {
        throw new ApiError(400, "No refresh token provided.");
      }
      const decoded = jwt.verify(
        refreshToken,
        this.getJwtSecretKey(),
      ) as RefreshTokenPayload;

      if (decoded.type != "refresh") {
        res.clearCookie(
          "refreshToken",
          this.getRefreshTokenClearCookieOptions(),
        );
        throw new ApiError(
          400,
          "Invalid token type. Expected a refresh token.",
        );
      }
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
      });

      if (!user) {
        res.clearCookie(
          "refreshToken",
          this.getRefreshTokenClearCookieOptions(),
        );
        throw new ApiError(400, "User not found");
      }
      await prisma.user.update({
        where: { id: user.id },
        data: { refreshToken: null },
      });

      res.clearCookie("refreshToken", this.getRefreshTokenClearCookieOptions());

      return res
        .status(200)
        .json(new ApiResponse(200, null, "Logged out successfully"));
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        return res
          .status(error.statusCode)
          .json(
            new ApiResponse(
              error.statusCode,
              null,
              error.message,
              error.errors,
            ),
          );
      }

      return res
        .status(500)
        .json(
          new ApiResponse(
            500,
            null,
            "An error occurred during logout.",
            error instanceof Error ? [error.message] : [String(error)],
          ),
        );
    }
  }
}

export default AuthController;
