import api, { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '@/lib/api';

describe('API Axios Interceptors', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('attaches Authorization Bearer header when token is stored', () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-token-abc');
    const requestHandler = api.interceptors.request.handlers[0].fulfilled;

    const config = requestHandler({ headers: {} });
    expect(config.headers.Authorization).toBe('Bearer jwt-token-abc');
  });

  it('clears stored session and dispatches auth:unauthorized on 401 response', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'expired-token');
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify({ id: 'u1' }));

    const dispatchSpy = jest.spyOn(window, 'dispatchEvent');
    const responseErrorHandler = api.interceptors.response.handlers[0].rejected;

    await expect(
      responseErrorHandler({ response: { status: 401 } })
    ).rejects.toEqual({ response: { status: 401 } });

    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull();
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'auth:unauthorized' })
    );

    dispatchSpy.mockRestore();
  });
});
