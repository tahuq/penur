# Using penur

This usage guide shows how to run penur on calendar files, from a one-off rdate report check to a step in a CI job.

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
