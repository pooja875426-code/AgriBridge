import { GoogleGenAI } from "@google/genai";

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in Settings > Secrets to enable AI Tamil voice processing."
    );
  }
  return key;
}

let sharedAi: GoogleGenAI | null = null;
let sharedAudioAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!sharedAi) {
    sharedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return sharedAi;
}

function getAudioAiClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!sharedAudioAi) {
    sharedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return sharedAudioAi;
}

export interface ExtractedVoiceData {
  farmer_name: string | null;
  district: string | null;
  village: string | null;
  state: string | null;
  crop_name: string | null;
  crop_category: string | null;
  crop_variety: string | null;
  available_quantity: number | null;
  quantity_unit: "Kg" | "Quintal" | "Ton" | "Bags" | null;
  price_per_unit: number | null;
  currency: "INR";
  missing_fields: string[];
  follow_up_question_ta: string | null;
  follow_up_question_en: string | null;
  needs_confirmation: boolean;
}

export async function transcribeTamilAudio(
  base64Audio: string,
  mimeType: string
): Promise<string> {
  const audioAi = getAudioAiClient();

  const interaction = await audioAi.interactions.create({
    model: "gemini-3.5-transcribe",
    input: [
      {
        type: "audio",
        data: base64Audio,
        mime_type: mimeType,
      },
      {
        type: "text",
        text: "Transcribe this Tamil or Tamil-English mixed agricultural speech accurately in Tamil script (preserving numbers and any English words spoken). Return only the transcription text.",
      },
    ],
    store: false,
  });

  const transcript = interaction.output_text?.trim();
  if (!transcript) {
    throw new Error("Could not recognize speech from the audio recording. Please speak clearly and try again.");
  }
  return transcript;
}

export async function extractAgriculturalVoiceData(
  transcript: string,
  mode: "registration" | "product_listing" = "registration"
): Promise<ExtractedVoiceData> {
  const ai = getAiClient();

  const systemInstruction = `You are AgriBridge's Tamil Agricultural Voice Extraction Engine.
Your task is to extract structured farmer and agricultural product data from Tamil or Tamil-English mixed speech transcripts.

CRITICAL RULES:
1. NEVER invent, guess, or hallucinate missing values. If a field was not explicitly spoken, return null.
2. Convert Tamil spoken numbers and English number words into exact numeric values:
   - ஆயிரம் = 1000, ஐநூறு = 500, இருநூறு = 200, நூறு = 100, ஐம்பது = 50, இருபத்தைந்து = 25, அறுபது = 60, எழுபது = 70, எண்பது = 80, முப்பது = 30, நாற்பது = 40, பத்து = 10, ஐந்து = 5, இரண்டாயிரம் = 2000, etc.
3. Translate common Tamil crop names to clean English marketplace names:
   - நெல் = Paddy
   - அரிசி = Rice
   - நிலக்கடலை / வேர்க்கடலை = Groundnut
   - மக்காச்சோளம் = Maize
   - கரும்பு = Sugarcane
   - வாழை / வாழைப்பழம் = Banana
   - தேங்காய் = Coconut
   - காய்கறிகள் = Vegetables
   - தக்காளி = Tomato
   - வெங்காயம் = Onion
   - மஞ்சள் = Turmeric
   - பருத்தி = Cotton
   - உளுந்து = Black Gram
   - பாசிப்பயறு = Green Gram
4. Map quantity units strictly to one of: "Kg" (கிலோ), "Quintal" (குவிண்டால்), "Ton" (டன்), "Bags" (மூட்டை / பை), or null if unspecified.
5. Map crop_category strictly to one of: "Grains & Cereals", "Oilseeds & Pulses", "Fruits", "Vegetables", "Cash Crops", "Spices & Coconut", or null if unclear.
6. Transliterate Tamil personal names and Tamil Nadu district/village names cleanly into standard English spelling (e.g., குமார் -> Kumar, விழுப்புரம் -> Villupuram, கடலூர் -> Cuddalore, தஞ்சாவூர் -> Thanjavur, மதுரை -> Madurai, சேலம் -> Salem, ஈரோடு -> Erode, திருச்சி -> Tiruchirappalli, செல்வி -> Selvi, ரவி -> Ravi).
7. Identify which essential fields are still missing for mode "${mode}":
   - For "registration": farmer_name, district, crop_name, available_quantity, price_per_unit.
   - For "product_listing": crop_name, available_quantity, quantity_unit, price_per_unit.
8. If any essential field is null, add its key to missing_fields and write a polite, short follow-up question in Tamil (follow_up_question_ta) and English (follow_up_question_en) asking ONLY for the next missing field(s). If nothing essential is missing, return missing_fields: [] and null for follow-up questions.
9. Always set currency to "INR" and needs_confirmation to true.`;

  const interaction = await ai.interactions.create({
    model: "gemini-4-hydrogen",
    system_instruction: systemInstruction,
    input: `Extract structured agricultural JSON from this spoken transcript:\n"${transcript}"`,
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          farmer_name: { type: ["string", "null"] },
          district: { type: ["string", "null"] },
          village: { type: ["string", "null"] },
          state: { type: ["string", "null"] },
          crop_name: { type: ["string", "null"] },
          crop_category: {
            type: ["string", "null"],
            enum: [
              "Grains & Cereals",
              "Oilseeds & Pulses",
              "Fruits",
              "Vegetables",
              "Cash Crops",
              "Spices & Coconut",
              null,
            ],
          },
          crop_variety: { type: ["string", "null"] },
          available_quantity: { type: ["number", "null"] },
          quantity_unit: {
            type: ["string", "null"],
            enum: ["Kg", "Quintal", "Ton", "Bags", null],
          },
          price_per_unit: { type: ["number", "null"] },
          currency: { type: "string", enum: ["INR"] },
          missing_fields: {
            type: "array",
            items: { type: "string" },
          },
          follow_up_question_ta: { type: ["string", "null"] },
          follow_up_question_en: { type: ["string", "null"] },
          needs_confirmation: { type: "boolean" },
        },
        required: [
          "farmer_name",
          "district",
          "village",
          "state",
          "crop_name",
          "crop_category",
          "crop_variety",
          "available_quantity",
          "quantity_unit",
          "price_per_unit",
          "currency",
          "missing_fields",
          "follow_up_question_ta",
          "follow_up_question_en",
          "needs_confirmation",
        ],
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error("Gemini returned an empty extraction response.");
  }

  let parsed: ExtractedVoiceData;
  try {
    parsed = JSON.parse(rawText) as ExtractedVoiceData;
  } catch {
    throw new Error("Failed to parse structured JSON from Gemini extraction response.");
  }

  return {
    ...parsed,
    currency: "INR",
    needs_confirmation: true,
    missing_fields: Array.isArray(parsed.missing_fields) ? parsed.missing_fields : [],
  };
}
