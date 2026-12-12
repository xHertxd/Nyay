import { NextResponse } from "next/server";
import { getOtpProviderStatus } from "@/lib/server/otp";

export async function GET() {
  const status = getOtpProviderStatus();
  return NextResponse.json(status);
}
