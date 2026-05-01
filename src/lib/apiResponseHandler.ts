class ApiResponse<TData = unknown> {
  public readonly statusCode: number;
  public readonly data: TData;
  public readonly message: string;
  public readonly success: boolean;
  public readonly errors: string[] | null;

  constructor(
    statusCode: number,
    data: TData,
    message: string,
    errors: string[] | null = null,
  ) {
    this.statusCode = statusCode;
    this.data = data;
    this.message = message;
    this.success = statusCode >= 200 && statusCode < 300;
    this.errors = errors;
  }
}

export default ApiResponse;
