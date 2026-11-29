/**
 * Handle requests to undefined routes.
 * Per API_SPEC: {success:false, error:{code, message}}
 */
export function notFoundHandler(req, res, _next) {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
    },
  });
}

/**
 * Centralized error handler — last middleware in the chain.
 * Never leaks stack traces to the client.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    const tooLarge = err.type === 'entity.too.large';
    return res.status(tooLarge ? 413 : 400).json({ success: false, error: {
      code: tooLarge ? 'PAYLOAD_TOO_LARGE' : 'INVALID_JSON',
      message: tooLarge ? 'Request body exceeds the supported size.' : 'Request body must contain valid JSON.',
    } });
  }
  const databaseError = /Mongo|Mongoose/.test(err.name || '');
  const statusCode = err.statusCode || (['ValidationError', 'CastError'].includes(err.name) ? 400 : databaseError ? 503 : 500);
  const message = statusCode === 500 ? 'Internal server error' : databaseError ? 'Database temporarily unavailable. Retry to recover the operation.' : err.message;

  if (statusCode === 500) {
    console.error('Unhandled server error. Request details omitted.');
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code: typeof err.code === 'string' ? err.code : databaseError ? 'DATABASE_UNAVAILABLE' : 'INTERNAL_ERROR',
      message,
      ...(err.currentRevision !== undefined ? { currentRevision: err.currentRevision, currentState: err.currentState } : {}),
    },
  });
}
