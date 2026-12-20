/**
 * Gradio API Utilities
 */

import { ApiError, ApiErrorCode, Errors } from '@z-image/shared'

const PROVIDER_NAME = 'HuggingFace'
const MAX_GRADIO_RETRIES = 3

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Parse HuggingFace error message into appropriate ApiError
 */
export function parseHuggingFaceError(message?: string | null, status?: number): Error {
  const rawMsg = !message || message === 'null' || message === 'undefined' ? '' : String(message).trim()
  const lowerMsg = rawMsg.toLowerCase()

  // Check for 404
  if (status === 404 || lowerMsg.includes('404') || lowerMsg.includes('not found')) {
    return Errors.providerError(PROVIDER_NAME, '404 Not Found: Space is sleeping, deleted, or unavailable')
  }

  // Check for ZeroGPU quota or rate limit
  if (
    status === 429 ||
    lowerMsg.includes('zerogpu') ||
    lowerMsg.includes('quota') ||
    lowerMsg.includes('rate limit') ||
    lowerMsg.includes('too many requests') ||
    !rawMsg
  ) {
    const detail =
      rawMsg && rawMsg !== 'null' && rawMsg.length > 5
        ? rawMsg
        : 'ZeroGPU quota limit reached on HuggingFace Space. Please switch models or add your HuggingFace token in Settings.'
    return new ApiError(detail, ApiErrorCode.RATE_LIMITED, {
      provider: PROVIDER_NAME,
      upstream: rawMsg || undefined,
    })
  }

  // Check for authentication errors
  if (
    status === 401 ||
    status === 403 ||
    lowerMsg.includes('unauthorized') ||
    lowerMsg.includes('forbidden')
  ) {
    return Errors.authInvalid(PROVIDER_NAME, rawMsg || 'Authentication failed')
  }

  // Check for timeout
  if (lowerMsg.includes('timeout') || lowerMsg.includes('timed out')) {
    return Errors.timeout(PROVIDER_NAME)
  }

  // Check for service unavailable
  if (status === 503 || lowerMsg.includes('unavailable') || lowerMsg.includes('loading')) {
    return Errors.providerError(PROVIDER_NAME, 'Service is temporarily unavailable or loading')
  }

  // Generic provider error (never null)
  return Errors.providerError(PROVIDER_NAME, rawMsg || 'Generation failed on HuggingFace Space')
}

/**
 * Extract complete event data from SSE stream
 */
export function extractCompleteEventData(sseStream: string): unknown {
  const lines = sseStream.split('\n')
  let currentEvent = ''

  for (const line of lines) {
    if (line.startsWith('event:')) {
      currentEvent = line.substring(6).trim()
    } else if (line.startsWith('data:')) {
      const jsonData = line.substring(5).trim()
      if (currentEvent === 'complete') {
        // Gradio queue "complete" payload isn't consistent across spaces:
        // some return an array directly, others return an object like { data: [...] }.
        return JSON.parse(jsonData)
      }
      if (currentEvent === 'error') {
        // Parse actual error message from data
        try {
          const errorData = jsonData && jsonData !== 'null' ? JSON.parse(jsonData) : null
          const errorMsg =
            errorData && typeof errorData === 'object'
              ? errorData.error || errorData.message || (errorData.title ? `${errorData.title}: ${JSON.stringify(errorData)}` : JSON.stringify(errorData))
              : typeof errorData === 'string' && errorData !== 'null'
                ? errorData
                : null
          throw parseHuggingFaceError(errorMsg)
        } catch (e) {
          if (e instanceof SyntaxError) {
            throw parseHuggingFaceError(jsonData && jsonData !== 'null' ? jsonData : null)
          }
          throw e
        }
      }
    }
  }
  // No complete/error event found, show raw response for debugging
  throw Errors.providerError(
    PROVIDER_NAME,
    `Unexpected SSE response: ${sseStream.substring(0, 200)}`
  )
}

/**
 * Call Gradio API with queue mechanism
 */
export async function callGradioApi(
  baseUrl: string,
  endpoint: string,
  data: unknown[],
  hfToken?: string
): Promise<unknown[]> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (hfToken) headers.Authorization = `Bearer ${hfToken}`

  // HuggingFace Spaces can be "cold" (starting/loading) and sometimes return transient 404/503.
  // Retry a few times to reduce false-negative failures in serverless runtimes (e.g. Cloudflare).
  let queueData: { event_id?: string } | null = null
  const queueUrl = `${baseUrl}/gradio_api/call/${endpoint}`
  for (let attempt = 0; attempt < MAX_GRADIO_RETRIES; attempt++) {
    const queue = await fetch(queueUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ data }),
    })

    if (queue.ok) {
      queueData = (await queue.json()) as { event_id?: string }
      break
    }

    const errText = await queue.text().catch(() => '')
    const status = queue.status
    const shouldRetry = attempt < MAX_GRADIO_RETRIES - 1 && (status === 404 || status === 503)
    if (shouldRetry) {
      await sleep(600 * (attempt + 1))
      continue
    }
    const cleanErr = errText.trim().startsWith('<')
      ? 'Space endpoint returned HTML error (space is down, sleeping, or deleted)'
      : errText.trim()
    throw parseHuggingFaceError(`${status} ${queueUrl}: ${cleanErr}`, status)
  }

  if (!queueData) {
    throw Errors.providerError(PROVIDER_NAME, `Queue request failed after retries: ${queueUrl}`)
  }

  if (!queueData.event_id) {
    throw Errors.providerError(PROVIDER_NAME, 'No event_id returned from queue')
  }

  let text = ''
  const resultUrl = `${baseUrl}/gradio_api/call/${endpoint}/${queueData.event_id}`
  for (let attempt = 0; attempt < MAX_GRADIO_RETRIES; attempt++) {
    const result = await fetch(resultUrl, {
      headers,
    })

    if (result.ok) {
      text = await result.text()
      break
    }

    const errText = await result.text().catch(() => '')
    const status = result.status
    const shouldRetry = attempt < MAX_GRADIO_RETRIES - 1 && (status === 404 || status === 503)
    if (shouldRetry) {
      await sleep(600 * (attempt + 1))
      continue
    }
    const cleanErr = errText.trim().startsWith('<')
      ? 'Space endpoint returned HTML error (space is down, sleeping, or deleted)'
      : errText.trim()
    throw parseHuggingFaceError(`${status} ${resultUrl}: ${cleanErr}`, status)
  }

  if (!text) {
    throw Errors.providerError(PROVIDER_NAME, 'Empty result after retries')
  }

  const complete = extractCompleteEventData(text)

  // Normalize the "complete" payload to the common `unknown[]` that providers expect.
  if (Array.isArray(complete)) return complete as unknown[]
  if (
    complete &&
    typeof complete === 'object' &&
    Array.isArray((complete as { data?: unknown }).data)
  ) {
    return (complete as { data: unknown[] }).data
  }

  throw Errors.providerError(
    PROVIDER_NAME,
    `Unexpected complete payload: ${JSON.stringify(complete).slice(0, 200)}`
  )
}
