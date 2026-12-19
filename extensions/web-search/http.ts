/** Run a fetch call with a deadline that aborts the request when no answer arrives in time. */
export async function fetchWithDeadline(
  fetchFn: typeof fetch,
  input: string | URL,
  init: RequestInit,
  timeoutMs: number,
  label: string,
): Promise<Response> {
  const controller = new AbortController()
  const timeout = new Error(`${label} timed out after ${timeoutMs} ms`)
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(timeout)
      controller.abort(timeout)
    }, timeoutMs)
  })
  try {
    return await Promise.race([fetchFn(input, { ...init, signal: controller.signal }), deadline])
  } finally {
    clearTimeout(timer)
  }
}
