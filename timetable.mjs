import { open } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const keys = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const labels = {
  en: ['Prayer', 'Adhan', 'Iqamah', 'Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'],
  ar: ['الصلاة', 'الأذان', 'الإقامة', 'الفجر', 'الشروق', 'الظهر', 'العصر', 'المغرب', 'العشاء'],
  ur: ['نماز', 'اذان', 'اقامت', 'فجر', 'طلوع آفتاب', 'ظہر', 'عصر', 'مغرب', 'عشاء'],
};
const limit = 256 * 1024;

function clock(value) {
  if (typeof value !== 'string') return;
  const match = /^(1[0-2]|[1-9]):([0-5]\d) ([AP]M)$/.exec(value);
  if (match) return [(Number(match[1]) % 12) + (match[3] === 'PM' ? 12 : 0), match[2]];
  const military = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (military) return [Number(military[1]), military[2]];
}

function dateInZone(timeZone, now) {
  if (typeof timeZone !== 'string' || !timeZone.trim()) throw new Error('Provide a time zone.');
  try {
    // Older Node/ICU builds roll Alberta back an hour in winter.
    // https://www.alberta.ca/albertas-new-time-system-abt
    const zone = timeZone === 'America/Edmonton' && now >= Date.parse('2026-11-01T08:00:00Z')
      ? 'Etc/GMT+6' : timeZone;
    const format = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
    const parts = Object.fromEntries(format.formatToParts(now).map(p => [p.type, p.value]));
    return [parts.year, parts.month, parts.day].join('-');
  } catch {
    throw new Error('Invalid time zone or date.');
  }
}

// Only return the fields a timetable needs. Never pass the source object to a renderer.
export function parseSchedule(input, { todayIn, now = new Date() } = {}) {
  const source = input?.snapshot ?? input;
  if (source?.stale === true || input?.stale === true || source?.ok === false || input?.ok === false) throw new Error('Source flagged the schedule as stale or unavailable.');
  const { serviceDate, prayers } = source ?? {};
  if (typeof serviceDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(serviceDate) ||
      !Number.isFinite(Date.parse(serviceDate)) || new Date(serviceDate).toISOString().slice(0, 10) !== serviceDate ||
      !Array.isArray(prayers)) throw new Error('Expected a valid service date and prayer rows.');
  if (todayIn !== undefined && dateInZone(todayIn, now) !== serviceDate) {
    throw new Error('Schedule does not match the local service day.');
  }
  const rows = keys.map(key => {
    const matches = prayers.filter(row => row?.key === key);
    const { adhan, iqamah } = matches[0] ?? {};
    if (matches.length !== 1 || !clock(adhan) || (key !== 'sunrise' && !clock(iqamah))) {
      throw new Error(`Missing or invalid times for ${key}.`);
    }
    return { key, adhan, iqamah: key === 'sunrise' ? null : iqamah };
  });
  if (prayers.length !== rows.length) throw new Error('Expected exactly six rows.');
  return { serviceDate, prayers: rows };
}

function cells(input, options) {
  const { serviceDate, prayers } = parseSchedule(input, options);
  const { lang = 'en', hour24 = false, name = '' } = options;
  if (typeof lang !== 'string' || !Object.hasOwn(labels, lang)) throw new Error('Choose en, ar or ur.');
  if (typeof name !== 'string' || name.length > 100 || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(name)) {
    throw new Error('Invalid organization name.');
  }
  const format = t => {
    if (t === null) return '—';
    if (!hour24) return t;
    const [h, m] = clock(t);
    return String(h).padStart(2, '0') + ':' + m;
  };
  const rows = prayers.map((row, i) => [labels[lang][i + 3], format(row.adhan), format(row.iqamah)]);
  return { lang, title: [name.trim(), serviceDate].filter(Boolean).join(' · '), header: labels[lang].slice(0, 3), rows };
}

export function formatTimetable(input, options = {}) {
  const { title, header, rows } = cells(input, options);
  const line = ([label, start, congregation]) => [label.padEnd(9), start.padStart(8), congregation.padStart(8)].join(' ');
  return [title, line(header), ...rows.map(line)].join('\n');
}

function escape(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function formatHtml(input, options = {}) {
  const { title, header, rows, lang } = cells(input, options);
  const caption = escape(title);
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'en' ? 'ltr' : 'rtl'}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${caption}</title>
<style>
:root { color-scheme: light dark; font: 110%/1.6 system-ui, sans-serif }
body { margin: 4vh auto; max-width: 36rem; padding: 0 .5rem }
table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums }
caption { font-size: 1.3em; font-weight: 650; margin-block-end: 1rem; overflow-wrap: anywhere }
th, td { text-align: end; border-bottom: 1px solid #829797; padding: .65em .26em }
th:first-child { text-align: start }
body { container-type: inline-size }
@container (width < 14rem) {
  th, td { padding-inline: .05em }
  th { overflow-wrap: anywhere }
}
thead { background: #144353; color: white }
@media print { :root { color-scheme: light } thead { color: black; background: white } }
</style>
<table>
<caption>${caption}</caption>
<thead><tr>${header.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
<tbody>
${rows.map(([label, a, i]) => `<tr><th scope="row">${label}</th><td><bdi dir="ltr">${a}</bdi></td><td><bdi dir="ltr">${i}</bdi></td></tr>`).join('\n')}
</tbody>
</table>
</html>`;
}

export async function readSchedule(source, request = fetch) {
  const chunks = [];
  let length = 0;
  async function consume(stream) {
    for await (const chunk of stream) {
      length += chunk.byteLength;
      if (length > limit) throw new Error('Schedule exceeds 256 KiB.');
      chunks.push(chunk);
    }
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(source)) {
    let url;
    try { url = new URL(source); } catch { throw new Error('Invalid URL.'); }
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
      throw new Error('Use a public HTTPS URL without credentials, query or fragment.');
    }
    const response = await request(url, { signal: AbortSignal.timeout(10000), redirect: 'error' })
      .catch(() => { throw new Error('Schedule request failed.'); });
    if (!response.ok || !response.body) throw new Error('Schedule request unsuccessful.');
    await consume(response.body);
  } else {
    const handle = await open(source);
    try {
      if (!(await handle.stat()).isFile()) throw new Error('Expected a regular file.');
      await consume(handle.createReadStream({ autoClose: false }));
    } finally { await handle.close(); }
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new Error('Invalid schedule JSON.'); }
}

async function main(args) {
  const usage = 'Usage: node timetable.mjs <file.json | https://schedule-url> [--name NAME] [--lang en|ar|ur] [--today-in ZONE] [--24h] [--html]';
  const [source, ...flags] = args;
  if (source === '--help') return console.log(usage);
  if (!source || source.startsWith('-')) throw new Error(usage);
  const opts = {};
  let output = formatTimetable;
  const fields = new Map([['--name', 'name'], ['--lang', 'lang'], ['--today-in', 'todayIn']]);
  while (flags.length) {
    const flag = flags.shift();
    if (flag === '--html') output = formatHtml;
    else if (flag === '--24h') opts.hour24 = true;
    else if (fields.has(flag) && flags[0] && !flags[0].startsWith('--')) opts[fields.get(flag)] = flags.shift();
    else throw new Error(usage);
  }
  console.log(output(await readSchedule(source), opts));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.code || error.name !== 'Error' ? 'Could not read the schedule.' : error.message);
    process.exitCode = 1;
  });
}
