export function safeRedirect(url: string, baseUrl: string): string {
  try {
    if (/[\\\u0000-\u001f]/.test(url)) return baseUrl
    if (url.startsWith('/')) return url.startsWith('//') ? baseUrl : `${baseUrl}${url}`
    const parsed = new URL(url)
    if (/^https?:$/.test(parsed.protocol) && parsed.origin === new URL(baseUrl).origin) return url
  } catch {
  }
  return baseUrl
}

export function withoutBadCallbackUrl(url: URL): string | null {
  const value = url.searchParams.get('callbackUrl')
  if (value === null) return null
  if (/^\/(?![/\\])/.test(value) && !/[\\\u0000-\u001f]/.test(value)) return null
  try {
    if (/^https?:$/.test(new URL(value).protocol)) return null
  } catch {
  }
  url.searchParams.delete('callbackUrl')
  return `${url.pathname}${url.search}`
}
