export class ApiError extends Error {
  readonly status: number;
  readonly detail?: string;

  constructor(message: string, status: number, detail?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

export class NetworkError extends Error {
  constructor(cause: unknown, message = 'Network request failed') {
    super(message, { cause });
    this.name = 'NetworkError';
  }
}
