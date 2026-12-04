
const base = (process.env.REACT_APP_API_URL || '').replace(/\/$/, '');

export async function api(path, options = {}, user = null) {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 90000);

  try {
    const token = user ? await user.getIdToken() : null;

    const response = await fetch(`${base}${path}`, {
      ...options,
      signal: controller.signal,

      headers: {
        'Content-Type': 'application/json',
        ...(token
          ? { Authorization: `Bearer ${token}` }
          : {}),
        ...options.headers,
      },

      body: options.body
        ? JSON.stringify(options.body)
        : undefined,
    });

    const result = await response.json().catch(() => ({
      error: 'The server returned an unreadable response.',
    }));

    if (!response.ok) {
      throw new Error(
        result.error || 'Request failed. Please try again.'
      );
    }

    return result;

  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('The request timed out. Please try again.');
    }

    if (error instanceof TypeError) {
      throw new Error(
        'Cannot reach the server. Check that the backend is running.'
      );
    }

    throw error;

  } finally {
    clearTimeout(timeout);
  }
}
