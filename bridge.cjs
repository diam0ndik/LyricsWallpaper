'use strict';
const http = require('node:http');
const { timingSafeEqual } = require('node:crypto');
const { spawn } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createInterface } = require('node:readline');
const HOST = '127.0.0.1';
const PORT = 38473;
const ADDRESS = HOST + ':' + PORT;
const TOKEN = Buffer.from('49d8142e4021fa1d62fcb011bb1637fe913d04ea10e4dfa8');
const API = 'https://api.spicylyrics.org';
const key = (process.env.SPICY_LYRICS_SECRET_KEY || '').trim();
delete process.env.SPICY_LYRICS_SECRET_KEY;
if (!/^sl_sk_[A-Za-z0-9_-]+$/.test(key)) {
  console.error('A Spicy Lyrics secret key (sl_sk_...) is required.');
  process.exit(1);
}

let retryAt = 0;
let media = null;
let mediaReadAt = 0;
let mediaWorker;
function startMediaWorker() {
  const command = Buffer.from(readFileSync(join(__dirname, 'media.ps1'), 'utf8'), 'utf16le').toString('base64');
  mediaWorker = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', command], {
    windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'],
  });
  mediaWorker.on('error', () => { media = null; });
  createInterface({ input: mediaWorker.stdout }).on('line', line => {
    try { media = JSON.parse(line); mediaReadAt = Date.now(); } catch { media = null; }
  });
}
async function apiRequest(path) {
  if (Date.now() < retryAt) throw new Error('api_limit');
  const response = await fetch(API + path, {
    headers: { Authorization: 'Bearer ' + key, Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 401 || response.status === 403) throw new Error('api_auth');
  if (response.status === 429) {
    const retry = response.headers.get('retry-after');
    const until = /^\d+$/.test(retry || '') ? Date.now() + Number(retry) * 1000 : Date.parse(retry);
    retryAt = Math.max(Date.now() + 1000, until || Date.now() + 60000);
    throw new Error('api_limit');
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('api_unavailable');
  return (await response.json()).Body;
}

const compactLength = text => text.replace(/\s+/g, '').length;

function vocalText(group) {
  let text = '';
  let offset = 0;
  const cues = [];
  for (const syllable of group.Syllables || []) {
    const part = syllable.Text || '';
    const length = compactLength(part);
    if (length) {
      const start = syllable.StartTime ?? (!cues.length ? group.StartTime : null);
      cues.push([offset, Number.isFinite(start) && start >= 0 ? start : null]);
    }
    offset += length;
    text += part + (syllable.IsPartOfWord ? '' : ' ');
  }
  return { text: text.trim(), cues };
}

function toLines(body) {
  if (!body || !['Line', 'Syllable'].includes(body.Type) || !Array.isArray(body.Content)) return [];
  const vocals = [];
  for (const row of body.Content) {
    if (row.Type !== 'Vocal') continue;
    const group = body.Type === 'Syllable' ? row.Lead : row;
    if (!group) continue;
    const syllables = group.Syllables || [];
    const t = group.StartTime ?? syllables[0]?.StartTime;
    const end = group.EndTime ?? syllables.at(-1)?.EndTime;
    const lead = body.Type === 'Syllable' ? vocalText(group) : {text:(row.Text || '').trim(),cues:[]};
    let {text,cues} = lead;
    if (!Number.isFinite(t) || t < 0 || !text) continue;
    if (body.Type === 'Syllable') {
      for (const part of row.Background || []) {
        const background = vocalText(part);
        if (!background.text || background.text === lead.text) continue;
        const offset = compactLength(text);
        cues.push(...background.cues.map(([i, time]) => [offset + (i ? i + 1 : 0), time]));
        text += ' (' + background.text + ')';
      }
    }
    vocals.push({ t, end, text: text.replace(/\s+/g, ' '), cues });
  }
  const merged = [];
  for (const line of vocals.sort((a, b) => a.t - b.t)) {
    const previous = merged.at(-1);
    if (previous?.t !== line.t) {
      merged.push(line);
      continue;
    }
    if (line.text !== previous.text) {
      const offset = compactLength(previous.text);
      if (previous.cues.length && line.cues.length) {
        previous.cues.push([offset, line.t], ...line.cues.map(([i,time]) => [offset+i+1,time]));
      }
      previous.text += ' / ' + line.text;
    }
    previous.end = Math.max(previous.end || 0, line.end || 0);
  }
  const lines = [];
  for (const [i, line] of merged.entries()) {
    const result = { t: line.t, text: line.text };
    if (Number.isFinite(line.end) && line.end > line.t) result.end = line.end;
    if (line.cues.some(([,time])=>Number.isFinite(time))) result.cues = line.cues;
    lines.push(result);
    const next = merged[i + 1];
    if (Number.isFinite(line.end) && line.end > line.t && (!next || next.t - line.end >= 1)) {
      lines.push({ t: line.end, text: '', inst: true });
    }
  }
  return lines;
}

const CYRILLIC = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя';
const LATIN = ['a','b','v','g','d','e','yo','zh','z','i','y','k','l','m','n','o','p','r','s','t','u','f','kh','ts','ch','sh','shch','','y','','e','yu','ya'];
function normalized(value) {
  return String(value || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '');
}

function romanized(name) {
  return normalized(name)
    .replace(/[а-яё]/g, letter => LATIN[CYRILLIC.indexOf(letter)])
    .replace(/y/g, 'i');
}

function selectTrack(results, params) {
  const candidates = (results || []).filter(item => /^[A-Za-z0-9]{22}$/.test(item.id || ''));
  const exact = candidates.find(item => item.tier === 'exact');
  if (exact) return exact;

  const title = normalized(params.get('title'));
  const album = normalized(params.get('album'));
  const duration = Number(params.get('duration'));
  const artists = (params.get('artist') || '').split(/[,;]+/).map(artist => artist.trim()).filter(Boolean);
  const verified = candidates.filter(item => {
    if (!title || normalized(item.title) !== title) return false;
    const sameAlbum = !!album && normalized(item.album) === album;
    if (duration > 0) {
      if (!Number.isFinite(item.duration) || Math.abs(item.duration - duration) > 2.5) return false;
    } else if (!sameAlbum) return false;
    return artists.some(artist => (item.artists || []).some(credit =>
      normalized(credit) === normalized(artist) ||
      (/[а-яё]/i.test(artist) !== /[а-яё]/i.test(credit) && romanized(artist) === romanized(credit))
    ));
  });
  if (verified.length === 1) return verified[0];
  const albumMatches = album ? verified.filter(item => normalized(item.album) === album) : [];
  return albumMatches.length === 1 ? albumMatches[0] : null;
}

async function nowPlaying(params) {
  const search = await apiRequest('/v1/tracks/search?' + params);
  const match = selectTrack(search?.results, params);
  if (!match) return { lines: [], reason: 'no_match' };
  const body = await apiRequest('/v1/lyrics/' + match.id);
  const lines = toLines(body);
  if (!lines.length) return { lines, reason: 'no_sync' };
  const credit = { source: body.source };
  if (body.source === 'spicy_lyrics') {
    for (const [name, role] of [['uploader', 'Uploader'], ['maker', 'Maker']]) {
      const person = body.UploadAttribution?.[role];
      if (person) credit[name] = { username: person.username, url: person.url };
    }
  }
  return { lines, duration: match.duration, credit };
}

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  // Wallpaper Engine loads local web projects as files with an opaque origin.
  const origin = req.headers.origin;
  if (req.headers.host !== ADDRESS || (origin !== undefined && origin !== 'null')) {
    send(res, 403, { error: 'bridge_access' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  if (origin === 'null') res.setHeader('Access-Control-Allow-Origin', 'null');
  res.setHeader('Vary', 'Origin');
  let url;
  try { url = new URL(req.url, 'http://' + ADDRESS); }
  catch { send(res, 400, { error: 'bad_request' }); return; }
  if (url.host !== ADDRESS || !['/now-playing', '/media'].includes(url.pathname)) {
    send(res, 404, { error: 'bad_request' });
    return;
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Methods': 'GET',
      'Access-Control-Allow-Headers': 'X-Kinetic-Lyrics',
      'Access-Control-Allow-Private-Network': 'true',
    });
    res.end();
    return;
  }
  const supplied = Buffer.from(req.headers['x-kinetic-lyrics'] || '');
  if (req.method !== 'GET' || supplied.length !== TOKEN.length || !timingSafeEqual(supplied, TOKEN)) {
    send(res, 403, { error: 'bridge_access' });
    return;
  }
  if (url.pathname === '/media') {
    send(res, 200, Date.now() - mediaReadAt < 5000 ? media : null);
    return;
  }
  const params = new URLSearchParams({ limit: '5' });
  for (const name of ['title', 'artist', 'album']) {
    const value = url.searchParams.get(name)?.trim();
    if (value) params.set(name, value.slice(0, 250));
  }
  const duration = Number(url.searchParams.get('duration'));
  if (Number.isFinite(duration) && duration > 0 && duration <= 36000) params.set('duration', String(duration));
  if (!params.has('title') || !params.has('artist')) {
    send(res, 400, { error: 'bad_request' });
    return;
  }
  try {
    send(res, 200, await nowPlaying(params));
  } catch (error) {
    const code = ['api_auth', 'api_limit'].includes(error.message) ? error.message : 'api_unavailable';
    send(res, { api_auth: 401, api_limit: 429, api_unavailable: 502 }[code], { error: code });
  }
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'The helper port is already in use.' : 'Unable to start the local helper.');
  process.exitCode = 1;
});
server.listen(PORT, HOST, () => {
  console.log('Lyrics helper is ready at ' + ADDRESS + '. Keep this window open.');
  if (process.platform === 'win32') {
    try { startMediaWorker(); } catch { console.warn('Windows media fallback is unavailable.'); }
  }
});
function close() { mediaWorker?.kill(); server.close(); }
process.once('SIGINT', close);
process.once('SIGTERM', close);
