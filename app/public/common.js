const symbols = {
  add: 'plus', back: 'caret-left', forward: 'caret-right', dns: 'globe',
  record: 'share-network', overview: 'pulse', close: 'x', help: 'warning-circle',
  log: 'list-dashes', config: 'gear', lock: 'lock-simple', search: 'magnifying-glass', trash: 'trash',
};

export function icon(name) {
  return '<ui-image-view image="' + symbols[name] + '" aria-hidden="true"></ui-image-view>';
}

export function escape(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

let token = '';

export async function api(path, init = {}) {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');
  const response = await fetch(new URL('api/' + path, document.baseURI), {
    ...init,
    headers,
    cache: 'no-store',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(data.error || 'DNS could not complete the request.'), { status: response.status });
  }
  return data;
}

export function setAccessCode(value) { token = value; }
