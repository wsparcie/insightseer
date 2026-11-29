import { increment } from './cache'

export async function overLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  return (await increment(key, windowSeconds)) > limit
}

export const DASHBOARD_LIMIT = { limit: 30, window: 60 }

export async function userOverLimit(login: string): Promise<boolean> {
  return overLimit(`is:v1:rl:${login.toLowerCase()}`, DASHBOARD_LIMIT.limit, DASHBOARD_LIMIT.window)
}
