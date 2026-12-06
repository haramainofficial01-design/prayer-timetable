# Prayer and iqamah timetable

A standalone, dependency-free Node.js 22+ command-line viewer for mosque schedules. Copy this folder to run it independently. It reads published times and displays them in prayer order, with a separate column for iqamah.

```sh
node timetable.mjs example.json
node timetable.mjs https://hbic.ca/api/content/prayer-snapshot
node --test timetable.test.mjs
```

Provide a JSON object with a `serviceDate` (YYYY-MM-DD) and six `prayers` rows as shown in the example, or wrap that object in `snapshot`. The source supplies local clock strings and applies any schedule adjustments before publishing. The viewer does not calculate times or administer the schedule. The example is a historical snapshot.

Only the service date, prayer keys, and displayed times are used. Running with a local file makes no network request. Running with a URL fetches only the HTTPS endpoint you supply. No credentials or package installation are needed.
