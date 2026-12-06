import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const keys = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const clock = /^(?:[1-9]|1[0-2]):[0-5][0-9] [AP]M$/;

export function formatTimetable(input) {
  const { serviceDate, prayers } = input.snapshot ?? input;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceDate) || !Array.isArray(prayers)) {
    throw new Error('Expected a service date and prayer rows.');
  }
  const rows = keys.map(key => {
    const matches = prayers.filter(row => row?.key === key);
    const { adhan, iqamah } = matches[0] ?? {};
    if (matches.length !== 1 || !clock.test(adhan) ||
        (key !== 'sunrise' && !clock.test(iqamah))) {
      throw new Error(`Missing or invalid times for ${key}.`);
    }
    const name = key[0].toUpperCase() + key.slice(1);
    return `${name.padEnd(9)} ${adhan.padStart(8)} ${key === 'sunrise' ? '       —' : iqamah.padStart(8)}`;
  });
  return [serviceDate, 'Prayer       Adhan   Iqamah', ...rows].join('\n');
}

async function main([source]) {
  if (!source) throw new Error('Usage: node timetable.mjs <file.json | https://schedule-url>');
  let input;
  if (source.startsWith('https://')) {
    const response = await fetch(source, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`Schedule request returned HTTP ${response.status}.`);
    input = await response.json();
  } else {
    input = JSON.parse(await readFile(source, 'utf8'));
  }
  console.log(formatTimetable(input));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
