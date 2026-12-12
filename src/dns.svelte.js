import { tick } from 'svelte';
import { observeWorkspaceBreakpointFocus } from 'uikit-lit/foundation';
import { capabilities, keyOf, matching, recordIssue, settingIssue } from './dns.js';

const compact = matchMedia('(width < 700px)');
const wide = matchMedia('(width >= 900px)');

export const sections = [
  { id: 'overview', title: 'Overview', symbol: 'waveform' },
  { id: 'names', title: 'Names', symbol: 'globe' },
  { id: 'log', title: 'Log', symbol: 'text.alignleft' },
  { id: 'settings', title: 'Settings', symbol: 'gearshape' },
];

export const app = $state({
  board: null, problem: '', section: 'names', selected: '', query: '', busy: false, navOpen: false,
  toast: '', undo: null, drafts: {}, editor: null, discard: false, serverBusy: '', serverError: '',
  log: null, docker: { value: '', error: '' }, compact: compact.matches, wide: wide.matches,
});

let session = 0;
let polling = false;
let undoTimer;
let toastTimer;
const element = id => document.getElementById(id);
const focus = async id => { await tick(); element(id)?.focus(); };

export const records = () => app.board?.records ?? [];
export const current = () => records().find(row => keyOf(row) === app.selected);
export const visible = () => matching(records(), app.query);
export const others = row => records().filter(item => item.name === row.name && keyOf(item) !== keyOf(row));
export const offered = () => capabilities(app.board?.server);

async function api(path, init = {}) {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');
  const response = await fetch(new URL('api/' + path, document.baseURI), { ...init, headers, cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'DNS could not complete the request.'), { status: response.status });
  return data;
}

function say(message, undo = null) {
  clearTimeout(toastTimer);
  clearTimeout(undoTimer);
  app.toast = message;
  app.undo = undo;
  const clear = () => { app.toast = ''; app.undo = null; };
  if (undo) undoTimer = setTimeout(clear, 8500);
  else toastTimer = setTimeout(clear, 3500);
}

const navigationReturnTarget = () => (compact.matches && current() ? 'record-title' : 'sidebar-toggle');

export function setNavigation(open, moveFocus = true) {
  app.navOpen = open && !wide.matches;
  if (moveFocus) void focus(app.navOpen ? 'nav-' + app.section : navigationReturnTarget());
}

export function navigate(section) {
  if (app.busy) return;
  app.section = section;
  app.selected = '';
  app.serverError = '';
  setNavigation(false, false);
  void focus('primary-title');
  if (section === 'log') void readLog();
}

export function choose(key) {
  app.selected = key;
  void focus('record-title');
}

export function back() {
  const key = app.selected;
  app.selected = '';
  void focus(key && records().some(row => keyOf(row) === key) ? 'row-' + key : 'primary-title');
}

export function search(text) {
  app.query = text;
}

function routeFailure(error) {
  if (error.status === 401) clearBoard(error.message);
  else say(error.message);
}

function clearBoard(message) {
  session += 1;
  Object.assign(app, { board: null, problem: message, section: 'names', selected: '', query: '', undo: null, toast: '',
    drafts: {}, editor: null, discard: false, log: null, navOpen: false });
  clearTimeout(undoTimer);
  clearTimeout(toastTimer);
}

export async function openBoard() {
  app.problem = '';
  try {
    app.board = await api('board');
  } catch (error) {
    app.problem = error.message;
  }
}

/** Read the board again; a quiet read keeps the window still unless something changed elsewhere (story 015). */
export async function refresh(quiet = false) {
  if (polling) return;
  polling = true;
  const requested = session;
  const previous = app.board;
  try {
    const result = await api('board');
    if (requested !== session || (quiet && (app.busy || app.board !== previous))) return;
    const hadDetailFocus = element('detail')?.contains(document.activeElement);
    app.board = result;
    if (app.selected && !current()) {
      app.selected = '';
      if (hadDetailFocus) void focus('primary-title');
    }
  } catch (error) {
    if (requested === session && (!quiet || error.status === 401)) routeFailure(error);
  } finally {
    polling = false;
  }
}

export async function deleteRecord() {
  const row = current();
  if (!row || app.busy) return;
  app.busy = true;
  const requested = session;
  try {
    const params = new URLSearchParams({ name: row.name, address: row.address });
    await api('records?' + params, { method: 'DELETE' });
    if (requested !== session) return;
    app.board.records = records().filter(item => keyOf(item) !== keyOf(row));
    app.selected = '';
    say('Deleted ' + row.name + ' at ' + row.address, row);
    void focus('primary-title');
  } catch (error) {
    if (requested === session) routeFailure(error);
  } finally {
    app.busy = false;
  }
  if (requested === session && app.board) void refresh();
}

export async function undoDelete() {
  const row = app.undo;
  if (!row || app.busy) return;
  app.busy = true;
  const requested = session;
  try {
    try {
      await api('records', { method: 'POST', body: JSON.stringify(row) });
    } catch (error) {
      if (error.status !== 409 || !error.message.includes('already held')) throw error;
    }
    if (requested !== session) return;
    app.query = '';
    if (!records().some(item => keyOf(item) === keyOf(row))) app.board.records.push(row);
    app.section = 'names';
    app.selected = keyOf(row);
    say('Restored ' + row.name + ' at ' + row.address);
    void focus('record-title');
  } catch (error) {
    if (requested === session) routeFailure(error);
  } finally {
    app.busy = false;
  }
  if (requested === session && app.board) void refresh();
}

/* The Add sheet: a draft that keeps refused input (story 004) and asks before it is thrown away (story 008). */

export function openEditor() {
  setNavigation(false, false);
  app.editor = { name: '', address: '', subdomains: false, issues: { name: '', address: '' }, refusal: '' };
}

export const editorError = () => app.editor && (app.editor.issues.name || app.editor.issues.address || app.editor.refusal);

export function canAdd() {
  const form = app.editor;
  return !!form && !app.busy && !!form.name.trim() && !!form.address.trim() && !form.issues.name && !form.issues.address;
}

export function editField(field, value) {
  app.editor[field] = value;
  if (field in app.editor.issues) app.editor.issues[field] = '';
  app.editor.refusal = '';
}

export function checkField(field) {
  if (!app.editor) return undefined;
  app.editor.issues[field] = recordIssue(field, app.editor[field]);
  return app.editor.issues[field];
}

export function cancelEditor() {
  if (app.busy || !app.editor) return;
  const { name, address, subdomains } = app.editor;
  if (name || address || subdomains) app.discard = true;
  else app.editor = null;
}

export function discardEditor() {
  app.discard = false;
  app.editor = null;
}

export async function addRecord() {
  if (app.busy || !app.editor) return;
  const issues = ['name', 'address'].map(checkField);
  if (issues.some(Boolean) || !app.editor.name.trim() || !app.editor.address.trim()) return;
  const { name, address, subdomains } = app.editor;
  app.busy = true;
  const requested = session;
  try {
    const row = await api('records', { method: 'POST', body: JSON.stringify({ name, address, subdomains }) });
    if (requested !== session) return;
    app.board.records.push({ name: row.name, address: row.address, subdomains: row.subdomains });
    app.query = '';
    app.selected = keyOf(row);
    app.editor = null;
    say('Name added.');
    void focus('record-title');
  } catch (error) {
    if (error.status === 401) clearBoard(error.message);
    else if (requested === session && app.editor) app.editor.refusal = error.message;
  } finally {
    app.busy = false;
  }
  if (requested === session && app.board) void refresh();
}

/* Settings: each field is saved on its own and keeps its own draft (decision 008). */

export const settingValue = field => app.drafts[field]?.value ?? String(app.board.settings[field]);
export const settingDirty = field => settingValue(field) !== String(app.board.settings[field]);

export function editSetting(field, value) {
  app.drafts[field] = { value, error: '' };
}

export function checkSetting(field) {
  if (!app.drafts[field]) return '';
  app.drafts[field].error = settingIssue(field, app.drafts[field].value);
  return app.drafts[field].error;
}

export function revertSetting(field) {
  delete app.drafts[field];
}

export async function saveSetting(field) {
  if (app.busy || !app.drafts[field] || checkSetting(field)) return;
  const { value } = app.drafts[field];
  app.busy = true;
  try {
    app.board = await api('settings/' + field, { method: 'PUT', body: JSON.stringify({ value }) });
    if (app.drafts[field]?.value === value) delete app.drafts[field];
    say('Setting saved.');
  } catch (error) {
    if (error.status === 401) clearBoard(error.message);
    else app.drafts[field] = { value, error: error.message };
  } finally {
    app.busy = false;
  }
}

/** The switch moves itself; it is put back to the saved value when the change is refused. */
export async function setLogging(control) {
  if (app.busy) { control.isOn = app.board.settings.log_every; return; }
  app.busy = true;
  try {
    app.board = await api('settings/log_every', { method: 'PUT', body: JSON.stringify({ value: control.isOn }) });
    say('Logging preference saved.');
  } catch (error) {
    routeFailure(error);
  } finally {
    app.busy = false;
    if (app.board) control.isOn = app.board.settings.log_every;
  }
}

/* The server, its log and its Docker: offered only by a provider that reports them (NEOC-616). */

export async function setServer(control) {
  const enabled = control.isOn;
  if (app.busy || !offered().has('control')) { control.isOn = !enabled; return; }
  app.busy = true;
  app.serverBusy = enabled ? 'on' : 'off';
  app.serverError = '';
  try {
    app.board = await api('server', { method: 'PUT', body: JSON.stringify({ enabled }) });
  } catch (error) {
    if (error.status === 401) clearBoard(error.message);
    else app.serverError = error.message;
  } finally {
    app.busy = false;
    app.serverBusy = '';
    if (app.board) control.isOn = app.board.server.enabled;
  }
}

export async function retryServer() {
  if (app.busy || !offered().has('control')) return;
  app.busy = true;
  app.serverBusy = 'on';
  app.serverError = '';
  try {
    app.board = await api('server/retry', { method: 'POST' });
  } catch (error) {
    if (error.status === 401) clearBoard(error.message);
    else app.serverError = error.message;
  } finally {
    app.busy = false;
    app.serverBusy = '';
  }
}

export async function readLog() {
  if (!offered().has('log')) { app.log = null; return; }
  try {
    app.log = await api('log');
  } catch (error) {
    if (error.status === 401) clearBoard(error.message);
  }
}

export const dockerIssue = value => (value.trim() && !/^(?:(?:tcp|ssh|unix):\/\/)?[\w.:@/[\]-]+$/i.test(value.trim())
  ? 'The address is not one Docker can be reached at.' : '');

export function editDocker(value) {
  app.docker = { value, error: '' };
}

export async function connectDocker() {
  const { value } = app.docker;
  const issue = dockerIssue(value);
  if (issue) { app.docker.error = issue; return; }
  if (app.busy || !offered().has('docker')) return;
  app.busy = true;
  try {
    app.board = await api('docker', { method: 'PUT', body: JSON.stringify({ address: value.trim() }) });
    app.docker = { value: '', error: '' };
    say('Using Docker on ' + (app.board.server.docker?.address || 'this machine') + '.');
  } catch (error) {
    if (error.status === 401) clearBoard(error.message);
    else app.docker = { value, error: error.message };
  } finally {
    app.busy = false;
  }
}

export function start() {
  const stopObserving = observeWorkspaceBreakpointFocus(element('workspace'), {
    breakpoints: [wide, compact],
    onChange(breakpoint) {
      app.compact = compact.matches;
      app.wide = wide.matches;
      if (breakpoint === wide) setNavigation(false, false);
    },
    fallback(previousFocus) {
      if (previousFocus.matches('[data-action="back"]')) return element('record-title');
      if (wide.matches) return element('sidebar-title');
      return element(navigationReturnTarget());
    },
  });
  const keydown = event => {
    if (event.key === 'Escape' && app.navOpen) { setNavigation(false); return; }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && app.undo && !app.editor && app.section === 'names'
      && !event.composedPath().some(node => node instanceof Element && node.matches('input,textarea,[contenteditable]'))) {
      event.preventDefault();
      void undoDelete();
    }
  };
  const timer = setInterval(() => {
    if (!app.board || document.hidden || app.busy) return;
    void refresh(true);
    if (app.section === 'log' && app.board.server.enabled) void readLog();
  }, 1400);
  document.addEventListener('keydown', keydown);
  void openBoard();
  return () => {
    stopObserving();
    clearInterval(timer);
    document.removeEventListener('keydown', keydown);
  };
}
