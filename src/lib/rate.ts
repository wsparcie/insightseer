import { increment } from './cache'

/** True when the counter for `key` has passed `limit` inside a fixed `windowSeconds` window. */
export async function overLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  return (await increment(key, windowSeconds)) > limit
}

/** Dashboard loads per user per minute. Caching and ETag already spare GitHub; this caps app work per account. */
export const DASHBOARD_LIMIT = { limit: 30, window: 60 }

export async function userOverLimit(login: string): Promise<boolean> {
  return overLimit(`is:v1:rl:${login.toLowerCase()}`, DASHBOARD_LIMIT.limit, DASHBOARD_LIMIT.window)
}
