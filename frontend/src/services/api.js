export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function api(path, options = {}) {
  const headers = new Headers(options.headers || {})
  const request = { ...options, credentials: 'include', headers }

  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
    request.body = JSON.stringify(options.body)
  }

  let response
  try {
    response = await fetch(`/api${path}`, request)
  } catch {
    throw new ApiError('Could not reach the store service. Check that the backend is running.')
  }

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new ApiError('The server returned an invalid response.', response.status)
  }
  if (!response.ok) {
    throw new ApiError(payload?.message || 'The request could not be completed.', response.status)
  }
  return payload
}
