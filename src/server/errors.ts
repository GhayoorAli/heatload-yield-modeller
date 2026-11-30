import type { z } from "zod";

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
    this.name = "NotFoundError";
  }
}

export interface FieldIssue {
  path: string;
  message: string;
}

export class ValidationError extends Error {
  constructor(readonly issues: FieldIssue[]) {
    super(issues.map((issue) => `${issue.path || "(root)"}: ${issue.message}`).join("; "));
    this.name = "ValidationError";
  }

  static fromZod(error: z.ZodError): ValidationError {
    return new ValidationError(error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })));
  }

  /** Field paths relative to a nested object, e.g. "assumptions.carnotEfficiency". */
  withPrefix(prefix: string): ValidationError {
    return new ValidationError(this.issues.map((issue) => ({ ...issue, path: issue.path ? `${prefix}.${issue.path}` : prefix })));
  }
}

/** The request is understood but not allowed, e.g. deleting a sample building. */
export class ForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ForbiddenError";
  }
}

/** Project 1 (Retrofit IRR Checker) could not be reached or answered unexpectedly. */
export class UpstreamError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UpstreamError";
  }
}
