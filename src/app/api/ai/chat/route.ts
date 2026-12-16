import { NextResponse } from "next/server";
import { runNyayaChatbotTurn, type NyayaChatMessage } from "@/lib/server/ai";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      messages?: NyayaChatMessage[];
      language?: string;
      category?: string;
    };

    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const validMessages: NyayaChatMessage[] = rawMessages
      .filter(
        (m): m is NyayaChatMessage =>
          Boolean(m) &&
          (m.role === "user" || m.role === "assistant") &&
          typeof m.text === "string" &&
          m.text.trim().length > 0
      )
      .map((m) => ({
        role: m.role,
        text: m.text.trim(),
      }));

    if (validMessages.length === 0 || validMessages[validMessages.length - 1].role !== "user") {
      return NextResponse.json(
        { error: "Please enter or speak a message to continue the conversation." },
        { status: 400 }
      );
    }

    const result = await runNyayaChatbotTurn({
      messages: validMessages,
      language: (body.language ?? "en-IN").trim() || "en-IN",
      category: body.category?.trim() || undefined,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Unable to process chat turn." },
      { status: 400 }
    );
  }
}
