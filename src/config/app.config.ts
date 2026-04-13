import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  name: process.env.APP_NAME || 'Giga Rental System API',
  env: process.env.NODE_ENV || 'development',
  logLevel: process.env.LOG_LEVEL || 'log,error,warn,debug',
  port: parseInt(process.env.PORT || '8000', 10),
  apiPrefix: process.env.API_PREFIX || 'api/v1',
  swaggerPath: process.env.SWAGGER_PATH || 'api/docs',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
}));
