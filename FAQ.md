# penur FAQ

Frequently asked questions about penur, the TypeScript helper for rdate report on calendar files, with short direct answers.

**Does penur modify my files?**

No. It reads input and prints a report; with a fix flag it writes a new file next to the input.

**Is the output stable between runs?**

Yes. Findings are sorted, so identical input gives identical output, which keeps CI diffs clean.

**Which TypeScript versions are supported?**

Current releases are tested on the versions listed in the usage guide.

**How large can the input be?**

It processes one event at a time where the format allows, so memory stays roughly flat.

**Why only rdate report?**

Doing one job keeps the code small enough to read in one sitting and easy to audit.

