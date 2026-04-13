type EnvValue = string | undefined;

function ensureRequired(name: string, value: EnvValue): string {
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function toNumber(name: string, value: EnvValue, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${name} must be a valid number`);
  }
  return parsed;
}

export function validateEnvironment(config: Record<string, EnvValue>) {
  const validated = {
    NODE_ENV: config.NODE_ENV ?? 'development',
    APP_NAME: config.APP_NAME ?? 'Giga Rental System API',
    LOG_LEVEL: config.LOG_LEVEL ?? 'log,error,warn,debug',
    PORT: toNumber('PORT', config.PORT, 8000),
    API_PREFIX: config.API_PREFIX ?? 'api/v1',
    FRONTEND_URL: config.FRONTEND_URL ?? 'http://localhost:3000',
    DATABASE_URL: ensureRequired('DATABASE_URL', config.DATABASE_URL),
    REDIS_HOST: config.REDIS_HOST ?? 'localhost',
    REDIS_PORT: toNumber('REDIS_PORT', config.REDIS_PORT, 6379),
    REDIS_PASSWORD: config.REDIS_PASSWORD ?? '',
    JWT_ACCESS_SECRET: ensureRequired(
      'JWT_ACCESS_SECRET',
      config.JWT_ACCESS_SECRET,
    ),
    JWT_REFRESH_SECRET: ensureRequired(
      'JWT_REFRESH_SECRET',
      config.JWT_REFRESH_SECRET,
    ),
    JWT_ACCESS_EXPIRES: config.JWT_ACCESS_EXPIRES ?? '15m',
    JWT_REFRESH_EXPIRES: config.JWT_REFRESH_EXPIRES ?? '7d',
    BCRYPT_ROUNDS: toNumber('BCRYPT_ROUNDS', config.BCRYPT_ROUNDS, 12),
  };

  if (validated.JWT_ACCESS_SECRET.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must be at least 32 characters long');
  }

  if (validated.JWT_REFRESH_SECRET.length < 32) {
    throw new Error('JWT_REFRESH_SECRET must be at least 32 characters long');
  }

  if (!/^https?:\/\//.test(validated.FRONTEND_URL)) {
    throw new Error('FRONTEND_URL must be a valid http/https URL');
  }

  return validated;
}
