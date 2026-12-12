/** Pure DNS rules: record keys and checks, the board's counts, and the server's status sentence. */

export const keyOf = ({ name, address }) => name + '|' + address;

const plural = (count, one, many = one + 's') => count + ' ' + (count === 1 ? one : many);

/** The searched records, in the board's order: a name or address containing the phrase. */
export function matching(records, query) {
  const phrase = query.trim().toLowerCase();
  return records.filter(row => !phrase || row.name.includes(phrase) || row.address.toLowerCase().includes(phrase));
}

export function countText(rows) {
  return plural(new Set(rows.map(row => row.name)).size, 'name') + ', ' + plural(rows.length, 'address', 'addresses');
}

/** The names that answer for a record: itself, and everything under it when it says so. */
export const answers = row => [row.name, ...(row.subdomains ? ['*.' + row.name] : [])];

export const tileSymbol = row => (row.subdomains ? 'globe' : 'point.3.connected.trianglepath.dotted');

/** The canonical form of an IP address, or '' when it is not one. */
export function addressKey(input) {
  const address = input.trim();
  if (address.includes(':')) {
    if (!/^[\da-f:.]{1,45}$/i.test(address)) return '';
    const dotted = address.includes('.') && address.split(':').at(-1);
    if (dotted && !addressKey(dotted)) return '';
    try { return new URL('http://[' + address + ']/').hostname; } catch { return ''; }
  }
  const octets = address.split('.');
  return octets.length === 4 && octets.every(octet => /^(0|[1-9]\d{0,2})$/.test(octet) && Number(octet) <= 255) ? address : '';
}

export function recordIssue(field, value) {
  const text = value.trim();
  if (!text) return '';
  if (field === 'address') return addressKey(text) ? '' : 'Not an IP address, like 192.0.2.10 or 2001:db8::10.';
  const name = text.replace(/\.$/, '');
  if (name.includes(':') || addressKey(name)) return 'Put the IP address in Address.';
  return name.length <= 253 && name.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
    ? '' : 'Only letters, digits, hyphens and dots, like nas.example.test.';
}

export function settingIssue(field, value) {
  if (field === 'port') {
    const port = value.trim();
    return /^\d+$/.test(port) && Number(port) >= 1 && Number(port) <= 65535 ? '' : 'A number from 1 to 65535.';
  }
  const addresses = new Set();
  for (const entry of value.split(/[,\s]+/).filter(Boolean)) {
    const canonical = addressKey(entry);
    if (!canonical) return 'Not an IP address: ' + entry + '.';
    addresses.add(canonical);
    if (addresses.size > 8) return 'Use at most 8 upstream servers.';
  }
  return '';
}

/** What the provider can do. The qualified provider reports none (no DNS adapter): Overview and Log say so. */
export function capabilities(server) {
  return new Set(server?.supported === true && Array.isArray(server.capabilities) ? server.capabilities : []);
}

/** The status sentence and its dot's tone (story 001); busy is the change this window has in progress. */
export function serverStatus(server, port, busy = '') {
  if (server?.supported !== true) return { text: 'Service unavailable', tone: 'gray' };
  if (server.docker_reachable === false) return { text: 'Docker unreachable', tone: 'red' };
  if (busy === 'off' || server.busy === 'off') return { text: 'Turning off', tone: 'gray' };
  if (busy === 'on' || server.busy === 'on') return { text: 'Working', tone: 'gray' };
  if (!server.enabled) return { text: 'Off', tone: 'gray' };
  if (server.state === 'running') {
    return server.current === false ? { text: 'Running with older settings', tone: 'orange' } : { text: 'Answering on port ' + port, tone: 'green' };
  }
  if (server.state === 'restarting') return { text: 'Restarting', tone: 'orange' };
  return { text: 'Not running', tone: 'red' };
}

/** Why a server that is wanted on is not answering (story 006), or null. */
export function serverWarning(server, busy = '') {
  if (server?.supported !== true || !server.enabled || busy || server.busy || server.docker_reachable === false) return null;
  const reason = fallback => server.problem || fallback;
  switch (server.state) {
    case 'running': return server.current === false
      ? { title: 'The server is running with older settings', reason: reason('Its container was made before the last change.') } : null;
    case 'restarting': return { title: 'The server keeps restarting', reason: reason('Its log says why.') };
    case 'stopped': return { title: 'The server is not running', reason: reason('Its container stopped.') };
    default: return { title: 'The server is not running', reason: reason('Its container is gone.') };
  }
}

export const dockerLabel = server => server?.docker?.address || 'This machine';
