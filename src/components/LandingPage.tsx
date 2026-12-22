import React, { useState } from "react";
import {
  ArrowRight,
  Building2,
  Check,
  Mic,
  ShieldCheck,
  Sprout,
  Truck,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n/translations";
import { DEMO_PRODUCTS } from "../data/demoData";
import { apiFetch } from "../lib/api";
import { MarketplaceProduct } from "../types";
import { AppView } from "./Navbar";
import { ResilientImage } from "./ResilientImage";

interface LandingPageProps {
  onNavigate: (view: AppView, sectionId?: string) => void;
  liveProducts: MarketplaceProduct[];
  onSelectProduct: (product: MarketplaceProduct) => void;
  onOpenSetup: () => void;
}

export function LandingPage({
  onNavigate,
  liveProducts,
  onSelectProduct,
  onOpenSetup,
}: LandingPageProps) {
  const { language, systemStatus } = useAuth();
  const copy = t(language);

  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    organization_or_farm: "",
    message: "",
  });
  const [contactStatus, setContactStatus] = useState<{
    type: "idle" | "submitting" | "success" | "error";
    text?: string;
  }>({ type: "idle" });

  const featuredProducts =
    liveProducts.length > 0 ? liveProducts.slice(0, 3) : DEMO_PRODUCTS.slice(0, 3);
  const showingDemo = liveProducts.length === 0;

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactStatus({ type: "submitting" });
    try {
      const res = await apiFetch<{ message: string }>("/api/contact", {
        method: "POST",
        body: JSON.stringify(contactForm),
      });
      setContactStatus({ type: "success", text: res.message });
      setContactForm({ name: "", email: "", organization_or_farm: "", message: "" });
    } catch (err) {
      setContactStatus({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to send message.",
      });
    }
  };

  return (
    <div className="bg-[#FAF8F2]">
      {/* 1. HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:pt-14 lg:pb-20">
        {!systemStatus.supabaseConfigured && (
          <div className="mb-8 px-4 py-3 rounded-md border border-[#D8C5A3] bg-[#F6EFE2] flex flex-wrap items-center justify-between gap-3 text-xs text-[#4F3B22]">
            <span>
              {language === "ta"
                ? "தமிழ் குரல் AI (Gemini) தயாராக உள்ளது. நேரடி பதிவு மற்றும் சேமிப்பிற்கு Supabase இணைப்பை அமைக்கவும்."
                : "Gemini AI Tamil voice extraction is active. Configure Supabase environment variables to enable live database registration and orders."}
            </span>
            <button
              type="button"
              onClick={onOpenSetup}
              className="font-semibold text-[#143326] underline underline-offset-2 cursor-pointer whitespace-nowrap"
            >
              {language === "ta" ? "அமைப்பு வழிகாட்டி" : "View Setup Guide"}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium tracking-wide text-[#2D6A4F]">
              {language === "ta"
                ? "நேரடி விவசாயி — நிறுவன வேளாண் சந்தை"
                : "Direct Farmer-to-Organization Agricultural Marketplace"}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#143326] leading-[1.12] text-balance">
              {copy.heroHeadline}
            </h1>
            <p className="text-base sm:text-lg text-[#3E5045] leading-relaxed max-w-xl">
              {copy.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate("register-farmer")}
                className="px-5 py-3 text-sm font-semibold text-white bg-[#1B4332] hover:bg-[#143326] rounded-md transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-2"
              >
                <Sprout className="w-4 h-4" />
                {copy.btnRegisterFarmer}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("register-org")}
                className="px-5 py-3 text-sm font-semibold text-[#143326] bg-white border border-[#C9C0AA] hover:bg-[#F3EFE6] rounded-md transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-2"
              >
                <Building2 className="w-4 h-4" />
                {copy.btnRegisterOrg}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("marketplace")}
                className="px-4 py-3 text-sm font-semibold text-[#8B5E34] hover:text-[#664222] transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5"
              >
                {copy.btnExploreMarketplace}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-lg overflow-hidden border border-[#E5DEC9] bg-[#EAE4D3]">
              <ResilientImage
                src="/src/assets/images/hero_tamil_farmland_1797352407757.jpg"
                alt="Golden hour paddy rice fields in Tamil Nadu"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-width factual platform strip below split */}
        <div className="mt-10 pt-8 border-t border-[#E5DEC9] grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="font-mono-num text-xl font-semibold text-[#143326]">0%</p>
            <p className="text-xs text-[#55665B] mt-1">
              {language === "ta"
                ? "விவசாயி விலையில் இடைத்தரகர் தலையீடு இல்லை"
                : "Price interference — farmers set their own rates"}
            </p>
          </div>
          <div>
            <p className="font-mono-num text-xl font-semibold text-[#143326]">ta-IN</p>
            <p className="text-xs text-[#55665B] mt-1">
              {language === "ta"
                ? "தமிழ் குரல் வழி பதிவு & AI தரவு பிரித்தெடுத்தல்"
                : "Native Tamil voice registration & Gemini extraction"}
            </p>
          </div>
          <div>
            <p className="font-mono-num text-xl font-semibold text-[#143326]">100%</p>
            <p className="text-xs text-[#55665B] mt-1">
              {language === "ta"
                ? "நிறுவனங்களே நேரடி போக்குவரத்து ஏற்பாடு"
                : "Buyer-arranged farm gate collection"}
            </p>
          </div>
          <div>
            <p className="font-mono-num text-xl font-semibold text-[#143326]">B2B</p>
            <p className="text-xs text-[#55665B] mt-1">
              {language === "ta"
                ? "அரிசி ஆலைகள், மொத்த வியாபாரிகள் & உணவு நிறுவனங்கள்"
                : "Rice mills, wholesalers, processors & supermarkets"}
            </p>
          </div>
        </div>
      </section>

      {/* 2. ABOUT AGRIBRIDGE */}
      <section id="about" className="border-t border-[#E5DEC9] bg-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-3">
            <h2 className="font-display text-3xl font-bold text-[#143326] text-balance">
              {language === "ta"
                ? "AgriBridge என்றால் என்ன?"
                : "Transparent Digital Trade Without Physical Intermediaries"}
            </h2>
            <p className="text-sm text-[#55665B]">
              {language === "ta"
                ? "விவசாயிகளுக்கும் கொள்முதல் நிறுவனங்களுக்கும் இடையிலான நேரடி இணைப்பு."
                : "Built strictly as a transparent connecting platform — never a middleman."}
            </p>
          </div>
          <div className="lg:col-span-7 space-y-5 text-sm sm:text-base text-[#33443A] leading-relaxed">
            <p>
              {language === "ta"
                ? "AgriBridge என்பது தனிநபர், சிறு, நடுத்தர மற்றும் பெரிய அளவிலான விவசாயிகளை மொத்த வியாபாரிகள், அரிசி ஆலைகள், உணவுப் பதப்படுத்தும் நிறுவனங்கள் மற்றும் பல்பொருள் அங்காடிகளுடன் நேரடியாக இணைக்கும் டிஜிட்டல் சந்தையாகும்."
                : "AgriBridge connects individual, small, medium, and large-scale farmers directly with rice mills, wholesalers, food processing companies, agricultural traders, and supermarkets."}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-3 border-t border-[#EFEAE0]">
              <div>
                <h3 className="text-sm font-semibold text-[#143326]">
                  {language === "ta" ? "விவசாயி நிர்ணயிக்கும் விலை" : "Farmer-Determined Pricing"}
                </h3>
                <p className="text-xs text-[#55665B] mt-1.5 leading-relaxed">
                  {language === "ta"
                    ? "விவசாயிகள் தங்கள் விளைபொருளின் விலையைத் தாங்களே நிர்ணயிக்கிறார்கள். AgriBridge விலையை மாற்றாது."
                    : "Farmers independently set and update their selling price per Kg, Quintal, Ton, or Bag."}
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#143326]">
                  {language === "ta" ? "நிறுவன போக்குவரத்து முறை" : "Buyer-Managed Collection"}
                </h3>
                <p className="text-xs text-[#55665B] mt-1.5 leading-relaxed">
                  {language === "ta"
                    ? "AgriBridge வாகனங்களை இயக்கவோ கிடங்குகளை நடத்தவோ இல்லை. வாங்கும் நிறுவனமே வாகனத்தை ஏற்பாடு செய்து பொருளைப் பெற்றுக்கொள்ளும்."
                    : "AgriBridge does not own fleets or warehouses. Purchasing organizations arrange their own transport after farmer acceptance."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. HOW AGRIBRIDGE WORKS */}
      <section id="how-it-works" className="border-t border-[#E5DEC9] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-3xl font-bold text-[#143326]">
              {language === "ta" ? "AgriBridge எவ்வாறு செயல்படுகிறது" : "How AgriBridge Works"}
            </h2>
            <p className="text-sm text-[#55665B] mt-2">
              {language === "ta"
                ? "பதிவு முதல் நேரடி பண்ணை கொள்முதல் வரை நான்கு எளிய படிகள்."
                : "Four clear steps from Tamil voice or form registration to farm-gate collection."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                num: "01.",
                title: language === "ta" ? "விவசாயி பதிவு & பட்டியல்" : "Farmer Lists Harvest",
                desc:
                  language === "ta"
                    ? "தமிழ் குரல் அல்லது படிவம் மூலம் பயிர், அளவு மற்றும் விலையைப் பதிவு செய்யவும்."
                    : "Register via Tamil voice or form, list available crop quantities, and set your selling price.",
              },
              {
                num: "02.",
                title: language === "ta" ? "நிறுவனங்கள் தேடுகின்றன" : "Organizations Browse & Match",
                desc:
                  language === "ta"
                    ? "அரிசி ஆலைகள் மற்றும் மொத்த வியாபாரிகள் மாவட்டம், பயிர் மற்றும் விலை அடிப்படையில் தேர்வு செய்கிறார்கள்."
                    : "Bulk buyers filter produce by crop, district, quantity, and price, or post requirements.",
              },
              {
                num: "03.",
                title: language === "ta" ? "கொள்முதல் கோரிக்கை & ஒப்புதல்" : "Request & Farmer Approval",
                desc:
                  language === "ta"
                    ? "நிறுவனம் கோரிக்கை அனுப்புகிறது. விவசாயி ஏற்றுக்கொண்ட பிறகே ஆர்டர் உறுதியாகும்."
                    : "Organizations submit purchase requests. Inventory reserves atomically only after farmer acceptance.",
              },
              {
                num: "04.",
                title: language === "ta" ? "நேரடி போக்குவரத்து & சேகரிப்பு" : "Direct Collection & Completion",
                desc:
                  language === "ta"
                    ? "ஒப்புதலுக்குப் பிறகு நிறுவனமே வாகனம் ஏற்பாடு செய்து நேரடியாகப் பொருளைப் பெற்றுக்கொள்ளும்."
                    : "Contact details unlock upon acceptance; the buyer arranges transport and collects from the farm.",
              },
            ].map((step) => (
              <div
                key={step.num}
                className="bg-white border border-[#E5DEC9] rounded-lg p-6 space-y-3"
              >
                <span className="font-mono-num text-sm font-semibold text-[#8B5E34]">
                  {step.num}
                </span>
                <h3 className="text-base font-semibold text-[#143326]">{step.title}</h3>
                <p className="text-sm text-[#4D5E53] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. TAMIL VOICE-BASED FARMER REGISTRATION */}
      <section className="border-t border-[#E5DEC9] bg-[#143326] text-[#FAF8F2] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs font-medium tracking-wide text-[#A7D7B8]">
              {language === "ta"
                ? "குரல் வழி பதிவு — ஆங்கிலத் தட்டச்சு தேவையில்லை"
                : "AI-Powered Tamil Voice Registration"}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white text-balance">
              {language === "ta"
                ? "தமிழில் பேசுங்கள் — உங்கள் விவரங்கள் தானாகப் பதிவு செய்யப்படும்."
                : "Speak Naturally in Tamil. Review, Confirm, and Publish."}
            </h2>
            <p className="text-sm sm:text-base text-[#D7E4DC] leading-relaxed max-w-2xl">
              {language === "ta"
                ? "ஆங்கிலம் தட்டச்சு செய்யத் தெரியாத விவசாயிகளும் குடும்ப உறுப்பினர்கள் அல்லது வேளாண் சேவை மையங்கள் உதவியுடன் தமிழில் பேசி தங்கள் விவரங்களையும் பயிர்களையும் பதிவு செய்யலாம்."
                : "Designed for rural accessibility, shared mobile phones, and FPO/family-assisted onboarding. Farmers speak naturally in Tamil; Gemini converts spoken numbers and crop vocabulary into verified structured fields."}
            </p>
            <div className="bg-[#1D4735] border border-[#2F624C] rounded-lg p-4 space-y-2">
              <p className="text-xs text-[#A7D7B8] font-medium">
                {language === "ta" ? "எடுத்துக்காட்டு தமிழ் குரல்:" : "Example Tamil Speech Input:"}
              </p>
              <p className="text-sm text-white leading-relaxed">
                “என் பெயர் குமார். நான் விழுப்புரம் மாவட்டத்தில் இருக்கிறேன். நான் நெல் பயிர்
                செய்திருக்கிறேன். என்னிடம் ஆயிரம் கிலோ நெல் இருக்கிறது. ஒரு கிலோ இருபத்தைந்து ரூபாய்.”
              </p>
              <p className="text-xs font-mono text-[#BCE3CA] pt-1">
                → Kumar · Villupuram · Paddy · 1,000 Kg · ₹25/Kg (Verified before saving)
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate("register-farmer")}
                className="px-5 py-3 text-sm font-semibold bg-[#FAF8F2] text-[#143326] hover:bg-white rounded-md transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                <Mic className="w-4 h-4" />
                {language === "ta"
                  ? "குரல் மூலம் பதிவு செய்யுங்கள்"
                  : "Try Tamil Voice Registration"}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-lg overflow-hidden border border-[#2F624C] aspect-[4/3]">
              <ResilientImage
                src="/src/assets/images/voice_farmer_portrait_1797352408648.jpg"
                alt="Farmer in Tamil Nadu green paddy field using smartphone voice registration"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5 & 6. BENEFITS FOR FARMERS & BENEFITS FOR ORGANIZATIONS */}
      <section className="border-t border-[#E5DEC9] bg-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="border border-[#E5DEC9] rounded-lg p-7 bg-[#FAF8F2] space-y-4">
            <h3 className="font-display text-2xl font-bold text-[#143326]">
              {language === "ta" ? "விவசாயிகளுக்கான நன்மைகள்" : "Benefits for Farmers"}
            </h3>
            <ul className="space-y-3 text-sm text-[#33443A]">
              {[
                language === "ta"
                  ? "இடைத்தரகர்கள் இல்லாமல் நேரடியாக அரிசி ஆலைகள் மற்றும் நிறுவனங்களுக்கு விற்பனை"
                  : "Direct access to verified rice mills, supermarkets, and bulk processors",
                language === "ta"
                  ? "விற்பனை விலையை விவசாயிகளே முழுமையாக நிர்ணயிக்கும் சுதந்திரம்"
                  : "Complete price independence — no platform-forced price reductions",
                language === "ta"
                  ? "தமிழ் குரல் பதிவு மற்றும் பகிரப்பட்ட மொபைல் / குடும்ப உதவியுடன் எளிய பயன்பாடு"
                  : "Tamil voice entry and assisted registration for shared devices",
                language === "ta"
                  ? "கொள்முதல் கோரிக்கைகளை ஏற்கவோ நிராகரிக்கவோ முழு உரிமை"
                  : "Full approval control over every incoming purchase request",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#2D6A4F] mt-0.5 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-[#E5DEC9] rounded-lg p-7 bg-[#FAF8F2] space-y-4">
            <h3 className="font-display text-2xl font-bold text-[#143326]">
              {language === "ta" ? "நிறுவனங்களுக்கான நன்மைகள்" : "Benefits for Organizations"}
            </h3>
            <ul className="space-y-3 text-sm text-[#33443A]">
              {[
                language === "ta"
                  ? "மாவட்டம், பயிர் வகை, அளவு மற்றும் விலையின் அடிப்படையில் நேரடி தேடல்"
                  : "Search and compare verified farm lots by district, variety, quantity, and price",
                language === "ta"
                  ? "நிறுவனத்தின் மொத்த தேவையைப் பதிவிட்டு தகுதியான விவசாயிகளைக் கண்டறியலாம்"
                  : "Post bulk agricultural requirements for seasonal procurement planning",
                language === "ta"
                  ? "விவசாயி ஒப்புதலுக்குப் பிறகு நேரடித் தொடர்பு மற்றும் சொந்த போக்குவரத்து திட்டமிடல்"
                  : "Direct farm-gate pickup scheduling with your own logistics vehicles",
                language === "ta"
                  ? "அணுநிலை (Atomic) சரக்கு உறுதிப்படுத்தல் மூலம் அதிகப்படியான முன்பதிவு தவிர்ப்பு"
                  : "Atomic inventory reservation prevents double-booking on confirmed orders",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#8B5E34] mt-0.5 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 7. FEATURED AGRICULTURAL PRODUCTS */}
      <section className="border-t border-[#E5DEC9] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-3xl font-bold text-[#143326]">
                {language === "ta"
                  ? "சிறப்பு வேளாண் பொருட்கள்"
                  : "Featured Agricultural Produce"}
              </h2>
              <p className="text-xs text-[#55665B] mt-1.5">
                {showingDemo
                  ? language === "ta"
                    ? "மாதிரி தரவு (Fictional Demo Sample Data) — நேரடி தரவுத்தளம் இணைக்கப்படவில்லை"
                    : "Showing clearly labeled fictional demonstration sample records until Supabase is connected."
                  : language === "ta"
                  ? "விவசாயிகள் நேரடியாகப் பதிவிட்ட விற்பனைப் பொருட்கள்"
                  : "Live farmer product listings directly from the AgriBridge marketplace."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("marketplace")}
              className="text-sm font-semibold text-[#1B4332] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              {language === "ta" ? "அனைத்து பொருட்களையும் காண்க" : "Browse All Listings"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {featuredProducts.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-[#E5DEC9] rounded-lg overflow-hidden flex flex-col hover:border-[#B9AF95] transition-colors"
              >
                <div className="aspect-[4/3] bg-[#EAE4D3] overflow-hidden">
                  <ResilientImage
                    src={item.image_url}
                    alt={`${item.crop_name} from ${item.district}`}
                    label={item.crop_name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#55665B]">
                      {item.crop_category}
                      <span aria-hidden="true"> · </span>
                      {item.district}, {item.state}
                      {item.is_demo && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#8B5E34] font-medium">Demo Sample</span>
                        </>
                      )}
                    </p>
                    <h3 className="text-lg font-semibold text-[#143326]">
                      {item.crop_name}
                      {item.crop_variety ? ` (${item.crop_variety})` : ""}
                    </h3>
                    <p className="text-xs text-[#4D5E53]">
                      {language === "ta" ? "விவசாயி:" : "Farmer:"} {item.farmer_name} ·{" "}
                      {item.village}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#EFEAE0] flex items-center justify-between">
                    <div>
                      <p className="font-mono-num text-base font-semibold text-[#143326]">
                        ₹{item.price_per_unit}/{item.quantity_unit}
                      </p>
                      <p className="font-mono-num text-xs text-[#55665B]">
                        {item.available_quantity.toLocaleString()} {item.quantity_unit}{" "}
                        {language === "ta" ? "கிடைக்கிறது" : "available"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(item)}
                      className="px-3.5 py-2 text-xs font-semibold bg-[#1B4332] text-white hover:bg-[#143326] rounded-md transition-colors cursor-pointer"
                    >
                      {language === "ta" ? "விவரம்" : "View Details"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 8. WHY CHOOSE AGRIBRIDGE */}
      <section className="border-t border-[#E5DEC9] bg-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-bold text-[#143326] mb-8">
            {language === "ta" ? "ஏன் AgriBridge-ஐத் தேர்ந்தெடுக்க வேண்டும்?" : "Why Choose AgriBridge?"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2">
              <ShieldCheck className="w-6 h-6 text-[#1B4332]" />
              <h3 className="text-base font-semibold text-[#143326]">
                {language === "ta" ? "பாதுகாப்பான தொடர்புப் பகிர்வு" : "Consent & Privacy First"}
              </h3>
              <p className="text-sm text-[#4D5E53] leading-relaxed">
                {language === "ta"
                  ? "விவசாயியின் தனிப்பட்ட தொலைபேசி எண் மற்றும் முகவரி கோரிக்கையை ஏற்ற பிறகே பகிரப்படும்."
                  : "Farmer phone numbers and farm addresses stay protected by Row Level Security and are shared only after an order request is accepted."}
              </p>
            </div>
            <div className="space-y-2">
              <Users className="w-6 h-6 text-[#1B4332]" />
              <h3 className="text-base font-semibold text-[#143326]">
                {language === "ta"
                  ? "பகிரப்பட்ட சாதனம் & FPO உதவி"
                  : "Built for Shared Devices & FPOs"}
              </h3>
              <p className="text-sm text-[#4D5E53] leading-relaxed">
                {language === "ta"
                  ? "ஸ்மார்ட்போன் இல்லாத விவசாயிகளுக்காக குடும்ப உறுப்பினர் மற்றும் சேவை மைய உதவிப் பதிவு."
                  : "Assisted registration mode lets family members, FPOs, or rural service centers onboard farmers transparently with explicit consent."}
              </p>
            </div>
            <div className="space-y-2">
              <Truck className="w-6 h-6 text-[#1B4332]" />
              <h3 className="text-base font-semibold text-[#143326]">
                {language === "ta" ? "நேரடி கொள்முதல் கண்காணிப்பு" : "Clear Collection Tracking"}
              </h3>
              <p className="text-sm text-[#4D5E53] leading-relaxed">
                {language === "ta"
                  ? "கோரிக்கை முதல் நேரடி சேகரிப்பு வரை இரு தரப்பினருக்கும் தெளிவான நிலை அறிவிப்பு."
                  : "Step-by-step order timeline from Request Sent through Buyer Transport Scheduling to Farm Collection Completion."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 9. CONTACT US */}
      <section id="contact" className="border-t border-[#E5DEC9] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-3">
            <h2 className="font-display text-3xl font-bold text-[#143326]">
              {language === "ta" ? "எங்களைத் தொடர்பு கொள்ள" : "Contact AgriBridge"}
            </h2>
            <p className="text-sm text-[#4D5E53] leading-relaxed">
              {language === "ta"
                ? "FPO மையங்கள், அரிசி ஆலைகள் மற்றும் மொத்த கொள்முதல் நிறுவனங்கள் இணைவதற்கு எங்களைத் தொடர்பு கொள்ளலாம்."
                : "Questions about farmer onboarding centers, FPO partnerships, or bulk organization verification? Send our team a message."}
            </p>
          </div>
          <form
            onSubmit={handleContactSubmit}
            className="lg:col-span-7 bg-white border border-[#E5DEC9] rounded-lg p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "பெயர்" : "Full Name"}
                </label>
                <input
                  type="text"
                  required
                  value={contactForm.name}
                  onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2] focus:outline-none focus:border-[#1B4332]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "மின்னஞ்சல்" : "Email Address"}
                </label>
                <input
                  type="email"
                  required
                  value={contactForm.email}
                  onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2] focus:outline-none focus:border-[#1B4332]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#143326] mb-1">
                {language === "ta" ? "நிறுவனம் / பண்ணை (விருப்பம்)" : "Organization or Farm Name (Optional)"}
              </label>
              <input
                type="text"
                value={contactForm.organization_or_farm}
                onChange={(e) =>
                  setContactForm((f) => ({ ...f, organization_or_farm: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2] focus:outline-none focus:border-[#1B4332]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#143326] mb-1">
                {language === "ta" ? "செய்தி" : "Message"}
              </label>
              <textarea
                rows={3}
                required
                value={contactForm.message}
                onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2] focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            {contactStatus.type === "success" && (
              <p className="text-xs font-medium text-[#166534]">{contactStatus.text}</p>
            )}
            {contactStatus.type === "error" && (
              <p className="text-xs font-medium text-[#B91C1C]">{contactStatus.text}</p>
            )}

            <button
              type="submit"
              disabled={contactStatus.type === "submitting"}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B4332] hover:bg-[#143326] rounded-md transition-colors cursor-pointer disabled:opacity-60"
            >
              {contactStatus.type === "submitting"
                ? language === "ta"
                  ? "அனுப்புகிறது..."
                  : "Sending..."
                : language === "ta"
                ? "செய்தி அனுப்பு"
                : "Send Inquiry"}
            </button>
          </form>
        </div>
      </section>

      {/* 10. QUIET FOOTER */}
      <footer className="border-t border-[#E5DEC9] bg-[#143326] text-[#D7E4DC] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="font-display text-lg font-bold text-white">AgriBridge</p>
            <p className="text-xs text-[#A7D7B8] mt-1">
              Connecting Farmers Directly to Organizations · Digital Marketplace Platform
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <button
              type="button"
              onClick={() => onNavigate("marketplace")}
              className="hover:text-white cursor-pointer"
            >
              {copy.navMarketplace}
            </button>
            <button
              type="button"
              onClick={() => onNavigate("register-farmer")}
              className="hover:text-white cursor-pointer"
            >
              {copy.btnRegisterFarmer}
            </button>
            <button
              type="button"
              onClick={() => onNavigate("register-org")}
              className="hover:text-white cursor-pointer"
            >
              {copy.btnRegisterOrg}
            </button>
            <button
              type="button"
              onClick={onOpenSetup}
              className="hover:text-white cursor-pointer"
            >
              Setup & Migrations
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
