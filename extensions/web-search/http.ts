/** Run a fetch call and its response consumer under one deadline, aborting the request when no answer arrives in time. */
export async function fetchWithDeadline<T>(
  fetchFn: typeof fetch,
  input: string | URL,
  init: RequestInit,
  timeoutMs: number,
  label: string,
  consume: (response: Response) => Promise<T>,
): Promise<T> {
  const controller = new AbortController()
  const timeout = new Error(`${label} timed out after ${timeoutMs} ms`)
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(timeout)
      controller.abort(timeout)
    }, timeoutMs)
  })
  const work = (async () => {
    const response = await fetchFn(input, { ...init, signal: controller.signal })
    return consume(response)
  })()
  try {
    return await Promise.race([work, deadline])
  } finally {
    clearTimeout(timer)
  }
}
