import { fileURLToPath } from "node:url";
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { formatTimetable, formatHtml, parseSchedule, readSchedule } from './timetable.mjs';

const example = JSON.parse(readFileSync(new URL('./example.json', import.meta.url)));

test('formats published rows and ignores unrelated snapshot fields', () => {
  const output = formatTimetable({ snapshot: { ...example, importantAnnouncement: 'omit me' } });
  assert.match(output, /Sunrise\s+6:45 AM\s+—/);
  assert.match(output, /Maghrib\s+6:11 PM\s+6:16 PM/);
  assert.doesNotMatch(output, /omit me/);
});

test('rejects incomplete and invalid times', () => {
  assert.throws(() => formatTimetable({ ...example, prayers: [] }), /fajr/);
  assert.throws(() => formatTimetable({
    ...example, prayers: [{ ...example.prayers[0], iqamah: '99:99 AM' }, ...example.prayers.slice(1)]
  }), /fajr/);
});

test('normalizes shuffled rows without mutating input or copying metadata', () => {
  const copy = structuredClone(example);
  copy.prayers.reverse();
  copy.prayers[0].note = 'omit';
  copy.prayers[4].iqamah = '1:00 PM';
  const out = parseSchedule({ snapshot: copy });
  assert.deepEqual(out.prayers.map(p => p.key), example.prayers.map(p => p.key));
  assert.equal(out.prayers[1].iqamah, null);
  assert.equal(copy.prayers[0].key, 'isha');
  assert.ok(!JSON.stringify(out).includes('omit'));
});

test('rejects invented dates, failed responses and stale schedules', () => {
  for (const invalid of [null, {}, { ...example, serviceDate: '2026-02-29' },
    { ...example, serviceDate: ['2032-02-29'] }, { snapshot: { ...example, stale: true } },
    { ok: false, snapshot: example }]) assert.throws(() => parseSchedule(invalid));
});

test('rejects duplicate, unrecognized or malformed rows', () => {
  for (const extra of [example.prayers[0], { key: 'other' }, null]) {
    assert.throws(() => parseSchedule({ ...example, prayers: [...example.prayers, extra] }));
  }
  for (const value of ['00:30 AM','24:00','13:60','7:30 pm', ['5:00 PM'], null]) {
    const input = structuredClone(example);
    input.prayers[0].adhan = value;
    assert.throws(() => parseSchedule(input), /fajr/);
  }
});

test('checks the service day in the specified zone independently of server time', () => {
  const now = new Date('2032-03-01T02:00:00Z');
  assert.doesNotThrow(() => parseSchedule(example, { now, todayIn: 'America/Edmonton' }));
  assert.throws(() => parseSchedule(example, { now, todayIn: 'Asia/Karachi' }), /service day/);
  assert.throws(() => parseSchedule(example, { now, todayIn: 'Made/Up' }), /time zone/);
});

test('preserves adhan and iqamah on both sides of midnight and noon', () => {
  const input = structuredClone(example);
  Object.assign(input.prayers[0], { adhan: '12:04 AM', iqamah: '00:35' });
  const output = formatTimetable(input, { hour24: true });
  assert.match(output, /Fajr\s+00:04\s+00:35/);
  assert.match(output, /Dhuhr\s+12:18\s+12:45/);
  assert.match(output, /Isha\s+19:31\s+20:00/);
});

test('escapes organization names and renders a semantic table with isolated time direction', () => {
  for (const lang of ['en', 'ur', 'ar']) {
    const html = formatHtml(example, { name: '<Demo> & Centre', lang });
    assert.match(html, /&lt;Demo&gt; &amp; Centre/);
    assert.equal(html.match(/scope="row"/g).length, 6);
    assert.equal(html.match(/scope="col"/g).length, 3);
    assert.equal(html.match(/dir="ltr">[0-9]/g).length, 11);
    assert.equal(html.includes('dir="rtl"'), lang !== 'en');
    assert.doesNotMatch(html, /<script|<Demo>|https?:/);
  }
  assert.throws(() => formatHtml(example, { lang: 'constructor' }));
  assert.throws(() => formatTimetable(example, { name: 'a\x1b[2J' }));
});

test('reads the offline example without a fetch', async () => {
  const path = new URL('./example.json', import.meta.url);
  const source = await readSchedule(fileURLToPath(path), () => assert.fail());
  assert.deepEqual(source, example);
});

test('rejects insecure and credential-bearing sources before any network call', async () => {
  for (const source of ['http://example.org', 'https://user@example.org', 'https://example.org/?id=x', 'file:///example']) {
    await assert.rejects(readSchedule(source, () => assert.fail()), /public HTTPS/);
  }
});

test('HTTPS reads are bounded and reject redirects, bad responses and malformed JSON', async () => {
  const url = 'https://example.org/schedule';
  const data = await readSchedule(url, async (target, opts) => {
    assert.equal(target.href, url);
    assert.equal(opts.redirect, 'error');
    assert.ok(opts.signal instanceof AbortSignal);
    return Response.json(example);
  });
  assert.deepEqual(data, example);
  await assert.rejects(readSchedule(url, async () => new Response('x'.repeat(262145))), /256 KiB/);
  await assert.rejects(readSchedule(url, async () => new Response('private text')), /^Error: Invalid schedule JSON\.$/);
  await assert.rejects(readSchedule(url, async () => new Response('', { status: 404 })), /unsuccessful/);
});

test('Alberta rolls over at 06:00 UTC in December 2026 even on older Node builds', () => {
  const input = { ...example, serviceDate: '2026-12-13' };
  const todayIn = 'America/Edmonton';
  assert.throws(() => parseSchedule(input, { todayIn, now: new Date('2026-12-13T05:59:59Z') }), /service day/);
  assert.doesNotThrow(() => parseSchedule(input, { todayIn, now: new Date('2026-12-13T06:00:00Z') }));
});

test('refuses stale envelopes and failed nested sources', () => {
  assert.throws(() => parseSchedule({ stale: true, snapshot: example }), /stale/);
  assert.throws(() => parseSchedule({ snapshot: { ...example, ok: false } }), /unavailable/);
});
