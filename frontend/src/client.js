export const backendUrl = new URL(window.location.origin);
backendUrl.port = '3443';

export async function apiRequest(path, body) {
  const options = { credentials: 'include' };

  if (body !== undefined) {
    options.method = 'POST';
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  const response = await fetch(new URL(`/api/${path}`, backendUrl), options);
  if (response.status === 204) return null;

  const data = await response.json();
  if (!response.ok) {
    throw Object.assign(new Error(data.error), { status: response.status });
  }
  return data;
}

export function formatRequestError(error) {
  if (error instanceof TypeError) {
    return 'Backend irraggiungibile. Verifica Docker e la fiducia nella CA locale.';
  }
  return error.message;
}
