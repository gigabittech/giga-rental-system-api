export interface PaginationQuery {
  page?: number;   // default: 1
  limit?: number;  // default: 20, max: 100
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export function paginate(page = 1, limit = 20) {
  const take = Math.min(limit, 100);
  const skip = (page - 1) * take;
  return { take, skip };
}
