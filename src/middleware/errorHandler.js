function createResponse(success, data, error = null) {
  return { success, data, error };
}

export function errorHandler(err, req, res, next) {
  console.error('Error:', err);

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json(createResponse(false, null, 'Invalid JSON payload'));
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json(createResponse(false, null, err.message));
  }

  const message = err && err.message ? err.message : '';
  if (message.includes('sku must be unique')) {
    return res.status(409).json(createResponse(false, null, message));
  }
  if (message.includes('required') || message.includes('must be')) {
    return res.status(400).json(createResponse(false, null, message));
  }

  res.status(500).json(createResponse(false, null, 'Internal server error'));
}

export function notFoundHandler(req, res) {
  res.status(404).json(createResponse(false, null, 'Route not found'));
}