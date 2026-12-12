import { NextResponse } from "next/server";
import { classifyLegalProblem } from "@/lib/server/ai";

export async function POST(request: Request) {
  let body: { description?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const description = (body.description ?? "").trim();
  if (description.length < 10) {
    return NextResponse.json(
      {
        ok: false,
        error: "Please describe your legal issue in at least 10 characters so AI can classify it.",
      },
      { status: 400 }
    );
  }

  const result = await classifyLegalProblem(description);
  return NextResponse.json({
    ok: true,
    ...result,
    disclaimer:
      "AI classification assists with category navigation and does not constitute formal legal advice.",
  });
}
