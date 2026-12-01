// Date and number formats (REQ-031, BR-09): Africa/Cairo calendar day, DD/MM/YYYY, Western digits 0-9 in every locale.

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

// en-CA formats as YYYY-MM-DD with Latin digits.
const cairoDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Cairo as `YYYY-MM-DD`. `now` is injectable for tests. */
export function todayCairo(now: Date = new Date()): string {
  return cairoDay.format(now);
}

/** `YYYY-MM-DD` → `DD/MM/YYYY`. Throws on anything else so bad data is caught early. */
export function formatDate(isoDate: string): string {
  const match = ISO_DATE.exec(isoDate);
  if (!match) throw new RangeError(`Invalid date: ${isoDate}`);
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

const latinNumber = new Intl.NumberFormat("en", { useGrouping: false });

/** Integer/decimal with Western digits regardless of UI language. */
export function formatNumber(value: number): string {
  return latinNumber.format(value);
}
