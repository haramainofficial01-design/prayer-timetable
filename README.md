# Prayer timetable

At a masjid, the call to prayer (adhan) and the start of congregational prayer (iqamah) may be minutes apart. If a poster shows just one time, families have to guess which one it means.

This small Node.js tool turns one approved daily schedule into a printable page or a plain-text table. It keeps the two times separate, leaves sunrise without an iqamah and can reject yesterday’s schedule before you publish it. A volunteer can run it offline, with no package install, account, API key or database.

![Synthetic timetable for Example Centre. Fajr starts at 05:15 and its iqamah is at 05:40. Sunrise has no iqamah.](docs/sample.png)

## Try it in a minute

Install [Node.js](https://nodejs.org/) 22 or 24. From a copy of this repository run

```sh
node timetable.mjs example.json
node timetable.mjs example.json --name "Example Centre" --24h --html > timetable.html
node timetable.mjs example.json --lang ur --24h --html > urdu.html
node --test timetable.test.mjs
```

Open the HTML file in your browser to print it. [The example](example.json) is fictional. Replace the date and every time before using a page at your centre.

## Bring your own schedule

1. Copy the example to a local file. Supply a real calendar date in YYYY-MM-DD format and exactly one row for each of `fajr`, `sunrise`, `dhuhr`, `asr`, `maghrib` and `isha`. You can also wrap the object in a `snapshot` field.
2. Enter local clock times as `5:15 AM` or `05:15`. Each prayer needs both `adhan` and `iqamah`. Put sunrise in its row’s `adhan` field. Any iqamah on that row is ignored.
3. Run with `--today-in` and your centre’s IANA time zone for same-day publication. Leave it out for advance printing. It checks the service date without shifting the times. Use current time zone data. The tool accounts for [Alberta’s clock change](https://www.alberta.ca/albertas-new-time-system-abt) for America/Edmonton.
4. Check the output against the approved timetable. Calculation methods, local overrides, Jumu’ah and special services remain with the schedule provider. The tool cannot tell whether a plausible time is correct.

Here is a read-only example using [Masjid Bilal’s public schedule](https://hbic.ca/prayer-times) in Calgary. There is no default connection to HBIC.

```sh
node timetable.mjs https://hbic.ca/api/content/prayer-snapshot --today-in America/Edmonton --24h
```

| Option | Effect |
| --- | --- |
| `--name "My Centre"` | Add your own heading, up to 100 characters |
| `--lang en`, `ar` or `ur` | Choose English, Arabic or Urdu labels. HTML also sets the reading direction |
| `--24h` | Convert all times to a consistent 24-hour clock. Otherwise retain the input format |
| `--html` | Write a standalone page with no scripts or external assets. Prefer HTML for right-to-left text |
| `--today-in Asia/Karachi` | Fail when the local date and service date differ |

## Integrate or troubleshoot

Import `parseSchedule`, `formatTimetable` or `formatHtml` from `./timetable.mjs`. Parsing returns the date and six ordered rows without unrelated metadata. Rendering accepts an options object with `lang`, `name`, `hour24` and `todayIn`. For example

```js
import { readSchedule, formatHtml } from './timetable.mjs'
const input = await readSchedule('./example.json')
console.log(formatHtml(input, { lang: 'ar', hour24: true }))
```

A bad date, incomplete schedule or explicit stale or failed response exits with an error. Check the source and clock before retrying. Write to a temporary file and check the exit code before replacing any published timetable. A saved page cannot refresh itself. Remove expired pages.

Only use trusted files or direct public HTTPS URLs. Requests have a ten-second timeout, reject redirects, credentials, queries and fragments, and accept at most 256 KiB. The size limit also applies to files. See [security](SECURITY.md) before automating.

## Project and maintainer

[Sahl Shafiq](https://github.com/haramainofficial01-design) built the digital ecosystem for Hazrat Bilal Islamic Centre in Calgary and maintains this independent tool. The centre publishes times on [its website](https://hbic.ca/) and offers [mobile apps](https://hbic.ca/app). This reader works with the public schedule format. The apps have their own implementations.

[MIT license](LICENSE) · [Contributing](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Changes](CHANGELOG.md)
