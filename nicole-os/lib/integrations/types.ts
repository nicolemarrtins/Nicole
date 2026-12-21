/** Phase 3 domain types: connections, calendar events, emails looked at, bank transactions, push. */

export const PROVIDERS = ["gmail", "google_calendar", "open_banking"] as const;
export type Provider = (typeof PROVIDERS)[number];

export const PROVIDER_LABEL: Record<Provider, string> = {
  gmail: "Gmail",
  google_calendar: "Google Calendar",
  open_banking: "Bank (Open Banking)",
};

export interface Integration {
  provider: Provider;
  status: "connected" | "needs_attention" | "not_connected";
  /** "mock" = sample data loaded for trying the feature out. Never shown as live. */
  mode: "live" | "mock";
  account_label: string | null;
  scopes: string[] | null;
  last_synced_at: string | null;
  last_error: string | null;
  created_at: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  starts_at: string;   // ISO timestamp; for all-day events, midnight UTC of the date
  ends_at: string | null;
  all_day: boolean;
  location: string | null;
  html_link: string | null;
  source_ref: string;  // provider event id
  is_mock: boolean;
  created_at: string;
}
export type NewEvent = Omit<CalendarEvent, "id" | "created_at">;

export interface EmailRecord {
  id: string;
  gmail_id: string;
  subject: string | null;
  sender: string | null;
  received_at: string | null;
  /** pending = proposal waiting in the inbox; skipped = read, nothing actionable (body not kept). */
  decision: "pending" | "accepted" | "ignored" | "skipped";
  capture_id: string | null;
  item_id: string | null;
  is_mock: boolean;
  created_at: string;
}
export type NewEmail = Omit<EmailRecord, "id" | "created_at">;

export interface Transaction {
  id: string;
  provider_ref: string;
  account: string | null;
  booked_on: string;   // YYYY-MM-DD
  amount: number;      // negative = money out
  currency: string;
  merchant: string | null;
  category: string | null;
  is_mock: boolean;
  matched_item_id: string | null;
  match_state: "suggested" | "confirmed" | "dismissed" | null;
  recurring_dismissed: boolean;
  created_at: string;
}
export type NewTransaction = Pick<Transaction, "provider_ref" | "account" | "booked_on" | "amount" | "currency" | "merchant" | "category" | "is_mock">;
export type TransactionPatch = Partial<Pick<Transaction, "matched_item_id" | "match_state" | "recurring_dismissed">>;

export interface PushSubscriptionRecord {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  timezone: string | null;
  created_at: string;
}

export interface NotificationRecord {
  dedupe_key: string;
  title: string;
  body: string;
  item_id: string | null;
  importance: number;
}

/** Storage for Phase 3 data. Implemented by both stores, always scoped to one user. */
export interface IntegrationData {
  listIntegrations(): Promise<Integration[]>;
  saveIntegration(provider: Provider, patch: Partial<Omit<Integration, "provider" | "created_at">>): Promise<Integration>;
  /** Encrypted token blob. Server-only; never sent to the browser. */
  getSecret(provider: Provider): Promise<string | null>;
  setSecret(provider: Provider, encrypted: string | null): Promise<void>;

  listEvents(f: { from: string; to: string }): Promise<CalendarEvent[]>;
  /** Make the stored live (or sample, if mock) events starting in [from, to) exactly `events`, matched by source_ref. */
  replaceEvents(window: { from: string; to: string }, events: NewEvent[], mock: boolean): Promise<{ added: number; updated: number; removed: number }>;

  listEmails(f?: { decision?: EmailRecord["decision"][]; limit?: number }): Promise<EmailRecord[]>;
  knownEmailIds(gmailIds: string[]): Promise<Set<string>>;
  createEmail(e: NewEmail): Promise<EmailRecord>;
  updateEmailByCapture(captureId: string, patch: Partial<Pick<EmailRecord, "decision" | "item_id">>): Promise<void>;

  listTransactions(f?: { since?: string; limit?: number }): Promise<Transaction[]>;
  upsertTransactions(tx: NewTransaction[]): Promise<number>;
  updateTransaction(id: string, patch: TransactionPatch): Promise<Transaction>;

  /**
   * Remove what a provider brought in: events, transactions, email records and their
   * still-pending suggestions. Items Nicole already accepted are hers and stay.
   * onlyMock: remove just the sample data.
   */
  deleteSyncedData(provider: Provider, onlyMock: boolean): Promise<void>;

  listPushSubscriptions(): Promise<PushSubscriptionRecord[]>;
  savePushSubscription(s: Omit<PushSubscriptionRecord, "id" | "created_at">): Promise<void>;
  deletePushSubscription(endpoint: string): Promise<void>;
  /** Record a reminder before sending it. Returns false if this key was already sent. */
  claimNotification(n: NotificationRecord): Promise<boolean>;
}
