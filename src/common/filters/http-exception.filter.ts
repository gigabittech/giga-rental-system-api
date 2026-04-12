import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { ResponseHelper } from '../utils/response.helper';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse() as any;

    let code = 'HTTP_EXCEPTION';
    let message = exception.message;
    let details = undefined;

    if (typeof exceptionResponse === 'object') {
      code = exceptionResponse.error || code;
      message = exceptionResponse.message || message;
      if (Array.isArray(exceptionResponse.message)) {
        message = 'Validation failed';
        details = exceptionResponse.message;
        code = 'VALIDATION_ERROR';
      }
    }

    response
      .status(status)
      .json(ResponseHelper.error(code, message, details));
  }
}
