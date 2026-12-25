/** File handle URLs for the browser: the route that serves a registered file. Browser-safe. */

/** The URL for file `handle`; `download` asks for the attachment form with `?download=1`. */
export function fileUrl(handle: string, options: { download?: boolean } = {}): string {
  const path = `/api/files/${encodeURIComponent(handle)}`
  return options.download ? `${path}?download=1` : path
}
