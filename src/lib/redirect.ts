export function safeRedirect(url: string, baseUrl: string): string {
  try {
    if (/[\\\u0000-\u001f]/.test(url)) return baseUrl
    if (url.startsWith('/')) return url.startsWith('//') ? baseUrl : `${baseUrl}${url}`
    const parsed = new URL(url)
    if (/^https?:$/.test(parsed.protocol) && parsed.origin === new URL(baseUrl).origin) return url
  } catch {
    // malformed URL
  }
  return baseUrl
}

// next-auth v4 rejects a malformed `callbackUrl` query parameter with a 500 error page, before the redirect
// callback runs. This returns the path to redirect to (the same request without that parameter) when the value
// would be rejected, or null when it is fine.
export function withoutBadCallbackUrl(url: URL): string | null {
  const value = url.searchParams.get('callbackUrl')
  if (value === null) return null
  if (/^\/(?![/\\])/.test(value) && !/[\\\u0000-\u001f]/.test(value)) return null
  try {
    if (/^https?:$/.test(new URL(value).protocol)) return null
  } catch {
    // not a URL
  }
  url.searchParams.delete('callbackUrl')
  return `${url.pathname}${url.search}`
}
