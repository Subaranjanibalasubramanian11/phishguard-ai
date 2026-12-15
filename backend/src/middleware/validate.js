import { AppError } from "./errorHandler.js";

export function validate(schema, source = "body") {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || source,
        message: issue.message,
      }));
      return next(new AppError("Validation failed", 400, details));
    }
    if (source === "query") {
      req.validatedQuery = parsed.data;
    } else {
      req[source] = parsed.data;
    }
    return next();
  };
}
