import { createHash } from "node:crypto";

const stamp = (instant: Date) =>
  instant.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

// A private, static calendar entry. No names, meeting credentials, attendees or external delivery.
export function interviewReminder(id: string, startsAt: string) {
  const start = new Date(startsAt);
  const uid = createHash("sha256").update(id).digest("hex").slice(0, 32);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Linkus//Interview//EN",
    "BEGIN:VEVENT",
    "UID:" + uid + "@linkus.local",
    "DTSTAMP:" + stamp(new Date()),
    "DTSTART:" + stamp(start),
    "DURATION:PT1H",
    "SUMMARY:Linkus interview",
    "CLASS:PRIVATE",
    "DESCRIPTION:Check your Linkus workspace for the current details.",
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Linkus interview in 15 minutes",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  return (
    "data:text/calendar;charset=utf-8," + encodeURIComponent(lines.join("\r\n"))
  );
}
