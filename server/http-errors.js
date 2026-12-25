export class ClientError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.name = 'ClientError'
    this.status = status
  }
}

export function toSafeErrorResponse(
  error,
  fallbackMessage = 'The request could not be completed.',
  fallbackStatus = 500
) {
  if (error instanceof ClientError) {
    return {
      status: error.status,
      message: error.message,
    }
  }

  return {
    status: fallbackStatus,
    message: fallbackMessage,
  }
}
