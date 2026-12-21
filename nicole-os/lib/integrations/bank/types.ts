import type { NewTransaction } from "../types";

/**
 * A regulated Open Banking (PSD2 AIS) provider. Nicole signs in on her bank's own pages;
 * Nicole OS receives only a consent token, never credentials.
 */
export interface BankProvider {
  readonly id: string;
  readonly name: string;
  configured(): boolean;
  authUrl(redirectUri: string, state: string): string;
  exchangeCode(code: string, redirectUri: string): Promise<BankToken>;
  refresh(token: BankToken): Promise<BankToken>;
  transactions(accessToken: string, from: string, to: string): Promise<NewTransaction[]>;
}

export interface BankToken {
  access_token: string;
  refresh_token: string | null;
  expires_at: number; // epoch ms
}
