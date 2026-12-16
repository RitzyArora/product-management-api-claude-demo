function createResponse(success, data, error = null, details = null) {
  const response = { success, data, error };
  if (details !== null) {
    response.details = details;
  }
  return response;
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

  // SKU conflicts (including from BulkValidationError) -> 409
  if (message.includes('sku must be unique') || message.includes('already exists') || message.includes('duplicate SKU')) {
    return res.status(409).json(createResponse(false, null, message));
  }

  // Batch size limit exceeded -> 400 per brief
  if (message.includes('batch size exceeds maximum')) {
    const details = err.details && Array.isArray(err.details) ? err.details : [{ field: 'products', message }];
    return res.status(400).json(createResponse(false, null, message, details));
  }

  // Handle bulk validation errors with structured details (422)
  if (err.name === 'BulkValidationError' && err.details && Array.isArray(err.details)) {
    return res.status(422).json(createResponse(false, null, err.message, err.details));
  }

  if (message.includes('not found') || message.includes('archived')) {
    return res.status(404).json(createResponse(false, null, message));
  }
  if (message.includes('required') || message.includes('must be') || message.includes('cannot be empty') || message.includes('non-empty') || message.includes('non-negative') || message.includes('positive number') || message.includes('at most 2 decimal')) {
    return res.status(400).json(createResponse(false, null, message));
  }

  res.status(500).json(createResponse(false, null, 'Internal server error'));
}

export function notFoundHandler(req, res) {
  res.status(404).json(createResponse(false, null, 'Route not found'));
}