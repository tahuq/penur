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

## Setup

```sh
npm install github:tahuq/penur
```

Zero dependencies; requires Node 20 or newer.

## Quick start

```sh
npx penur sample.ical
```

From code:

```ts
import { run } from "./index";

process.exitCode = run(["--apply", "sample.ical"]);
```

Returns 0 if nothing was found, 1 if any check failed, 2 if the input could not be read.

## Command-line options

| Option | Effect |
|---|---|
| `--first N` | check only the first N events |
| `--json` | emit a JSON array of findings |
| `--stop` | halt after the first failing check |

## Checks

- UID collisions make clients merge unrelated events.
- All-day events use DATE values, not midnight date-times.
- Exceptions to a recurrence are stored as separate RECURRENCE-ID events.
- Lines longer than 75 octets must be folded.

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

Pathological inputs may be slow; correctness wins.

## Reporting issues

Pull requests should add a test that fails before the fix.

## Reference

VTIMEZONE blocks can disagree with the current IANA rules. Recurrence rules with time zones expand differently across DST changes. UID collisions make clients merge unrelated events. All-day events use DATE values, not midnight date-times. Exceptions to a recurrence are stored as separate RECURRENCE-ID events. Lines longer than 75 octets must be folded.

## Example run

```
[WARN] penur event=1 VTIMEZONE blocks can disagree with the current IANA rules
[OK] penur event=2 recurrence rules with time zones expand differently across D
[OK] penur event=3 UID collisions make clients merge unrelated events
[FIXABLE] penur event=4 all-day events use DATE values, not midnight date-times
```

## How it is tested

Tests run every check against small inputs and compare the result with a golden file. Regressions get a new golden file.

## Principles

Results on stdout, errors on stderr. Stable ordering of results. Unclear input is flagged rather than interpreted.

## Releases

- 0.1.0 published as a GitHub release.
