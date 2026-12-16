import { NextResponse } from "next/server";
import { explainLegalDocument } from "@/lib/server/ai";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      fileName?: string;
      extractedText?: string;
      question?: string;
    };

    const text = (body.extractedText ?? "").trim();
    const fileName = body.fileName?.trim() || "Uploaded_Document";

    if (!text) {
      return NextResponse.json(
        { error: "No readable text found in document." },
        { status: 400 }
      );
    }

    const result = await explainLegalDocument({
      fileName,
      text,
      question: body.question?.trim() || undefined,
    });

    // Preserve backward-compatible fields (`datesExtracted`) alongside new rich fields
    return NextResponse.json({
      ...result,
      datesExtracted: result.importantDates.map((d) => ({
        value: d.value,
        status: `${
          d.certainty === "confirmed" ? "Confirmed in text" : "Unverified extraction"
        } · ${d.reference}${d.context ? ` — ${d.context}` : ""}`,
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to analyse document." },
      { status: 400 }
    );
  }
}
