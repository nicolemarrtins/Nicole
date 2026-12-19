import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthRequiredError, NotFoundError } from "@/lib/store";

/** Wrap a route handler: consistent JSON errors, never a silent failure. */
export function route<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof AuthRequiredError) return NextResponse.json({ error: e.message }, { status: 401 });
      if (e instanceof NotFoundError) return NextResponse.json({ error: e.message }, { status: 404 });
      if (e instanceof ZodError)
        return NextResponse.json({ error: "Invalid input", issues: e.issues.slice(0, 5) }, { status: 400 });
      if (e instanceof BadRequest) return NextResponse.json({ error: e.message }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: "Something went wrong. Nothing was lost — please try again." }, { status: 500 });
    }
  };
}

export class BadRequest extends Error {}

export async function jsonBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new BadRequest("Expected a JSON body");
  }
}
