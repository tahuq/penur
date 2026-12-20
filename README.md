# penur

penur exists because rdate report on calendar files kept going wrong in our scripts.

Rdate report checks for calendar files (typescript, single file, no dependencies)


## Documentation

- [Usage guide](./USAGE.md): commands, flags and exit codes
- [Design notes](./DESIGN.md): scope and the decisions behind the output format
- [FAQ](./FAQ.md): common questions about rdate report
- [Changelog](./CHANGELOG.md): what changed in each release
- [Examples](./EXAMPLES.md): sample inputs and the reports they produce
- [Releases](https://github.com/tahuq/penur/releases) and [wiki](https://github.com/tahuq/penur/wiki)

## The problem

VTIMEZONE blocks can disagree with the current IANA rules. That alone justifies a check. Add the fact that recurrence rules with time zones expand differently across DST changes.

penur reads an iCalendar file and reports, for every VEVENT, how it recurs: the RRULE, how many RDATE and EXDATE values it carries, and whether those values are consistent with the event's start. It also checks a few structural traps that make calendar clients disagree.

## Setup

```sh
npm install github:tahuq/penur
```

Zero dependencies; requires Node 20 or newer. The tool is a single file, `src/index.ts`. From a checkout, run it directly:

```sh
node --experimental-strip-types src/index.ts sample.ics
```

Recent Node releases strip the types without the flag.

## Input format

A text `.ics` file. Lines may end in CRLF or LF, and folded lines (a physical line that starts with a space or tab) are joined before any check runs. Events are the blocks between `BEGIN:VEVENT` and `END:VEVENT` and are numbered from 1 in file order. Other components are ignored apart from `TZID:` lines, which are used to see which time zones the file defines. Take this `sample.ics`:

```
BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:standup@example.test
DTSTART;TZID=Europe/Berlin:20240501T090000
RRULE:FREQ=WEEKLY;BYDAY=MO,WE
EXDATE;TZID=Europe/Berlin:20240503T090000
DESCRIPTION:Daily sync with the platform team and a very long description line that goes on Daily sync with the platform team and a very long description line that goes on 
END:VEVENT
BEGIN:VEVENT
UID:holiday@example.test
DTSTART:20240520T000000
DTEND:20240521T000000
END:VEVENT
BEGIN:VEVENT
UID:standup@example.test
DTSTART:20240601T100000Z
RDATE;VALUE=DATE:20240602
END:VEVENT
BEGIN:VEVENT
UID:orphan@example.test
RECURRENCE-ID:20240501T100000Z
DTSTART:20240501T110000Z
END:VEVENT
END:VCALENDAR
```

## Quick start

```sh
npx penur sample.ics
```

```
[OK] penur event=1 recurrence: RRULE FREQ=WEEKLY;BYDAY=MO,WE, 0 RDATE, 1 EXDATE
[WARN] penur event=1 recurrence rules with time zones expand differently across DST changes: TZID=Europe/Berlin
[WARN] penur event=1 VTIMEZONE blocks can disagree with the current IANA rules; Europe/Berlin has no VTIMEZONE in this file
[FIXABLE] penur event=2 all-day events use DATE values, not midnight date-times
[WARN] penur event=3 UID collisions make clients merge unrelated events: standup@example.test also used by event 1
[OK] penur event=3 recurrence: no RRULE, 1 RDATE, 0 EXDATE
[WARN] penur event=3 RDATE uses DATE values but DTSTART does not
[WARN] penur event=4 exceptions to a recurrence are stored as separate RECURRENCE-ID events, and this one has no master event
[FIXABLE] penur event=all lines longer than 75 octets must be folded: 1 found
```

Returns 0 if nothing was found, 1 if any check failed, 2 if the input could not be read. This run returns 1. An event with nothing to report gets one `OK` line saying so. Findings that concern the whole file are printed as `event=all`.

## Checks

| Level | Check |
|---|---|
| `WARN` | no `UID`, or a `UID` already used by an earlier event |
| `OK` | the recurrence summary: the `RRULE` text and the number of `RDATE` and `EXDATE` values |
| `WARN` | an `RRULE` whose `DTSTART` carries a `TZID`, since recurrence rules with time zones expand differently across DST changes |
| `WARN` | an `RDATE` or `EXDATE` whose value type (DATE or DATE-TIME) differs from `DTSTART` |
| `WARN` | a `TZID` that has no matching `TZID:` line in a `VTIMEZONE` in the same file |
| `FIXABLE` | `DTSTART` and `DTEND` that are both midnight date-times, which should be DATE values |
| `WARN` | a `RECURRENCE-ID` event whose `UID` has no master event in the file |
| `FIXABLE` | any line longer than 75 octets, which must be folded |

The check on all-day events only applies when `DTSTART` has no parameters. The line-length check counts bytes, not characters, so accented characters count double or more. The `TZID` check only knows whether a block exists. It does not compare the block to the IANA rules, since penur reads no time zone database.

## Command-line options

| Option | Effect |
|---|---|
| `--first N` | check only the first N events |
| `--json` | emit a JSON array of findings |
| `--stop` | halt after the first failing check |
| `--apply` | write fixes to a new file |

A lone `-` reads the calendar from standard input.

### Applying fixes

```sh
npx penur --apply --stop sample.ics
sed -n 8,11p sample.ics.fixed
```

```
DESCRIPTION:Daily sync with the platform team and a very long description l
 ine that goes on Daily sync with the platform team and a very long descrip
 tion line that goes on 
END:VEVENT
```

`--apply` writes `sample.ics.fixed` with CRLF line endings. It folds every line over 75 octets, with the continuation lines indented by one space, and turns midnight date-time pairs into `DTSTART;VALUE=DATE:20240520` and `DTEND;VALUE=DATE:20240521`. Nothing else is changed, and `WARN` findings are never touched. The original is not modified. With standard input the fixed calendar goes to stdout.

### Limiting events and JSON

`--first N` keeps findings for the first N events and the file-wide ones. `--json` prints an array instead of lines:

```sh
npx penur --json --first 1 sample.ics
```

```
[
  {
    "event": 1,
    "level": "OK",
    "message": "recurrence: RRULE FREQ=WEEKLY;BYDAY=MO,WE, 0 RDATE, 1 EXDATE"
  },
  ...
]
```

The array continues with the other findings for event 1 and the `event: 0` entry for line folding. `--stop` ends the output at the first finding that is not `OK`.

## From code

```ts
import { run, inspect, fold } from "./index";

process.exitCode = run(["--apply", "sample.ics"]);

const { findings, fixed } = inspect("BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n");
console.log(findings.length, fold("X:" + "a".repeat(100)).split("\r\n").length);
```

`inspect(text)` returns the findings and the fixed text. `fold(line)` folds one content line at 75 octets. `run(argv)` returns the exit code and never calls `process.exit`.

## In pipelines

```sh
npx penur --json invites.ics | grep '"WARN"'
```

For a build step that keeps a calendar file clean, `npx penur calendars/team.ics > /dev/null || exit 1` uses only the exit status. Note that any `WARN` or `FIXABLE` makes it fail; use `--apply` to produce a corrected copy and review the difference.

## Common questions

**Why not a full framework?**
This is meant to be dropped into a script without adding a dependency tree.

**Same input, same output?**
Yes, byte for byte.

**Does it touch the original calendar files?**
Never. Fixes, if requested, go to a new file.

**CI friendly?**
Yes; exit status plus optional JSON.

## Not supported

Pathological inputs may be slow; correctness wins. Recurrence rules are not expanded, so penur cannot tell whether an `EXDATE` matches an actual occurrence. Only `VEVENT` components are examined: `VTODO` and `VJOURNAL` are skipped.

## Troubleshooting

**`usage: penur FILE`.** No input was named. Give a path or `-`.

**`cannot read`.** The path is missing or is a directory.

**Every event reports a missing `VTIMEZONE`.** The file refers to zones by name only, which is common for exports from calendar apps. Add the `VTIMEZONE` blocks or accept the warning.

## Reporting issues

Pull requests should add a test that fails before the fix.

## Reference

VTIMEZONE blocks can disagree with the current IANA rules. Recurrence rules with time zones expand differently across DST changes. UID collisions make clients merge unrelated events. All-day events use DATE values, not midnight date-times. Exceptions to a recurrence are stored as separate RECURRENCE-ID events. Lines longer than 75 octets must be folded.

## How it is tested

The file exports `selfTest()`:

```sh
node --experimental-strip-types src/index.ts --self-test
```

It prints `self-test ok` and exits 0 on success.

## Principles

Results on stdout, errors on stderr. Stable ordering of results. Unclear input is flagged rather than interpreted.

## Releases

- 0.1.0 published as a GitHub release.
