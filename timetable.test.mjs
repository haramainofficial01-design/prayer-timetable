import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { formatTimetable } from './timetable.mjs';

const example = JSON.parse(readFileSync(new URL('./example.json', import.meta.url)));

test('formats published rows and ignores unrelated snapshot fields', () => {
  const output = formatTimetable({ snapshot: { ...example, importantAnnouncement: 'omit me' } });
  assert.match(output, /Sunrise\s+9:24 AM\s+—/);
  assert.match(output, /Maghrib\s+5:30 PM\s+5:40 PM/);
  assert.doesNotMatch(output, /omit me/);
});

test('rejects incomplete and invalid times', () => {
  assert.throws(() => formatTimetable({ ...example, prayers: [] }), /fajr/);
  assert.throws(() => formatTimetable({
    ...example, prayers: [{ ...example.prayers[0], iqamah: '99:99 AM' }, ...example.prayers.slice(1)]
  }), /fajr/);
});
