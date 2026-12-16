import { NextResponse } from "next/server";
import { explainLegalDocument } from "@/lib/server/ai";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      fileName?: string;
      extractedText?: string;
      question?: string;
      fileBase64?: string;
      mimeType?: string;
    };

    const text = (body.extractedText ?? "").trim();
    const fileBase64 = (body.fileBase64 ?? "").trim();
    const mimeType = (body.mimeType ?? "").trim();
    const fileName = body.fileName?.trim() || "Uploaded_Document";

    if (!text && !fileBase64) {
      return NextResponse.json(
        { error: "Upload a document/photo or paste text to explain." },
        { status: 400 }
      );
    }

    const result = await explainLegalDocument({
      fileName,
      text: text || `Uploaded file: ${fileName}`,
      question: body.question?.trim() || undefined,
      fileBase64: fileBase64 || undefined,
      mimeType: mimeType || undefined,
    });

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
