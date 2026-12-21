import { addDays } from "@/lib/dates";
import type { EmailMessage } from "./google";
import type { NewEvent, NewTransaction } from "./types";

/**
 * MOCK sample data, so each integration's flow can be tried without credentials.
 * Always stored with is_mock = true, labelled "Sample" in the UI, and removable in one tap.
 * Never mixed into a live connection.
 */

export function mocksAllowed(mode: "local" | "supabase"): boolean {
  return mode === "local" || process.env.NICOLE_ENABLE_MOCKS === "1";
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const spoken = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

/** UTC instant for a wall-clock time in a timezone. */
export function zonedToUtc(date: string, time: string, tz: string): string {
  const guess = Date.parse(`${date}T${time}:00Z`);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date(guess));
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const shown = Date.parse(`${g("year")}-${g("month")}-${g("day")}T${g("hour") === "24" ? "00" : g("hour")}:${g("minute")}:00Z`);
  return new Date(guess - (shown - guess)).toISOString();
}

export function sampleEmails(today: string): EmailMessage[] {
  const at = (daysAgo: number, h: number) => new Date(Date.parse(`${addDays(today, -daysAgo)}T${String(h).padStart(2, "0")}:00:00Z`)).toISOString();
  return [
    {
      id: "mock-bill", from: "Electric Ireland <billing@example.com>", subject: "Your electricity bill is ready", date: at(0, 7),
      text: `Hello Nicole,\n\nYour latest bill is ready. Amount due: €84.20. Payment is due on ${spoken(addDays(today, 9))}.\n\nYou can view your bill online.`,
    },
    {
      id: "mock-appointment", from: "Costa Dental Clinic <reception@example.com>", subject: "Appointment confirmation", date: at(1, 10),
      text: `Dear Nicole,\n\nYour dental check-up is booked for ${spoken(addDays(today, 5))} at 10:30. Please reply to confirm you can attend.\n\nKind regards, Reception`,
    },
    {
      id: "mock-renewal", from: "Allianz <policies@example.com>", subject: "Your car insurance renews soon", date: at(2, 9),
      text: `Your car insurance policy renews on ${spoken(addDays(today, 24))}. Your renewal premium is €612.40. If you want to change anything, contact us before then.`,
    },
    {
      id: "mock-friend", from: "Ana Silva <ana@example.com>", subject: "Dinner on Saturday?", date: at(0, 12),
      text: "Hi! Could you let me know by Thursday if you can make dinner on Saturday? x",
    },
    {
      id: "mock-newsletter", from: "The Weekend Edit <news@example.com>", subject: "Our favourite reads this week", date: at(1, 6),
      text: "Ten long reads for a slow Sunday. Unsubscribe from this newsletter at any time.",
    },
    {
      id: "mock-shipped", from: "Shop <orders@example.com>", subject: "Your order has shipped", date: at(3, 15),
      text: "Good news — your order has shipped and is on its way.",
    },
    {
      id: "mock-security", from: "Google <no-reply@example.com>", subject: "Security alert: new sign-in", date: at(2, 21),
      text: "A new sign-in to your account was detected on a Mac. If this was you, you don't need to do anything.",
    },
  ];
}

export function sampleEvents(today: string, tz: string): NewEvent[] {
  const timed = (id: string, title: string, day: number, from: string, to: string, location: string | null = null): NewEvent => ({
    title, starts_at: zonedToUtc(addDays(today, day), from, tz), ends_at: zonedToUtc(addDays(today, day), to, tz),
    all_day: false, location, html_link: null, source_ref: `mock:${id}`, is_mock: true,
  });
  const allDay = (id: string, title: string, day: number, days = 1): NewEvent => ({
    title, starts_at: `${addDays(today, day)}T00:00:00.000Z`, ends_at: `${addDays(today, day + days)}T00:00:00.000Z`,
    all_day: true, location: null, html_link: null, source_ref: `mock:${id}`, is_mock: true,
  });
  return [
    timed("pilates", "Pilates", 0, "18:00", "19:00", "Studio Flow"),
    allDay("mum", "Mum's birthday", 1),
    timed("lunch", "Lunch with Sarah", 2, "13:00", "14:00", "Café Lume"),
    timed("dentist", "Dentist — check-up", 5, "10:30", "11:15", "Costa Dental Clinic"),
    allDay("trip", "Weekend in Porto", 11, 2),
  ];
}

export function sampleTransactions(today: string): NewTransaction[] {
  const tx: NewTransaction[] = [];
  const add = (id: string, daysAgo: number, amount: number, merchant: string, category: string) =>
    daysAgo >= 0 && tx.push({
      provider_ref: `mock:${id}`, account: "Current account (sample)", booked_on: addDays(today, -daysAgo),
      amount, currency: "EUR", merchant, category, is_mock: true,
    });
  for (let n = 0; n < 4; n++) {
    add(`netflix-${n}`, 4 + n * 30, -15.99, "NETFLIX.COM", "Entertainment");
    add(`spotify-${n}`, 11 + n * 30, -10.99, "Spotify P0F3A", "Entertainment");
    add(`gym-${n}`, 2 + n * 30, -40, "FLYEFIT DUBLIN", "Health");
    add(`salary-${n}`, 6 + n * 30, 2850, "ACME LTD SALARY", "Income");
  }
  add("phone-0", 18, -25, "THREE IRELAND DD", "Bills");
  add("phone-1", 48, -25, "THREE IRELAND DD", "Bills");
  add("rent-0", 20, -950, "J MURPHY RENT STO", "Housing");
  add("rent-1", 50, -950, "J MURPHY RENT STO", "Housing");
  [[1, -62.4], [5, -38.15], [9, -71.02], [16, -44.8], [23, -55.3]].forEach(([d, a], i) => add(`groceries-${i}`, d, a, "TESCO STORES", "Groceries"));
  add("coffee", 0, -3.8, "Café Lume", "Eating out");
  add("pharmacy", 3, -12.5, "Boots", "Health");
  return tx;
}
