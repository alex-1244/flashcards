export interface ReportPeriod {
  from: string;
  to: string;
}

// Use the same business timezone as KeyCRM analytics, including near midnight.
export function getReportPeriods(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find(value => value.type === type)!.value);
  const year = part("year");
  const month = part("month");
  const day = part("day");
  const date = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
  const current: ReportPeriod = { from: date(year, month, 1), to: date(year, month, day) };
  const previous: ReportPeriod = { from: date(year, month - 1, 1), to: date(year, month, 0) };
  return { current, previous, default: day <= 5 ? previous : current };
}
