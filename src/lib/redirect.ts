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
