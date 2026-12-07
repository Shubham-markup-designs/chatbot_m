import type {
  FastifyInstance,
  FastifySchemaValidationError,
} from "fastify";
import type { ApiErrorResponse } from "../schemas/api-error.js";

function isValidationIssue(
  issue: unknown,
): issue is FastifySchemaValidationError {
  return (
    typeof issue === "object" &&
    issue !== null &&
    "keyword" in issue &&
    typeof issue.keyword === "string" &&
    "instancePath" in issue &&
    typeof issue.instancePath === "string" &&
    "schemaPath" in issue &&
    typeof issue.schemaPath === "string" &&
    "params" in issue &&
    typeof issue.params === "object" &&
    issue.params !== null &&
    (!("message" in issue) || typeof issue.message === "string")
  );
}

function getValidationIssues(
  error: unknown,
): FastifySchemaValidationError[] | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "validation" in error &&
    Array.isArray(error.validation)
  ) {
    const issues = error.validation.filter(isValidationIssue);
    if (issues.length === error.validation.length) {
      return issues;
    }
  }
}

function getValidationContext(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "validationContext" in error &&
    typeof error.validationContext === "string"
  ) {
    return error.validationContext;
  }
}

function getStatusCode(error: unknown): number {
  if (
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof error.statusCode === "number" &&
    Number.isInteger(error.statusCode) &&
    error.statusCode >= 400 &&
    error.statusCode <= 599
  ) {
    return error.statusCode;
  }

  return 500;
}

function getErrorResponse(
  statusCode: number,
  validationIssues?: FastifySchemaValidationError[],
  validationContext?: string,
): ApiErrorResponse {
  if (validationIssues) {
    return {
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details: validationIssues.map((issue) => ({
          path: `${validationContext ?? "request"}${issue.instancePath}`,
          message: "Invalid value",
        })),
      },
    };
  }

  if (statusCode === 413) {
    return {
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "Request body exceeds the allowed size",
      },
    };
  }

  if (statusCode >= 400 && statusCode < 500) {
    return {
      error: {
        code: "REQUEST_ERROR",
        message: "The request could not be processed",
      },
    };
  }

  return {
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred",
    },
  };
}

export function registerErrorHandlers(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    const statusCode = getStatusCode(error);
    const validationIssues = getValidationIssues(error);

    if (statusCode >= 500) {
      request.log.error({ statusCode }, "Request failed");
    } else {
      request.log.warn({ statusCode }, "Request rejected");
    }

    return reply
      .status(statusCode)
      .send(
        getErrorResponse(
          statusCode,
          validationIssues,
          getValidationContext(error),
        ),
      );
  });

  app.setNotFoundHandler((request, reply) => {
    request.log.warn({ statusCode: 404 }, "Route not found");

    return reply.status(404).send({
      error: {
        code: "NOT_FOUND",
        message: "The requested resource was not found",
      },
    } satisfies ApiErrorResponse);
  });
}
