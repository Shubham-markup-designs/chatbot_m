export type ApiErrorResponse = {
  error: {
    code:
      | "INTERNAL_SERVER_ERROR"
      | "NOT_FOUND"
      | "PAYLOAD_TOO_LARGE"
      | "REQUEST_ERROR"
      | "VALIDATION_ERROR";
    message: string;
    details?: Array<{
      path: string;
      message: string;
    }>;
  };
};
