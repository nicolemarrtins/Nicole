import "server-only";
import { truelayer } from "./truelayer";
import type { BankProvider } from "./types";

/** The configured Open Banking provider. Swap here to use another regulated AIS provider. */
export function bankProvider(): BankProvider {
  return truelayer;
}
