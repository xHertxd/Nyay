"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Languages,
  Mic,
  MicOff,
  RotateCcw,
  Scale,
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

interface CitedLaw {
  title: string;
  citation: string;
  portalName: string;
  url: string;
  excerpt: string;
}

interface ChatTurnMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  inputMethod?: "text" | "voice";
  mode?: "gemini_chat" | "grounded_fallback";
  classification?: {
    classification: "civil" | "criminal" | "both";
    primarySpecialty: string;
  };
  citedLaws?: CitedLaw[];
  quickFollowUps?: string[];
  documentsNeeded?: string[];
  disclaimer?: string;
  createdAt: string;
}

const LANGUAGES = [
  { code: "en-IN", label: "English (India)" },
  { code: "hi-IN", label: "हिन्दी (Hindi)" },
  { code: "mr-IN", label: "मराठी (Marathi)" },
  { code: "ta-IN", label: "தமிழ் (Tamil)" },
  { code: "te-IN", label: "తెలుగు (Telugu)" },
  { code: "bn-IN", label: "বাংলা (Bengali)" },
  { code: "gu-IN", label: "ગુજરાતી (Gujarati)" },
  { code: "kn-IN", label: "ಕನ್ನಡ (Kannada)" },
  { code: "ml-IN", label: "മലയാളം (Malayalam)" },
  { code: "pa-IN", label: "ਪੰਜਾਬੀ (Punjabi)" },
];

const CATEGORIES = [
  "Auto-detect",
  "Consumer law",
  "Property law",
  "Employment law",
  "Civil law",
  "Family law",
  "Criminal law",
  "Cyber law",
  "Tax law",
  "Constitutional law",
  "Corporate law",
];

const STARTER_PROMPTS = [
  "Builder delayed flat possession by 24 months after full payment. What are my options?",
  "मैंने ऑनलाइन खराब उत्पाद खरीदा और विक्रेता पैसे वापस नहीं कर रहा है, आगे क्या करूं?",
  "My employer withheld my final salary and gratuity after I resigned.",
];

function AssistantChatbotInner() {
  const searchParams = useSearchParams();
  const [messages, setMessages] = useState<ChatTurnMessage[]>([]);
  const [draft, setDraft] = useState(() => searchParams.get("q") ?? "");
  const [language, setLanguage] = useState(() =>
    searchParams.get("mode") === "voice" ? "hi-IN" : "en-IN"
  );
  const [category, setCategory] = useState("Auto-detect");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Voice capture & playback state
  const [listening, setListening] = useState(false);
  const [usedVoiceInDraft, setUsedVoiceInDraft] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedRefsId, setExpandedRefsId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading]);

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

  const speakText = useCallback(
    (msgId: string, text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      if (speakingId === msgId) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
        return;
      }
      const clean = text.replace(/\*\*/g, "");
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = language;
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      setSpeakingId(msgId);
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    },
    [language, speakingId]
  );

  const toggleMic = () => {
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
      setVoiceNote(
        "Live browser microphone dictation is unavailable in this browser. Type below or use your device keyboard mic."
      );
      return;
    }

    setVoiceNote(null);
    setError(null);
    const recognition = new Ctor();
    recognition.lang = language;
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
        setUsedVoiceInDraft(true);
        setDraft((prev) => {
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
      setVoiceNote(
        event.error === "not-allowed"
          ? "Microphone permission was denied. Allow mic access or type your message below."
          : `Voice capture paused (${event.error}). Edit your message or tap the mic again.`
      );
    };

    recognition.onend = () => {
      setListening(false);
      setDraft((prev) =>
        prev.replace(/\s*\[listening:[\s\S]*\]$/, "").trim()
      );
    };

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const sendMessage = async (textOverride?: string) => {
    const raw = (textOverride ?? draft)
      .replace(/\s*\[listening:[\s\S]*\]$/, "")
      .trim();
    if (!raw || loading) return;

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }

    const userMsg: ChatTurnMessage = {
      id: `usr-${crypto.randomUUID()}`,
      role: "user",
      text: raw,
      inputMethod: textOverride ? "text" : usedVoiceInDraft ? "voice" : "text",
      createdAt: new Date().toISOString(),
    };

    const nextThread = [...messages, userMsg];
    setMessages(nextThread);
    if (!textOverride) {
      setDraft("");
      setUsedVoiceInDraft(false);
    }
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextThread.map((m) => ({ role: m.role, text: m.text })),
          language,
          category: category === "Auto-detect" ? undefined : category,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to reach NYAI.");
        return;
      }

      const botId = `bot-${crypto.randomUUID()}`;
      const botMsg: ChatTurnMessage = {
        id: botId,
        role: "assistant",
        text: data.reply,
        mode: data.mode,
        classification: data.classification,
        citedLaws: data.citedLaws ?? [],
        quickFollowUps: data.quickFollowUps ?? [],
        documentsNeeded: data.documentsNeeded ?? [],
        disclaimer: data.disclaimer,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, botMsg]);

      if (autoSpeak) {
        speakText(botId, botMsg.text);
      }
    } catch {
      setError("Network error while reaching NYAI.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setMessages([]);
    setDraft("");
    setError(null);
    setVoiceNote(null);
    setSpeakingId(null);
  };

  const handleCopy = (msg: ChatTurnMessage) => {
    navigator.clipboard.writeText(msg.text);
    setCopiedId(msg.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const lastAssistant = [...messages]
    .reverse()
    .find((m) => m.role === "assistant");

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-5 nyaya-enter">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0F1E33]/10 pb-5">
        <div className="space-y-1">
          <div className="text-[12px] font-mono-meta text-[#7D5C1E] flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5" strokeWidth={1.5} />
            NYAI · Voice &amp; Text Legal Chatbot
          </div>
          <h1 className="font-editorial text-[30px] font-medium text-[#0F1E33]">
            Talk or chat with NYAI
          </h1>
          <p className="text-[13px] text-[#435166] max-w-xl">
            Have a continuous conversation in English or Indian languages by
            typing or speaking. Replies stay grounded in verified Indian
            statutory portals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-[#0F1E33]/14 bg-white">
            <Languages className="w-3.5 h-3.5 text-[#7D5C1E]" strokeWidth={1.5} />
            <select
              aria-label="Conversation language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-transparent text-[12px] text-[#0F1E33] outline-none cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <select
            aria-label="Legal area"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-[#0F1E33]/14 bg-white text-[12px] text-[#0F1E33] cursor-pointer"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setAutoSpeak((v) => !v)}
            title="Read replies aloud automatically"
            className={`h-9 px-3 rounded-lg border text-[12px] inline-flex items-center gap-1.5 cursor-pointer ${
              autoSpeak
                ? "bg-[#0F1E33] text-white border-[#0F1E33]"
                : "bg-white text-[#435166] border-[#0F1E33]/14 hover:bg-[#F3EFE6]"
            }`}
          >
            {autoSpeak ? (
              <Volume2 className="w-3.5 h-3.5" strokeWidth={1.5} />
            ) : (
              <VolumeX className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
            Voice replies
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="h-9 px-3 rounded-lg border border-[#0F1E33]/14 bg-white text-[12px] text-[#435166] hover:text-[#0F1E33] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
              New chat
            </button>
          )}
        </div>
      </div>

      {/* Conversation Thread */}
      <div className="nyaya-surface rounded-2xl p-4 sm:p-6 min-h-[380px] max-h-[60vh] overflow-y-auto space-y-4 nyaya-shadow-sm">
        {messages.length === 0 ? (
          <div className="py-8 space-y-6 text-center max-w-xl mx-auto">
            <div className="space-y-2">
              <Sparkles
                className="w-5 h-5 text-[#7D5C1E] mx-auto"
                strokeWidth={1.5}
              />
              <h2 className="font-editorial text-[22px] font-medium text-[#0F1E33]">
                Describe what happened — by voice or text
              </h2>
              <p className="text-[13px] text-[#435166]">
                Ask follow-up questions naturally in Hindi, English, or other
                Indian languages. NYAI keeps context across the conversation.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 text-left">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="rounded-xl border border-[#0F1E33]/10 bg-[#FAF8F4] px-4 py-3 text-[13px] text-[#0F1E33] hover:bg-[#F3EFE6] hover:border-[#0F1E33]/25 transition-colors text-left cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === "user";
            const refsOpen = expandedRefsId === msg.id;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isUser ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3.5 space-y-3 ${
                    isUser
                      ? "bg-[#0F1E33] text-white"
                      : "bg-[#FAF8F4] border border-[#0F1E33]/10 text-[#0F1E33]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono-meta">
                    <span
                      className={isUser ? "text-white/75" : "text-[#7D5C1E]"}
                    >
                      {isUser
                        ? msg.inputMethod === "voice"
                          ? "You (voice)"
                          : "You"
                        : msg.mode === "gemini_chat"
                        ? "NYAI · Gemini"
                        : "NYAI · Grounded Guide"}
                      {!isUser && msg.classification
                        ? ` · ${msg.classification.classification.toUpperCase()} · ${msg.classification.primarySpecialty}`
                        : ""}
                    </span>

                    {!isUser && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => speakText(msg.id, msg.text)}
                          className="px-2 py-0.5 rounded border border-[#0F1E33]/12 bg-white text-[#435166] hover:text-[#0F1E33] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {speakingId === msg.id ? (
                            <>
                              <VolumeX className="w-3 h-3" strokeWidth={1.5} />
                              Stop
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3 h-3" strokeWidth={1.5} />
                              Listen
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(msg)}
                          className="px-2 py-0.5 rounded border border-[#0F1E33]/12 bg-white text-[#435166] hover:text-[#0F1E33] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3 h-3 text-[#265E43]" strokeWidth={1.5} />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" strokeWidth={1.5} />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="text-[14px] leading-relaxed whitespace-pre-line">
                    {msg.text}
                  </div>

                  {!isUser &&
                    ((msg.citedLaws && msg.citedLaws.length > 0) ||
                      (msg.documentsNeeded && msg.documentsNeeded.length > 0)) && (
                      <div className="pt-2 border-t border-[#0F1E33]/8 space-y-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRefsId(refsOpen ? null : msg.id)
                          }
                          className="text-[12px] font-medium text-[#7D5C1E] inline-flex items-center gap-1.5 cursor-pointer hover:underline"
                        >
                          <BookOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
                          {refsOpen
                            ? "Hide verified sources & document checklist"
                            : `View verified sources (${msg.citedLaws?.length ?? 0}) & checklist`}
                        </button>

                        {refsOpen && (
                          <div className="space-y-2.5 text-[12px] text-[#435166]">
                            {msg.citedLaws?.map((law) => (
                              <div
                                key={law.citation}
                                className="rounded-lg bg-white border border-[#0F1E33]/10 p-2.5 space-y-1"
                              >
                                <div className="font-medium text-[#0F1E33]">
                                  {law.title} ·{" "}
                                  <span className="font-mono-meta text-[11px] text-[#7D5C1E]">
                                    {law.citation}
                                  </span>
                                </div>
                                <div>{law.excerpt}</div>
                                <a
                                  href={law.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[#0F1E33] underline"
                                >
                                  {law.portalName}
                                  <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                                </a>
                              </div>
                            ))}

                            {msg.documentsNeeded &&
                              msg.documentsNeeded.length > 0 && (
                                <div className="rounded-lg bg-white border border-[#0F1E33]/10 p-2.5">
                                  <div className="font-medium text-[#0F1E33] mb-1">
                                    Documents to keep ready
                                  </div>
                                  <ul className="list-disc pl-4 space-y-0.5">
                                    {msg.documentsNeeded.map((d) => (
                                      <li key={d}>{d}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                          </div>
                        )}
                      </div>
                    )}

                  {!isUser &&
                    msg.quickFollowUps &&
                    msg.quickFollowUps.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {msg.quickFollowUps.map((q) => (
                          <button
                            key={q}
                            type="button"
                            disabled={loading}
                            onClick={() => sendMessage(q)}
                            className="text-[12px] px-2.5 py-1 rounded-lg bg-white border border-[#0F1E33]/12 text-[#0F1E33] hover:bg-[#F3EFE6] cursor-pointer text-left"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              </div>
            );
          })
        )}

        {loading && (
          <div className="flex items-start">
            <div className="rounded-2xl px-4 py-3 bg-[#FAF8F4] border border-[#0F1E33]/10 text-[13px] text-[#435166]">
              NYAI is thinking...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Next-Step Workflow Shortcuts (when conversation has classification) */}
      {lastAssistant?.classification && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 text-[12px]">
          <span className="text-[#435166]">
            {lastAssistant.disclaimer ||
              "General legal information only — not formal legal advice."}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/legal-aid"
              className="h-8 px-3 rounded-lg border border-[#0F1E33]/14 bg-white text-[#0F1E33] inline-flex items-center hover:bg-[#F3EFE6]"
            >
              Free legal aid
            </Link>
            <Link
              href="/documents"
              className="h-8 px-3 rounded-lg border border-[#0F1E33]/14 bg-white text-[#0F1E33] inline-flex items-center hover:bg-[#F3EFE6]"
            >
              Draft notice
            </Link>
            <Link
              href={`/connect?type=${
                lastAssistant.classification.classification === "criminal"
                  ? "criminal"
                  : "civil"
              }&specialty=${encodeURIComponent(
                lastAssistant.classification.primarySpecialty
              )}`}
              className="h-8 px-3 rounded-lg bg-[#0F1E33] text-white font-medium inline-flex items-center gap-1 hover:bg-[#1A2F4D]"
            >
              Find advocates
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      )}

      {/* Unified Voice + Text Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="nyaya-surface rounded-2xl p-3.5 sm:p-4 space-y-2.5 nyaya-shadow-sm"
      >
        {voiceNote && (
          <div className="rounded-lg bg-[#FBF2E4] border border-[#9A580A]/20 px-3 py-2 text-[12px] text-[#7D4707]">
            {voiceNote}
          </div>
        )}
        {error && (
          <div className="rounded-lg bg-[#FCEDEE] px-3 py-2 text-[12px] text-[#9E2A2B]">
            {error}
          </div>
        )}

        <div className="flex items-end gap-2.5">
          <button
            type="button"
            onClick={toggleMic}
            title={
              listening
                ? "Stop voice recording"
                : speechSupported
                ? `Speak in ${language}`
                : "Microphone dictation unavailable"
            }
            className={`h-11 w-11 shrink-0 rounded-xl inline-flex items-center justify-center cursor-pointer transition-colors ${
              listening
                ? "bg-[#9E2A2B] text-white"
                : "border border-[#0F1E33]/14 bg-[#FAF8F4] text-[#0F1E33] hover:bg-[#F3EFE6]"
            }`}
          >
            {listening ? (
              <MicOff className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <Mic className="w-4 h-4" strokeWidth={1.5} />
            )}
          </button>

          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={
              listening
                ? "Listening... speak clearly in your selected language"
                : language.startsWith("hi")
                ? "अपनी बात लिखें या माइक दबाकर बोलें (Enter से भेजें)..."
                : "Type your message or tap the mic to speak (Enter to send)..."
            }
            className="flex-1 min-h-[44px] max-h-36 p-2.5 rounded-xl border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px] text-[#0F1E33] resize-none"
          />

          <button
            type="submit"
            disabled={loading || !draft.trim()}
            className="h-11 px-4 shrink-0 rounded-xl bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1A2F4D] disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" strokeWidth={1.5} />
            Send
          </button>
        </div>
      </form>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-[14px] text-[#7C8088]">
          Loading NYAI chatbot...
        </div>
      }
    >
      <AssistantChatbotInner />
    </Suspense>
  );
}
