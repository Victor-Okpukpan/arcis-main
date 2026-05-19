import { NextResponse } from "next/server";

// force-dynamic: runs per-request so the catch block actually handles network errors
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const res = await fetch("https://api.frankfurter.app/latest?from=USD&to=EUR", {
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { rates } = (await res.json()) as { rates: { EUR: number } };
    return NextResponse.json({ usdToEur: rates.EUR });
  } catch {
    return NextResponse.json({ usdToEur: 0.9174, fallback: true });
  }
}
