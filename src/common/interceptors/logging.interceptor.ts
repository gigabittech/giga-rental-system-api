import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const { method, url } = req;
    const tenantId = req.tenantId || req.headers['x-tenant-id'] || 'n/a';
    const now = Date.now();

    return next.handle().pipe(
      tap(() =>
        this.logger.log(
          `${method} ${url} ${res.statusCode} ${Date.now() - now}ms tenant=${tenantId}`,
        ),
      ),
      catchError((error) => {
        this.logger.error(
          `${method} ${url} ${res.statusCode || 500} ${Date.now() - now}ms tenant=${tenantId}`,
        );
        return throwError(() => error);
      }),
    );
  }
}
