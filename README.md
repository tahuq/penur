# penur

Lint-style date offset checks for image metadata, implemented in Python with zero dependencies.

Date offset checks for image metadata (python, single file, no dependencies)

## Documentation

- [Usage](./USAGE.md)
- [Design](./DESIGN.md)

## The problem

Resizing tools often drop metadata silently. That alone justifies a check. Add the fact that GPS coordinates in EXIF are rationals in degrees, minutes and seconds.

## Setup

```sh
pip install git+https://github.com/tahuq/penur
```

Zero dependencies; requires Python 3.10 or newer.

## Quick start

```sh
python -m penur sample.exif
```

From code:

```python
from main import run

code = run(["--json", "sample.exif"])
raise SystemExit(code)
```

Returns 0 if nothing was found, 1 if any check failed, 2 if the input could not be read.

## Command-line options

| Option | Effect |
|---|---|
| `--stop` | halt after the first failing check |
| `--no-output` | only the exit status matters |
| `--apply` | write fixes to a new file |
| `--json` | emit a JSON array of findings |

## Checks

- EXIF date-times have no time zone unless the offset tags are present.
- XMP and IPTC can hold conflicting values for the same field.
- EXIF orientation means stored pixels may be rotated relative to display.
- Metadata can leak location and device details when images are shared.

## Common questions

**Does it touch the original image metadata?**
Never. Fixes, if requested, go to a new file.

**CI friendly?**
Yes; exit status plus optional JSON.

**Large inputs?**
It reads tags incrementally, so memory use stays low.


## Not supported

Pathological inputs may be slow; correctness wins.

## Reporting issues

Please paste the exact input; most bugs are edge cases.

## Reference

Resizing tools often drop metadata silently. GPS coordinates in EXIF are rationals in degrees, minutes and seconds. EXIF date-times have no time zone unless the offset tags are present. XMP and IPTC can hold conflicting values for the same field. EXIF orientation means stored pixels may be rotated relative to display. Metadata can leak location and device details when images are shared.

## Example run

```
[WARN] penur tag=1 resizing tools often drop metadata silently
[FIXABLE] penur tag=2 GPS coordinates in EXIF are rationals in degrees, minutes an
[OK] penur tag=3 EXIF date-times have no time zone unless the offset tags are
[FIXABLE] penur tag=4 XMP and IPTC can hold conflicting values for the same field
[WARN] penur tag=5 EXIF orientation means stored pixels may be rotated relative
[FIXABLE] penur tag=6 metadata can leak location and device details when images ar
[OK] penur tag=7 resizing tools often drop metadata silently
[OK] penur tag=8 GPS coordinates in EXIF are rationals in degrees, minutes an
[FIXABLE] penur tag=9 EXIF date-times have no time zone unless the offset tags are
```

## How it is tested

Tests run every check against small inputs and compare the result with a golden file. Regressions get a new golden file.

## Principles

Results on stdout, errors on stderr. Everything is a command-line option. Unclear input is flagged rather than interpreted.

## Releases

- No release yet.
