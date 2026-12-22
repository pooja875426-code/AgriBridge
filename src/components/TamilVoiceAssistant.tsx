import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n/translations";
import { apiFetch } from "../lib/api";
import { ExtractedVoiceData } from "../types";

interface TamilVoiceAssistantProps {
  mode: "registration" | "product_listing";
  onApplyExtracted: (data: ExtractedVoiceData, meta: { assistedMode: boolean; transcript: string }) => void;
}

const VOICE_PROMPTS = [
  {
    ta: "வணக்கம்! AgriBridge-க்கு வரவேற்கிறோம். உங்கள் பெயரைச் சொல்லுங்கள்.",
    en: "Welcome to AgriBridge! Please state your full name.",
  },
  {
    ta: "நன்றி! நீங்கள் எந்த மாவட்டத்தில் இருக்கிறீர்கள்?",
    en: "Thank you! Which district and village are you located in?",
  },
  {
    ta: "நீங்கள் என்ன பயிர் செய்திருக்கிறீர்கள்?",
    en: "Which crop have you harvested?",
  },
  {
    ta: "உங்களிடம் எவ்வளவு இருக்கிறது?",
    en: "How much quantity is available (Kg / Quintal / Ton / Bags)?",
  },
  {
    ta: "ஒரு கிலோவுக்கு என்ன விலை வைக்க விரும்புகிறீர்கள்?",
    en: "What price per unit (in INR) do you want to set?",
  },
];

const SAMPLE_UTTERANCE_REG =
  "என் பெயர் குமார். நான் விழுப்புரம் மாவட்டத்தில் இருக்கிறேன். நான் நெல் பயிர் செய்திருக்கிறேன். என்னிடம் ஆயிரம் கிலோ நெல் இருக்கிறது. ஒரு கிலோ இருபத்தைந்து ரூபாய்.";

const SAMPLE_UTTERANCE_PROD =
  "என்னிடம் ஐநூறு கிலோ நிலக்கடலை இருக்கிறது. ஒரு கிலோ அறுபது ரூபாய்.";

export function TamilVoiceAssistant({ mode, onApplyExtracted }: TamilVoiceAssistantProps) {
  const { language, systemStatus } = useAuth();
  const copy = t(language);

  const [consentGiven, setConsentGiven] = useState(false);
  const [assistedMode, setAssistedMode] = useState(false);
  const [promptStep, setPromptStep] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isEditingText, setIsEditingText] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedVoiceData | null>(null);
  const [recognitionEngine, setRecognitionEngine] = useState<"webspeech" | "gemini-audio">(
    "webspeech"
  );

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setRecognitionEngine("gemini-audio");
    }
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const speakTamil = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "ta-IN";
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const startGeminiAudioRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        audioChunksRef.current = [];
        if (blob.size < 100) return;

        setIsTranscribing(true);
        setErrorMsg(null);
        try {
          const base64Audio = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = String(reader.result || "");
              resolve(result.split(",")[1] || "");
            };
            reader.onerror = () => reject(new Error("Failed to read audio recording."));
            reader.readAsDataURL(blob);
          });

          const res = await apiFetch<{ transcript: string }>("/api/voice/transcribe", {
            method: "POST",
            body: JSON.stringify({ audioBase64: base64Audio, mimeType }),
          });
          setTranscript((prev) => (prev ? `${prev} ${res.transcript}` : res.transcript));
        } catch (err) {
          setErrorMsg(
            err instanceof Error ? err.message : "Audio transcription failed. You may type or retry."
          );
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      setErrorMsg(
        language === "ta"
          ? "மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. உலாவியில் அனுமதி வழங்கவும்."
          : "Microphone permission was denied or unavailable. Allow microphone access or type/edit text below."
      );
      setIsRecording(false);
    }
  };

  const startRecording = async () => {
    setErrorMsg(null);
    if (!consentGiven) {
      setErrorMsg(
        language === "ta"
          ? "தொடர்வதற்கு முன் விவசாயியின் குரல் பதிவு சம்மதத்தை உறுதி செய்யவும்."
          : "Please confirm farmer voice consent before recording."
      );
      return;
    }

    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (recognitionEngine === "webspeech" && SpeechRec) {
      try {
        // Request mic permission explicitly first so error states are clear
        const permStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        permStream.getTracks().forEach((tr) => tr.stop());

        const recognition = new SpeechRec();
        recognition.lang = "ta-IN";
        recognition.interimResults = true;
        recognition.continuous = true;

        let finalBuffer = transcript ? `${transcript.trim()} ` : "";

        recognition.onresult = (event: any) => {
          let interim = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const phrase = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalBuffer += `${phrase} `;
            } else {
              interim += phrase;
            }
          }
          setTranscript((finalBuffer + interim).trim());
        };

        recognition.onerror = (ev: any) => {
          if (ev.error === "not-allowed") {
            setErrorMsg(
              "Microphone permission denied. Please enable microphone access in browser settings."
            );
          } else if (ev.error !== "aborted") {
            setErrorMsg(
              `Speech recognition encountered "${ev.error}". Switched to Gemini Audio Fallback — try recording again.`
            );
            setRecognitionEngine("gemini-audio");
          }
          setIsRecording(false);
        };

        recognition.onend = () => {
          setIsRecording(false);
        };

        recognitionRef.current = recognition;
        recognition.start();
        setIsRecording(true);
        return;
      } catch {
        setErrorMsg(
          "Could not start browser speech recognition. Falling back to Gemini server audio transcription."
        );
        setRecognitionEngine("gemini-audio");
      }
    }

    await startGeminiAudioRecording();
  };

  const handleExtract = async () => {
    if (!transcript.trim()) {
      setErrorMsg(
        language === "ta"
          ? "முதலில் தமிழில் பேசவும் அல்லது உரையை உள்ளிடவும்."
          : "Please record or enter Tamil speech text first."
      );
      return;
    }
    setErrorMsg(null);
    setIsExtracting(true);
    try {
      const res = await apiFetch<{ extracted: ExtractedVoiceData }>("/api/voice/extract", {
        method: "POST",
        body: JSON.stringify({
          transcript: transcript.trim(),
          mode,
          assisted_mode: assistedMode,
        }),
      });
      setExtracted(res.extracted);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to extract details.");
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <div className="bg-white border border-[#E5DEC9] rounded-lg p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEAE0] pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#143326]">
            {mode === "registration" ? copy.voiceTitle : copy.addProduct}
          </h2>
          <p className="text-sm text-[#2D6A4F] font-medium mt-0.5">
            {mode === "registration"
              ? copy.voiceTamilSubtitle
              : "தமிழ் குரல் மூலம் பொருளைச் சேர்க்கவும் (Tamil Voice Product Entry)"}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() =>
              setRecognitionEngine((e) => (e === "webspeech" ? "gemini-audio" : "webspeech"))
            }
            className="px-3 py-1.5 border border-[#D8D0BC] rounded-md text-[#33443A] hover:bg-[#FAF8F2] cursor-pointer"
          >
            Engine: {recognitionEngine === "webspeech" ? "Web Speech (ta-IN)" : "Gemini Audio"}
          </button>
        </div>
      </div>

      {/* Consent & Assisted Mode */}
      <div className="bg-[#FAF8F2] border border-[#E5DEC9] rounded-md p-4 space-y-3">
        <label className="flex items-start gap-2.5 text-xs sm:text-sm text-[#143326] cursor-pointer">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => setConsentGiven(e.target.checked)}
            className="mt-1 w-4 h-4 accent-[#1B4332]"
          />
          <span>
            {language === "ta"
              ? "விவசாயியின் சம்மதத்துடன் குரல் பதிவு செய்யப்படுகிறது. மூல ஆடியோ நிரந்தரமாக சேமிக்கப்படாது."
              : "Farmer consent confirmed: Voice will be transcribed to text for review. Raw audio recordings are not permanently stored."}
          </span>
        </label>

        <label className="flex items-start gap-2.5 text-xs text-[#4D5E53] cursor-pointer">
          <input
            type="checkbox"
            checked={assistedMode}
            onChange={(e) => setAssistedMode(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#8B5E34]"
          />
          <span>
            {language === "ta"
              ? "உதவி பதிவு முறை (குடும்ப உறுப்பினர் / FPO / சேவை மைய உதவியுடன்)"
              : "Assisted Registration Mode (Shared smartphone, family member, or agricultural service center helper)"}
          </span>
        </label>
      </div>

      {/* Guided Tamil Voice Prompts */}
      <div className="border border-[#E5DEC9] rounded-md p-4 bg-[#F7F4EC] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#8B5E34]">
            {language === "ta"
              ? `வழிகாட்டி கேள்வி ${promptStep + 1} / ${VOICE_PROMPTS.length}`
              : `Voice Guide Prompt ${promptStep + 1} of ${VOICE_PROMPTS.length}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => speakTamil(VOICE_PROMPTS[promptStep].ta)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4332] hover:underline cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              {language === "ta" ? "கேளுங்கள்" : "Speak Prompt (ta-IN)"}
            </button>
          </div>
        </div>
        <p className="text-base font-medium text-[#143326]">{VOICE_PROMPTS[promptStep].ta}</p>
        <p className="text-xs text-[#55665B]">{VOICE_PROMPTS[promptStep].en}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          {VOICE_PROMPTS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setPromptStep(idx)}
              className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                promptStep === idx
                  ? "bg-[#143326] text-white border-[#143326]"
                  : "bg-white text-[#4D5E53] border-[#D8D0BC]"
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Large Microphone Controls */}
      <div className="flex flex-col items-center justify-center py-4 space-y-4">
        <button
          type="button"
          onClick={isRecording ? stopRecording : startRecording}
          disabled={isTranscribing}
          className={`w-24 h-24 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer shadow-sm ${
            isRecording
              ? "bg-[#B91C1C] text-white ring-4 ring-[#FCA5A5]"
              : "bg-[#1B4332] hover:bg-[#143326] text-white"
          }`}
          aria-label={isRecording ? copy.voiceStop : copy.voiceStart}
        >
          {isTranscribing ? (
            <Loader2 className="w-9 h-9 animate-spin" />
          ) : isRecording ? (
            <MicOff className="w-9 h-9" />
          ) : (
            <Mic className="w-9 h-9" />
          )}
        </button>

        <div className="text-center space-y-1">
          <p className="text-sm font-semibold text-[#143326]">
            {isTranscribing
              ? language === "ta"
                ? "ஆடியோ உரையாக மாற்றப்படுகிறது..."
                : "Transcribing Tamil audio with Gemini..."
              : isRecording
              ? language === "ta"
                ? "ஒலிப்பதிவு நடக்கிறது... தமிழில் தெளிவாகப் பேசுங்கள்"
                : "Recording active — speak naturally in Tamil"
              : language === "ta"
              ? "பேச மைக்ரோஃபோனை அழுத்தவும்"
              : "Tap microphone to speak in Tamil"}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {!isRecording ? (
              <button
                type="button"
                onClick={startRecording}
                className="px-4 py-2 text-xs font-semibold bg-[#1B4332] text-white rounded-md hover:bg-[#143326] cursor-pointer"
              >
                {copy.voiceStart}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="px-4 py-2 text-xs font-semibold bg-[#B91C1C] text-white rounded-md hover:bg-[#991B1B] cursor-pointer"
              >
                {copy.voiceStop}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setTranscript("");
                setExtracted(null);
                setErrorMsg(null);
              }}
              className="px-3.5 py-2 text-xs font-medium border border-[#D8D0BC] rounded-md text-[#33443A] hover:bg-[#FAF8F2] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {language === "ta" ? "மீண்டும் முயற்சி" : "Retry"}
            </button>
            <button
              type="button"
              onClick={() => {
                setConsentGiven(true);
                setTranscript(
                  mode === "registration" ? SAMPLE_UTTERANCE_REG : SAMPLE_UTTERANCE_PROD
                );
              }}
              className="px-3.5 py-2 text-xs font-medium border border-[#D8D0BC] rounded-md text-[#8B5E34] hover:bg-[#FAF8F2] cursor-pointer"
            >
              {language === "ta" ? "மாதிரி தமிழ் உரை" : "Load Example Tamil Speech"}
            </button>
          </div>
        </div>
      </div>

      {/* Recognized Text Review & Edit */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-semibold text-[#143326]">
            {language === "ta" ? "அடையாளம் காணப்பட்ட தமிழ் உரை" : "Recognized Tamil Text"}
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => speakTamil(transcript)}
              disabled={!transcript.trim()}
              className="text-xs font-medium text-[#1B4332] hover:underline disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              {copy.voiceListen}
            </button>
            <button
              type="button"
              onClick={() => setIsEditingText((v) => !v)}
              className="text-xs font-medium text-[#8B5E34] hover:underline cursor-pointer"
            >
              {isEditingText ? (language === "ta" ? "முடிந்தது" : "Done Editing") : copy.voiceEdit}
            </button>
          </div>
        </div>

        <textarea
          rows={3}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder={
            language === "ta"
              ? "உங்கள் தமிழ் குரல் உரை இங்கே தோன்றும்... தேவையானால் திருத்தலாம்."
              : "Recognized Tamil text will appear here. You can also type or edit manually."
          }
          className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2] focus:outline-none focus:border-[#1B4332]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[#55665B]">
            {systemStatus.geminiConfigured
              ? "Gemini AI extraction ready"
              : "Requires GEMINI_API_KEY in server secrets"}
          </span>
          <button
            type="button"
            onClick={handleExtract}
            disabled={isExtracting || !transcript.trim()}
            className="px-4 py-2.5 text-xs font-semibold bg-[#1B4332] text-white rounded-md hover:bg-[#143326] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
          >
            {isExtracting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {language === "ta"
              ? "விவரங்களைப் பிரித்தெடுக்கவும்"
              : "Extract Structured Details"}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#991B1B] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Extracted Data Review */}
      {extracted && (
        <div className="border border-[#BCE3CA] bg-[#F3FBF6] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />
              <h3 className="text-sm font-bold text-[#143326]">
                {language === "ta"
                  ? "பிரித்தெடுக்கப்பட்ட விவரங்களைச் சரிபார்க்கவும்"
                  : "Extracted Details — Please Verify Before Saving"}
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-white border border-[#DCEEE2] rounded p-2.5">
              <span className="text-[#55665B] block">Farmer Name</span>
              <span className="font-semibold text-[#143326]">
                {extracted.farmer_name || "—"}
              </span>
            </div>
            <div className="bg-white border border-[#DCEEE2] rounded p-2.5">
              <span className="text-[#55665B] block">District / Village</span>
              <span className="font-semibold text-[#143326]">
                {[extracted.village, extracted.district].filter(Boolean).join(", ") || "—"}
              </span>
            </div>
            <div className="bg-white border border-[#DCEEE2] rounded p-2.5">
              <span className="text-[#55665B] block">Crop</span>
              <span className="font-semibold text-[#143326]">
                {extracted.crop_name || "—"}
              </span>
            </div>
            <div className="bg-white border border-[#DCEEE2] rounded p-2.5">
              <span className="text-[#55665B] block">Available Quantity</span>
              <span className="font-mono-num font-semibold text-[#143326]">
                {extracted.available_quantity !== null
                  ? `${extracted.available_quantity} ${extracted.quantity_unit || ""}`
                  : "—"}
              </span>
            </div>
            <div className="bg-white border border-[#DCEEE2] rounded p-2.5">
              <span className="text-[#55665B] block">Price Per Unit</span>
              <span className="font-mono-num font-semibold text-[#143326]">
                {extracted.price_per_unit !== null ? `₹${extracted.price_per_unit}` : "—"}
              </span>
            </div>
            <div className="bg-white border border-[#DCEEE2] rounded p-2.5">
              <span className="text-[#55665B] block">Category</span>
              <span className="font-semibold text-[#143326]">
                {extracted.crop_category || "—"}
              </span>
            </div>
          </div>

          {extracted.missing_fields.length > 0 && (
            <div className="p-3 rounded bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] space-y-1">
              <p className="font-semibold">
                {language === "ta" ? "கூடுதல் தகவல் தேவை:" : "Follow-up Needed (Never Guessed):"}
              </p>
              {extracted.follow_up_question_ta && <p>{extracted.follow_up_question_ta}</p>}
              {extracted.follow_up_question_en && (
                <p className="text-[#78350F]">{extracted.follow_up_question_en}</p>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                onApplyExtracted(extracted, { assistedMode, transcript: transcript.trim() })
              }
              className="px-4 py-2.5 text-xs font-semibold bg-[#1B4332] text-white rounded-md hover:bg-[#143326] cursor-pointer"
            >
              {copy.voiceConfirm} →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
