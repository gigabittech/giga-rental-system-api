import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ResponseHelper } from '../utils/response.helper';

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, any> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      map((res) => {
        // If response is already formatted (e.g. from a helper), return it
        if (res && res.success !== undefined && res.data !== undefined) {
          return res;
        }

        // If it's a paginated result from our service
        if (res && res.data && res.meta) {
          return ResponseHelper.success(res.data, res.meta);
        }

        return ResponseHelper.success(res);
      }),
    );
  }
}
