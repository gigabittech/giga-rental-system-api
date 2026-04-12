import { PaginatedResult } from './pagination';

export class ResponseHelper {
  static success<T>(data: T, meta?: PaginatedResult<T>['meta']) {
    return {
      success: true,
      data,
      ...(meta && { meta }),
    };
  }

  static error(code: string, message: string, details?: any) {
    return {
      success: false,
      error: {
        code,
        message,
        details,
      },
    };
  }
}
