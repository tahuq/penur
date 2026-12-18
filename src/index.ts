// penur: rdate report
import { readFileSync, writeFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const VERSION = "0.3.7";

export interface Finding { event: number; level: "OK" | "WARN" | "FIXABLE"; message: string }
interface Prop { name: string; params: string; value: string }

/** Unfold RFC 5545 content lines: a physical line starting with space or tab continues the previous one. */
export function unfold(text: string): string[] {
  const out: string[] = [];
  for (const l of text.split(/\r?\n/)) {
    if (/^[ \t]/.test(l) && out.length) out[out.length - 1] += l.slice(1);
    else if (l) out.push(l);
  }
  return out;
}

export function fold(line: string): string {
  const parts: string[] = [];
  let cur = "", bytes = 0, limit = 75;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    if (bytes + b > limit) { parts.push(cur); cur = ""; bytes = 0; limit = 74; }
    cur += ch; bytes += b;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

const parse = (l: string): Prop => {
  const m = /^([A-Za-z0-9-]+)((?:;[^:]*)?):(.*)$/.exec(l);
  return m ? { name: m[1].toUpperCase(), params: m[2], value: m[3] } : { name: "", params: "", value: l };
};

export function inspect(text: string): { findings: Finding[]; fixed: string } {
  const findings: Finding[] = [];
  const raw = unfold(text);
  const tzids = new Set(raw.filter((l) => /^TZID:/i.test(l)).map((l) => l.slice(5)));
  const events: Prop[][] = [];
  let cur: Prop[] | null = null;
  for (const l of raw) {
    if (/^BEGIN:VEVENT/i.test(l)) cur = [];
    else if (/^END:VEVENT/i.test(l) && cur) { events.push(cur); cur = null; }
    else if (cur) cur.push(parse(l));
  }
  const uids = new Map<string, number>();
  const masters = new Set(events.filter((e) => !e.some((p) => p.name === "RECURRENCE-ID")).map((e) => e.find((p) => p.name === "UID")?.value));
  let fixed = text.replace(/\r?\n/g, "\r\n");
  events.forEach((e, i) => {
    const n = i + 1;
    const add = (level: Finding["level"], message: string) => findings.push({ event: n, level, message });
    const get = (k: string) => e.filter((p) => p.name === k);
    const uid = get("UID")[0]?.value;
    const start = get("DTSTART")[0], end = get("DTEND")[0];
    let any = false;
    if (!uid) { add("WARN", "event has no UID"); any = true; }
    else if (uids.has(uid)) { add("WARN", `UID collisions make clients merge unrelated events: ${uid} also used by event ${uids.get(uid)}`); any = true; }
    else uids.set(uid, n);
    const rr = get("RRULE")[0], rd = get("RDATE"), ex = get("EXDATE");
    if (rr || rd.length || ex.length) {
      add("OK", `recurrence: ${rr ? "RRULE " + rr.value : "no RRULE"}, ${rd.reduce((a, p) => a + p.value.split(",").length, 0)} RDATE, ${ex.reduce((a, p) => a + p.value.split(",").length, 0)} EXDATE`);
      any = true;
    }
    if (rr && start && /TZID=/i.test(start.params)) { add("WARN", `recurrence rules with time zones expand differently across DST changes: ${start.params.slice(1)}`); any = true; }
    const dateOnly = (v: string) => /^\d{8}$/.test(v);
    for (const p of [...rd, ...ex]) {
      if (start && p.value.split(",").some((v) => dateOnly(v) !== dateOnly(start.value))) { add("WARN", `${p.name} uses ${dateOnly(p.value.split(",")[0]) ? "DATE" : "DATE-TIME"} values but DTSTART does not`); any = true; }
    }
    const tz = /TZID=([^;:]+)/i.exec(start?.params ?? "")?.[1];
    if (tz && !tzids.has(tz)) { add("WARN", `VTIMEZONE blocks can disagree with the current IANA rules; ${tz} has no VTIMEZONE in this file`); any = true; }
    if (start && end && /^\d{8}T000000$/.test(start.value) && /^\d{8}T000000$/.test(end.value) && !start.params) {
      add("FIXABLE", "all-day events use DATE values, not midnight date-times"); any = true;
      fixed = fixed.replace(`DTSTART:${start.value}`, `DTSTART;VALUE=DATE:${start.value.slice(0, 8)}`).replace(`DTEND:${end.value}`, `DTEND;VALUE=DATE:${end.value.slice(0, 8)}`);
    }
    if (get("RECURRENCE-ID").length && !masters.has(uid)) { add("WARN", "exceptions to a recurrence are stored as separate RECURRENCE-ID events, and this one has no master event"); any = true; }
    if (!any) add("OK", `event ${uid} has no recurrence or UID problems`);
  });
  const longLines = text.split(/\r?\n/).filter((l) => Buffer.byteLength(l) > 75).length;
  if (longLines) {
    findings.push({ event: 0, level: "FIXABLE", message: `lines longer than 75 octets must be folded: ${longLines} found` });
    fixed = fixed.split("\r\n").map((l) => (Buffer.byteLength(l) > 75 ? fold(l) : l)).join("\r\n");
  }
  return { findings, fixed };
}

export function run(argv: string[]): number {
  let json = false, stdin = false, stop = false, apply = false, first = Infinity, file = "";
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") json = true;
    else if (a === "--stop") stop = true;
    else if (a === "--apply") apply = true;
    else if (a === "-") stdin = true;
    else if (a === "--first") {
      first = Number(argv[++i]);
      if (!Number.isInteger(first) || first < 1) { console.error("penur: --first needs a positive integer"); return 2; }
    } else if (a.startsWith("--")) { console.error(`penur: unknown option ${a}`); return 2; }
    else file = a;
  }
  if (!stdin && !file) { console.error("usage: penur FILE"); return 2; }
  let text: string;
  try { text = readFileSync(stdin ? 0 : file, "utf8"); }
  catch { console.error(`penur: cannot read ${stdin ? "stdin" : file}`); return 2; }
  const r = inspect(text);
  let found = r.findings.filter((f) => f.event <= first);
  if (stop) { const k = found.findIndex((f) => f.level !== "OK"); if (k >= 0) found = found.slice(0, k + 1); }
  if (json) console.log(JSON.stringify(found, null, 2));
  else for (const f of found) console.log(`[${f.level}] penur event=${f.event || "all"} ${f.message}`);
  if (apply) {
    if (stdin) process.stdout.write(r.fixed);
    else writeFileSync(`${file}.fixed`, r.fixed);
  }
  return found.some((f) => f.level !== "OK") ? 1 : 0;
}

export function selfTest(): void {
  const eq = (a: unknown, b: unknown) => { if (a !== b) throw new Error(`${a} !== ${b}`); };
  eq(unfold("A:1\r\n 2\r\nB:3").join("|"), "A:12|B:3");
  eq(fold("X:" + "a".repeat(100)).split("\r\n").every((l) => Buffer.byteLength(l) <= 75), true);
  const ics = (body: string) => `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\n${body}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
  eq(inspect(ics("UID:a\r\nDTSTART:20240501T100000Z")).findings[0].level, "OK");
  const dup = inspect(ics("UID:a") + ics("UID:a"));
  eq(dup.findings.some((f) => f.message.includes("collisions")), true);
  eq(inspect(ics("UID:a\r\nDTSTART:20240501T000000\r\nDTEND:20240502T000000")).fixed.includes("DTSTART;VALUE=DATE:20240501"), true);
  eq(inspect(ics("UID:a\r\nDTSTART;TZID=Europe/Berlin:20240501T100000\r\nRRULE:FREQ=WEEKLY")).findings.some((f) => f.level === "WARN"), true);
  eq(inspect(ics("UID:b\r\nRECURRENCE-ID:20240501T100000Z")).findings[0].level, "WARN");
  eq(run([]), 2);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { selfTest(); console.log("self-test ok"); process.exit(0); }
  process.exitCode = run(args);
}
