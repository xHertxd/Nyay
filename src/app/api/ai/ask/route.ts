import { NextResponse } from "next/server";
import { VERIFIED_LEGAL_CORPUS } from "@/lib/legal-corpus";
import { classifyLegalProblem } from "@/lib/server/ai";
import { getRuntimeEnv } from "@/lib/server/env";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      question?: string;
      category?: string;
      language?: "en" | "hi";
    };

    const question = (body.question ?? "").trim();
    const language = body.language === "hi" ? "hi" : "en";

    if (!question || question.length < 5) {
      return NextResponse.json(
        { error: "Please enter a clear legal question (at least 5 characters)." },
        { status: 400 }
      );
    }

    const lower = question.toLowerCase();
    const ranked = VERIFIED_LEGAL_CORPUS.map((src) => {
      let score = 0;
      if (body.category && src.category.toLowerCase() === body.category.toLowerCase()) {
        score += 3;
      }
      for (const kw of src.keywords) {
        if (lower.includes(kw.toLowerCase())) score += 2;
      }
      return { src, score };
    }).sort((a, b) => b.score - a.score);

    const best = ranked[0];
    const hasGroundedMatch = best && best.score > 0;
    const matchedSources = hasGroundedMatch
      ? ranked.filter((r) => r.score > 0).slice(0, 2).map((r) => r.src)
      : [];
    const classificationInfo = await classifyLegalProblem(question);

    const apiKey = await getRuntimeEnv("GEMINI_API_KEY");
    let sourceMode: "gemini_rag" | "verified_corpus" = "verified_corpus";
    let aiExplanation: string | null = null;

    if (apiKey && hasGroundedMatch) {
      try {
        const contextText = matchedSources
          .map((s) => `${s.title} (${s.citation}) [${s.url}]: ${s.excerpt}`)
          .join("\n\n");
        const prompt = `You are NYAI, an Indian legal information assistant. Language: ${
          language === "hi" ? "Hindi" : "English"
        }. Provide plain-language general legal information ONLY from the verified excerpts below. Do not invent sections, URLs, or predict case outcomes. Question: ${question}\n\nVerified Sources:\n${contextText}`;

        const model = (await getRuntimeEnv("GEMINI_MODEL")) || "gemini-3.8-flash";
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
            }),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            aiExplanation = text;
            sourceMode = "gemini_rag";
          }
        }
      } catch {
        // Fall back safely to verified corpus structured output
      }
    }

    if (!hasGroundedMatch) {
      return NextResponse.json({
        sourceMode: "verified_corpus",
        detectedCategory: body.category || "General Legal Query",
        insufficientEvidence: true,
        classification: classificationInfo,
        structured: {
          understanding:
            language === "hi"
              ? "आपका प्रश्न दर्ज कर लिया गया है, परंतु वर्तमान सत्यापित कानूनी डेटाबेस में इस विशिष्ट विषय के लिए पर्याप्त प्रमाणित धारा उपलब्ध नहीं है।"
              : "We received your query, but our current verified statutory index does not hold sufficient domain-specific passages to cite exact sections responsibly without risking inaccuracy.",
          relevantLaws: [],
          options: [
            "Consult NALSA Helpline 15100 or Tele-Law for free or subsidised preliminary legal guidance.",
            "Submit an anonymised legal assistance request via NYAYA Connect so an advocate in the relevant jurisdiction can review.",
          ],
          nextSteps: [
            "Gather all written agreements, notices, receipts, and government reference numbers.",
            "Seek formal advice from an advocate enrolled with a State Bar Council.",
          ],
          documentsNeeded: [
            "Identity proof and chronological summary of dates",
            "Copies of any notices, contracts, or official correspondence",
          ],
          officialResources: [
            {
              name: "India Code (Central & State Acts)",
              url: "https://www.indiacode.nic.in/",
            },
            {
              name: "National Legal Services Authority (NALSA)",
              url: "https://nalsa.gov.in/",
            },
          ],
          limitations:
            "NYAI provides general legal information grounded only in verified public sources. It does not provide legal advice, diagnose outcomes, or fabricate statutory citations.",
        },
      });
    }

    const primary = matchedSources[0];

    return NextResponse.json({
      sourceMode,
      detectedCategory: primary.category,
      insufficientEvidence: false,
      classification: classificationInfo,
      structured: {
        understanding:
          aiExplanation ||
          (language === "hi"
            ? `आपके विवरण के अनुसार यह विषय मुख्यतः "${primary.category}" से संबंधित प्रतीत होता है। नीचे सत्यापित भारतीय कानूनों के आधार पर सामान्य कानूनी जानकारी दी गई है।`
            : `Based on your description, this matter relates to ${primary.category}. Below is plain-language legal information grounded in verified Indian statutory sources.`),
        relevantLaws: matchedSources.map((s) => ({
          title: s.title,
          citation: s.citation,
          portalName: s.portalName,
          url: s.url,
          excerpt: s.excerpt,
        })),
        options: primary.options,
        nextSteps: primary.nextSteps,
        documentsNeeded: primary.documentsNeeded,
        officialResources: matchedSources.map((s) => ({
          name: `${s.portalName} — ${s.title}`,
          url: s.url,
        })),
        limitations:
          "This summary is general legal information for educational clarity, not formal legal advice or a prediction of court outcomes. Consult a qualified advocate for case-specific representation.",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process legal query." },
      { status: 400 }
    );
  }
}
