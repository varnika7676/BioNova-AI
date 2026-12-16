export function errorHandler(err, req, res, _next) {
  console.error(`[BioNova Error] ${req.method} ${req.originalUrl}:`, err);

  if (err.name === 'MulterError') {
    return res.status(400).json({
      error: 'FileUploadError',
      message: err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds maximum allowed size.'
        : err.message,
    });
  }

  if (err.statusCode) {
    return res.status(err.statusCode).json({
      error: err.code || 'RequestError',
      message: err.message,
      details: err.details,
    });
  }

  return res.status(500).json({
    error: 'InternalServerError',
    message: err.message || 'An unexpected server error occurred.',
  });
}
