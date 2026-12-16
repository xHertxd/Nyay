"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceIntakeResponse {
  detectedLanguage: string;
  classification: "civil" | "criminal" | "both";
  primarySpecialty: string;
  structuredIssue: {
    title: string;
    summary: string;
    keyFacts: string[];
    locationOrJurisdiction: string;
  };
  clarifyingQuestions: string[];
  simpleNextSteps: string[];
  documentsToKeepReady: string[];
  disclaimer: string;
  mode: "gemini_ai" | "rule_assisted";
}

const VOICE_LANGUAGES = [
  { code: "hi-IN", label: "हिन्दी (Hindi)" },
  { code: "en-IN", label: "English (India)" },
  { code: "mr-IN", label: "मराठी (Marathi)" },
  { code: "ta-IN", label: "தமிழ் (Tamil)" },
  { code: "te-IN", label: "తెలుగు (Telugu)" },
  { code: "bn-IN", label: "বাংলা (Bengali)" },
  { code: "gu-IN", label: "ગુજરાતી (Gujarati)" },
  { code: "kn-IN", label: "ಕನ್ನಡ (Kannada)" },
  { code: "ml-IN", label: "മലയാളം (Malayalam)" },
  { code: "pa-IN", label: "ਪੰਜਾਬੀ (Punjabi)" },
];

export function NyayaVoicePanel() {
  const [voiceLang, setVoiceLang] = useState("hi-IN");
  const [transcript, setTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => {
      const win = window as unknown as {
        SpeechRecognition?: unknown;
        webkitSpeechRecognition?: unknown;
      };
      return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
    },
    () => true
  );
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VoiceIntakeResponse | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [speaking, setSpeaking] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleRecording = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setSpeechNote(
        "Live browser microphone dictation is unavailable in this browser. Please type or use your keyboard microphone in any Indian language below."
      );
      return;
    }

    setSpeechNote(null);
    setError(null);
    const recognition = new Ctor();
    recognition.lang = voiceLang;
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let finals = "";
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0]?.transcript ?? "";
        if (event.results[i].isFinal) {
          finals += chunk + " ";
        } else {
          interim += chunk;
        }
      }
      if (finals.trim() || interim.trim()) {
        setTranscript((prev) => {
          const base = prev.replace(/\s*\[listening:[\s\S]*\]$/, "").trim();
          const joined = [base, finals.trim()].filter(Boolean).join(" ");
          return interim.trim()
            ? `${joined}${joined ? " " : ""}[listening: ${interim.trim()}]`
            : joined;
        });
      }
    };

    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === "not-allowed") {
        setSpeechNote(
          "Microphone permission was denied. Allow mic access in browser settings or type/dictate using your device keyboard."
        );
      } else {
        setSpeechNote(
          `Voice capture paused (${event.error}). You can edit the text below and continue.`
        );
      }
    };

    recognition.onend = () => {
      setListening(false);
      setTranscript((prev) =>
        prev.replace(/\s*\[listening:[\s\S]*\]$/, "").trim()
      );
    };

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const submitVoiceIntake = async (includeAnswers: boolean) => {
    const cleanText = transcript.replace(/\s*\[listening:[\s\S]*\]$/, "").trim();
    if (cleanText.length < 6) {
      setError("Please speak or type your issue first (at least a sentence).");
      return;
    }
    setLoading(true);
    setError(null);

    const followUpAnswers =
      includeAnswers && result
        ? result.clarifyingQuestions
            .map((q, idx) => ({
              question: q,
              answer: (answers[idx] ?? "").trim(),
            }))
            .filter((item) => item.answer.length > 0)
        : undefined;

    try {
      const res = await fetch("/api/ai/voice-intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: cleanText,
          language: voiceLang,
          followUpAnswers,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to process voice intake.");
        return;
      }
      setResult(data as VoiceIntakeResponse);
      if (!includeAnswers) {
        setAnswers({});
      }
    } catch {
      setError("Network error while reaching NYAYA Voice.");
    } finally {
      setLoading(false);
    }
  };

  const speakSummary = () => {
    if (!result || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    const spokenText = [
      result.structuredIssue.title,
      result.structuredIssue.summary,
      ...result.simpleNextSteps,
    ].join(". ");

    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = voiceLang;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="space-y-6">
      <div className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-5 nyaya-shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[12px] font-mono-meta text-[#7D5C1E] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
              NYAYA Voice · Speech-to-Issue Intake
            </div>
            <h2 className="font-editorial text-[22px] font-medium text-[#0F1E33]">
              Speak naturally in your preferred Indian language
            </h2>
          </div>

          <select
            aria-label="Spoken language"
            value={voiceLang}
            onChange={(e) => setVoiceLang(e.target.value)}
            className="h-9 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
          >
            {VOICE_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleRecording}
            className={`h-11 px-5 rounded-xl text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
              listening
                ? "bg-[#9E2A2B] text-white"
                : "bg-[#0F1E33] text-white hover:bg-[#1A2F4D]"
            }`}
          >
            {listening ? (
              <>
                <MicOff className="w-4 h-4" strokeWidth={1.5} />
                Stop microphone
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" strokeWidth={1.5} />
                {speechSupported ? "Start speaking" : "Use device mic / text"}
              </>
            )}
          </button>

          <span className="text-[12px] text-[#435166]">
            {listening
              ? "Listening… speak clearly about what happened, dates, and city."
              : "No legal jargon needed. Speak or type in Hindi, Hinglish, regional scripts, or English."}
          </span>
        </div>

        {speechNote && (
          <div className="rounded-lg bg-[#FBF2E4] border border-[#9A580A]/20 px-3.5 py-2.5 text-[12px] text-[#7D4707]">
            {speechNote}
          </div>
        )}

        <div className="space-y-2">
          <label className="text-[12px] font-medium text-[#435166]">
            Spoken transcript (editable before submitting)
          </label>
          <textarea
            rows={4}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder={
              voiceLang.startsWith("hi")
                ? "उदाहरण: मैंने दिल्ली में एक ऑनलाइन स्टोर से 45,000 रुपये का लैपटॉप खरीदा था, जो 10 दिन में खराब हो गया और दुकानदार पैसे वापस नहीं कर रहा है..."
                : "Speak or describe what happened, approximate dates, amounts, and city..."
            }
            className="w-full p-3.5 rounded-xl border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px] text-[#0F1E33]"
          />
        </div>

        {error && (
          <div className="text-[13px] text-[#9E2A2B] bg-[#FCEDEE] px-3 py-2 rounded-lg">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              setTranscript(
                "मैंने गुरुग्राम में किराए का मकान खाली किया था, मकान मालिक ने 1 महीने बाद भी 60,000 रुपये का सिक्योरिटी डिपॉजिट वापस नहीं किया और अब फोन भी नहीं उठा रहा है।"
              )
            }
            className="text-[12px] px-3 py-1.5 rounded-md bg-[#F3EFE6] text-[#435166] hover:text-[#0F1E33] cursor-pointer"
          >
            Try Hindi tenancy voice script
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => submitVoiceIntake(false)}
            className="h-10 px-5 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1A2F4D] disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" strokeWidth={1.5} />
            {loading ? "Structuring issue..." : "Convert to structured issue"}
          </button>
        </div>
      </div>

      {result && (
        <div className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-5 nyaya-shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#0F1E33]/8 pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-meta">
                <span className="px-2 py-0.5 rounded bg-[#0F1E33] text-white uppercase">
                  {result.classification} · {result.primarySpecialty}
                </span>
                <span className="text-[#7D5C1E]">
                  {result.detectedLanguage} ·{" "}
                  {result.mode === "gemini_ai" ? "Gemini AI" : "Rule-assisted"}
                </span>
              </div>
              <h3 className="font-editorial text-[22px] font-medium text-[#0F1E33]">
                {result.structuredIssue.title}
              </h3>
            </div>

            <button
              type="button"
              onClick={speakSummary}
              className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/12 bg-[#FAF8F4] text-[12px] font-medium text-[#0F1E33] inline-flex items-center gap-1.5 hover:bg-[#F3EFE6] cursor-pointer"
            >
              {speaking ? (
                <>
                  <VolumeX className="w-4 h-4 text-[#9E2A2B]" strokeWidth={1.5} />
                  Stop audio
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-[#7D5C1E]" strokeWidth={1.5} />
                  Read steps aloud
                </>
              )}
            </button>
          </div>

          <p className="text-[14px] text-[#0F1E33] leading-relaxed">
            {result.structuredIssue.summary}
          </p>

          {result.structuredIssue.keyFacts.length > 0 && (
            <div className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-4 space-y-2">
              <div className="text-[12px] font-medium text-[#0F1E33]">
                Extracted facts ({result.structuredIssue.locationOrJurisdiction})
              </div>
              <ul className="space-y-1 text-[13px] text-[#435166] list-disc pl-5">
                {result.structuredIssue.keyFacts.map((f, i) => (
                  <li key={`${f}-${i}`}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          {result.clarifyingQuestions.length > 0 && (
            <div className="rounded-xl bg-[#F5EEDC]/55 border border-[#9A742B]/25 p-4 space-y-3">
              <div className="text-[13px] font-medium text-[#0F1E33]">
                Clarifying questions to narrow your next steps
              </div>
              <div className="space-y-3">
                {result.clarifyingQuestions.map((q, idx) => (
                  <div key={`${q}-${idx}`} className="space-y-1">
                    <label className="block text-[12px] text-[#0F1E33]">
                      {idx + 1}. {q}
                    </label>
                    <input
                      value={answers[idx] ?? ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [idx]: e.target.value }))
                      }
                      placeholder="Optional reply in Hindi or English..."
                      className="w-full h-9 px-3 rounded-lg border border-[#0F1E33]/12 bg-white text-[13px] text-[#0F1E33]"
                    />
                  </div>
                ))}
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => submitVoiceIntake(true)}
                className="h-9 px-4 rounded-lg bg-[#0F1E33] text-white text-[12px] font-medium cursor-pointer"
              >
                {loading ? "Updating..." : "Refine steps with my answers"}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#0F1E33]/10 p-4 space-y-2">
              <div className="text-[13px] font-medium text-[#0F1E33]">
                Simple-language next steps
              </div>
              <ol className="space-y-1.5 text-[13px] text-[#435166] list-decimal pl-5">
                {result.simpleNextSteps.map((s, idx) => (
                  <li key={`${s}-${idx}`}>{s}</li>
                ))}
              </ol>
            </div>

            <div className="rounded-xl border border-[#0F1E33]/10 p-4 space-y-2">
              <div className="text-[13px] font-medium text-[#0F1E33]">
                Documents to keep ready
              </div>
              <ul className="space-y-1.5 text-[13px] text-[#435166] list-disc pl-5">
                {result.documentsToKeepReady.map((d, idx) => (
                  <li key={`${d}-${idx}`}>{d}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#0F1E33]/8">
            <div className="text-[12px] text-[#6F7B8C]">{result.disclaimer}</div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/legal-aid"
                className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/14 text-[12px] font-medium text-[#0F1E33] inline-flex items-center gap-1.5 hover:bg-[#F3EFE6]"
              >
                Check free legal aid
              </Link>
              <Link
                href={`/connect?type=${result.classification === "criminal" ? "criminal" : "civil"}&specialty=${encodeURIComponent(result.primarySpecialty)}&q=${encodeURIComponent(result.structuredIssue.summary)}`}
                className="h-9 px-4 rounded-lg bg-[#0F1E33] text-white text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1A2F4D]"
              >
                Find verified advocates
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
