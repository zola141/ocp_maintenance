import { afterEach, describe, expect, it, vi } from 'vitest'
import { AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { api } from './api'

describe('API client', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses the same-origin API path and attaches the stored token', async () => {
    const storage = { getItem: vi.fn(() => 'test-token') }
    vi.stubGlobal('localStorage', storage)
    const requests: InternalAxiosRequestConfig[] = []
    const adapter: AxiosAdapter = async config => {
      requests.push(config)
      return {
        data: [],
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      }
    }

    await api.get('/machines', { adapter })

    expect(requests[0]?.baseURL).toBe('/api')
    expect(requests[0]?.headers.get('Authorization')).toBe('Bearer test-token')
  })
})
