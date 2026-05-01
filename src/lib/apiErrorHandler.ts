class ApiError extends Error {
  public readonly statusCode: number;
  public readonly data: any;
  public readonly success: boolean;
  public readonly errors: string[] | null;

  constructor(
    statusCode: number,
    message: string,
    data: any = null,
    errors: string[] | null = null,
    stack?: string,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.data = data;
    this.message = message;
    this.success = false;
    this.errors = errors;

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

export default ApiError;
