export class LocalTimeError extends Error {}

const localDateTimePattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function utcEpochFromParts(parts: Intl.DateTimeFormatPart[]) {
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  );
}

function wallClockEpoch(formatter: Intl.DateTimeFormat, instant: number) {
  return utcEpochFromParts(formatter.formatToParts(new Date(instant)));
}

export function localDateTimeToInstant(localDateTime: string, timeZone: string) {
  const match = localDateTimePattern.exec(localDateTime);
  if (!match) {
    throw new LocalTimeError("Enter a local date and time.");
  }

  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const [year, month, day, hour, minute] = [
    yearText,
    monthText,
    dayText,
    hourText,
    minuteText,
  ].map(Number);
  const localEpoch = Date.UTC(year, month - 1, day, hour, minute);
  const expected = new Date(localEpoch);
  if (
    expected.getUTCFullYear() !== year ||
    expected.getUTCMonth() + 1 !== month ||
    expected.getUTCDate() !== day ||
    expected.getUTCHours() !== hour ||
    expected.getUTCMinutes() !== minute
  ) {
    throw new LocalTimeError("Enter a valid calendar date and time.");
  }

  let formatter: Intl.DateTimeFormat;
  let canonicalTimeZone: string;
  try {
    formatter = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    canonicalTimeZone = formatter.resolvedOptions().timeZone;
  } catch {
    throw new LocalTimeError("Choose a valid IANA time zone.");
  }

  // A local wall time can map to zero instants during a DST gap, or two
  // instants during a DST fold. Sample offsets on both sides of the target,
  // then verify each candidate by formatting it back into the requested zone.
  const offsets = new Set<number>();
  for (const hours of [-36, -24, -12, 0, 12, 24, 36]) {
    const sample = localEpoch + hours * 60 * 60 * 1000;
    offsets.add(wallClockEpoch(formatter, sample) - sample);
  }

  const instants = new Set<number>();
  for (const offset of offsets) {
    const candidate = localEpoch - offset;
    if (wallClockEpoch(formatter, candidate) === localEpoch) {
      instants.add(candidate);
    }
  }

  if (instants.size === 0) {
    throw new LocalTimeError(
      "That local time does not exist because clocks change in this time zone.",
    );
  }
  if (instants.size > 1) {
    throw new LocalTimeError(
      "That local time occurs twice because clocks change; choose another time.",
    );
  }

  return {
    instant: new Date(instants.values().next().value!),
    timeZone: canonicalTimeZone,
  };
}
