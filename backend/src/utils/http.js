// Error con código HTTP que los controladores pueden lanzar para responder al cliente.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Envuelve un controlador async para enviar los errores al manejador central de Express.
const asyncHandler = (handler) => (req, res, next) => (
  Promise.resolve(handler(req, res, next)).catch(next)
);

const isDuplicate = (error, constraint) => (
  error?.code === 'ER_DUP_ENTRY' && (!constraint || String(error.sqlMessage).includes(constraint))
);

const text = (value) => (typeof value === 'string' ? value.trim() : '');

module.exports = { HttpError, asyncHandler, isDuplicate, text };
