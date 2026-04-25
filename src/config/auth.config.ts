const DEFAULT_BCRYPT_ROUNDS = 10;
const DEFAULT_ACCESS_TOKEN_EXPIRES_IN = "15m";
const DEFAULT_ACCESS_TOKEN_EXPIRES_IN_SECONDS = 15 * 60;
const DEFAULT_REFRESH_TOKEN_MAX_AGE_MS = 15 * 24 * 60 * 60 * 1000;

const parsedBcryptRounds = Number(process.env.BCRYPT_ROUNDS);

export const AUTH_CONFIG = {
  bcryptRounds:
    Number.isInteger(parsedBcryptRounds) && parsedBcryptRounds >= 4
      ? parsedBcryptRounds
      : DEFAULT_BCRYPT_ROUNDS,
  accessTokenExpiresIn: DEFAULT_ACCESS_TOKEN_EXPIRES_IN,
  accessTokenExpiresInSeconds: DEFAULT_ACCESS_TOKEN_EXPIRES_IN_SECONDS,
  refreshTokenMaxAgeMs: DEFAULT_REFRESH_TOKEN_MAX_AGE_MS,
} as const;
