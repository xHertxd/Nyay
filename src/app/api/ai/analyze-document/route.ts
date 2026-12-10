import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      fileName?: string;
      extractedText?: string;
      question?: string;
    };

    const text = (body.extractedText ?? "").trim();
    const fileName = body.fileName || "Uploaded_Document";

    if (!text) {
      return NextResponse.json(
        { error: "No readable text found in document." },
        { status: 400 }
      );
    }

    // Grounded extraction from the supplied document text
    const dateMatches = Array.from(
      new Set(
        text.match(
          /\b(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})\b/gi
        ) ?? []
      )
    );

    const amountMatches = Array.from(
      new Set(
        text.match(/(?:INR|Rs\.?|₹)\s*[\d,]+(?:\.\d{1,2})?/gi) ?? []
      )
    );

    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const lower = text.toLowerCase();
    let classification = "General Legal / Correspondence Document";
    if (lower.includes("invoice") || lower.includes("gst")) {
      classification = "Tax Invoice / Commercial Billing Record";
    } else if (lower.includes("order") || lower.includes("commission") || lower.includes("court")) {
      classification = "Court / Tribunal Order or Notice";
    } else if (lower.includes("lease") || lower.includes("tenant") || lower.includes("landlord")) {
      classification = "Lease / Tenancy Agreement";
    } else if (lower.includes("notice")) {
      classification = "Legal Notice / Formal Demand";
    }

    const clauseKeywords = [
      "warranty",
      "notice",
      "returnable",
      "deposit",
      "termination",
      "interest",
      "arbitration",
      "jurisdiction",
      "refund",
      "days",
    ];
    const keyClauses = lines
      .filter((line) =>
        clauseKeywords.some((kw) => line.toLowerCase().includes(kw))
      )
      .slice(0, 5);

    // Grounded Q&A if a question was asked
    let qaAnswer: { answer: string; passages: string[] } | null = null;
    if (body.question && body.question.trim()) {
      const qWords = body.question
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 2);
      const matchingLines = lines
        .map((line, idx) => ({
          line,
          idx: idx + 1,
          hits: qWords.filter((w) => line.toLowerCase().includes(w)).length,
        }))
        .filter((m) => m.hits > 0)
        .sort((a, b) => b.hits - a.hits)
        .slice(0, 3);

      qaAnswer =
        matchingLines.length > 0
          ? {
              answer: `Based directly on ${fileName}, the matching passages indicate: ${matchingLines
                .map((m) => `"${m.line}"`)
                .join(" · ")}`,
              passages: matchingLines.map(
                (m) => `Line ${m.idx}: ${m.line}`
              ),
            }
          : {
              answer:
                "No direct passage in the extracted document text addresses that specific question. Verify the full original document or upload clearer pages.",
              passages: [],
            };
    }

    return NextResponse.json({
      fileName,
      classification,
      datesExtracted: dateMatches.map((d) => ({
        value: d,
        status: "Unverified extraction — confirm with counsel or original record",
      })),
      amountsExtracted: amountMatches,
      keyClauses,
      plainLanguageSummary:
        lines.slice(0, 3).join(" ") ||
        "Document text extracted successfully.",
      qaAnswer,
      disclaimer:
        "Automated extraction assists review only. Never treat extracted dates or clauses as legally authoritative without inspecting the original document.",
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to analyse document." },
      { status: 400 }
    );
  }
}
