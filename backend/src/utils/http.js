export function fail(statusCode, code, message, extra = {}) {
  return Object.assign(new Error(message), { statusCode, code, ...extra });
}
export function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw fail(400, 'VALIDATION_ERROR', result.error.issues.map(i => i.message).join('; '));
  return result.data;
}
export const asyncRoute = handler => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
