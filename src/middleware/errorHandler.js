import createHttpError, { HttpError } from "http-errors";
import {isCelebrateError} from "celebrate";
import { STATUS_CODES } from "node:http";

export const errorHandler = (err, req, res, next) => {
  if(res.headersSent) {
    return next(err);
  }

  if(isCelebrateError(err)) {
    const details = [];

    for(const [segment, validationError] of err.details) {
      for(const item of validationError.details) {
        details.push({
          segment,
          field: item.path.join("."),
          message: item.message,
        });
      }
    }
    return res.status(400).json({
      statusCode: 400,
      error: "Bad Request",
      message: "Validation failed",
      details,
    });
  }

  if(err.type === "entity.parse.failed") {
    return res.status(400).json({
      statusCode: 400,
      error: "Bad Request",
      message: "Invalid JSON in request body",
      details: null,
    });
  }

  if(createHttpError.isHttpError(err)) {
    return res.status(err.status).json({
      statusCode: err.status,
      error: STATUS_CODES[err.status],
      message: err.expose ? err.message : "Internal Server Error",
      details: err.expose ? (err.details ?? null) : null,
    })
  }

  req.log?.error({ err }, "Unhandled request error");

  return res.status(500).json({
    statusCode: 500,
    error: "Internal Server Error",
    message: "Internal Server Error",
    details: null,
  });
};
