import { NextResponse } from "next/server";
import { processVoiceLegalIntake } from "@/lib/server/ai";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      transcript?: string;
      language?: string;
      followUpAnswers?: { question: string; answer: string }[];
    };

    const transcript = (body.transcript ?? "").trim();
    const language = (body.language ?? "hi-IN").trim() || "hi-IN";

    if (transcript.length < 6) {
      return NextResponse.json(
        { error: "Please speak or enter at least a short description of your issue." },
        { status: 400 }
      );
    }

    const result = await processVoiceLegalIntake({
      transcript,
      language,
      followUpAnswers: Array.isArray(body.followUpAnswers)
        ? body.followUpAnswers.filter((x) => x && x.question && x.answer)
        : undefined,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Failed to process voice intake." },
      { status: 400 }
    );
  }
}
