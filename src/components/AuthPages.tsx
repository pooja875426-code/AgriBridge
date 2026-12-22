import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n/translations";
import { apiFetch } from "../lib/api";
import { CropCategory, ExtractedVoiceData, QuantityUnit } from "../types";
import { AppView } from "./Navbar";
import { TamilVoiceAssistant } from "./TamilVoiceAssistant";

interface AuthPagesProps {
  onNavigate: (view: AppView) => void;
  onOpenSetup: () => void;
}

export function FarmerRegistrationPage({ onNavigate, onOpenSetup }: AuthPagesProps) {
  const { language, setSession, systemStatus } = useAuth();
  const copy = t(language);

  const [tab, setTab] = useState<"normal" | "voice">("normal");
  const [registrationMethod, setRegistrationMethod] = useState<
    "normal" | "tamil_voice" | "assisted"
  >("normal");
  const [assistedBy, setAssistedBy] = useState("");
  const [consentRecorded, setConsentRecorded] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    email: "",
    password: "",
    state: "Tamil Nadu",
    district: "",
    village: "",
    farm_address: "",
    farm_name: "",
    land_area: "2",
    land_unit: "Acres" as "Acres" | "Hectares" | "Cents",
    main_crop: "Paddy",
    farming_type: "Conventional" as "Conventional" | "Organic" | "Natural Farming" | "Mixed",
  });

  const [includeInitialProduct, setIncludeInitialProduct] = useState(false);
  const [initialProduct, setInitialProduct] = useState({
    crop_name: "",
    crop_category: "Grains & Cereals" as CropCategory,
    crop_variety: "",
    available_quantity: "",
    quantity_unit: "Kg" as QuantityUnit,
    price_per_unit: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [voiceConfirmedBanner, setVoiceConfirmedBanner] = useState(false);

  const handleApplyVoice = (
    data: ExtractedVoiceData,
    meta: { assistedMode: boolean; transcript: string }
  ) => {
    setForm((prev) => ({
      ...prev,
      full_name: data.farmer_name || prev.full_name,
      district: data.district || prev.district,
      village: data.village || prev.village,
      state: data.state || prev.state || "Tamil Nadu",
      main_crop: data.crop_name || prev.main_crop,
    }));

    if (data.crop_name && data.available_quantity && data.price_per_unit) {
      setIncludeInitialProduct(true);
      setInitialProduct({
        crop_name: data.crop_name,
        crop_category: data.crop_category || "Grains & Cereals",
        crop_variety: data.crop_variety || "",
        available_quantity: String(data.available_quantity),
        quantity_unit: data.quantity_unit || "Kg",
        price_per_unit: String(data.price_per_unit),
      });
    }

    setRegistrationMethod(meta.assistedMode ? "assisted" : "tamil_voice");
    setConsentRecorded(true);
    setVoiceConfirmedBanner(true);
    setTab("normal");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!systemStatus.supabaseConfigured) {
      setErrorMsg(
        "Supabase database is not configured yet. Open Setup Guide to connect Supabase before saving registrations."
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        ...form,
        land_area: Number(form.land_area),
        registration_method: assistedBy.trim() ? "assisted" : registrationMethod,
        assisted_by: assistedBy.trim() || undefined,
        consent_recorded: consentRecorded,
      };

      if (includeInitialProduct && initialProduct.crop_name) {
        payload.initial_product = {
          crop_name: initialProduct.crop_name,
          crop_category: initialProduct.crop_category,
          crop_variety: initialProduct.crop_variety,
          available_quantity: Number(initialProduct.available_quantity),
          quantity_unit: initialProduct.quantity_unit,
          price_per_unit: Number(initialProduct.price_per_unit),
          pickup_location: `${form.village}, ${form.district}, ${form.state}`,
        };
      }

      const res = await apiFetch<{ accessToken: string | null }>("/api/auth/register/farmer", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (res.accessToken) {
        const me = await apiFetch<any>("/api/auth/me", {
          headers: { Authorization: `Bearer ${res.accessToken}` },
        });
        setSession({
          accessToken: res.accessToken,
          profile: me.profile,
          farmer: me.farmer,
          organization: me.organization,
        });
        onNavigate("farmer-dashboard");
      } else {
        onNavigate("login");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#143326]">
            {language === "ta" ? "விவசாயி பதிவு" : "Farmer Registration"}
          </h1>
          <p className="text-sm text-[#55665B] mt-1">
            {language === "ta"
              ? "படிவம் அல்லது தமிழ் குரல் மூலம் நேரடியாகப் பதிவு செய்யுங்கள்."
              : "Register directly using the standard form or Tamil Voice-Based Registration."}
          </p>
        </div>

        <div className="flex items-center p-1 bg-[#EFEAE0] rounded-md border border-[#D8D0BC]">
          <button
            type="button"
            onClick={() => setTab("normal")}
            className={`px-3.5 py-2 text-xs font-semibold rounded transition-colors cursor-pointer ${
              tab === "normal" ? "bg-white text-[#143326] shadow-xs" : "text-[#4D5E53]"
            }`}
          >
            {language === "ta" ? "A. சாதாரண பதிவு" : "A. Normal Registration"}
          </button>
          <button
            type="button"
            onClick={() => setTab("voice")}
            className={`px-3.5 py-2 text-xs font-semibold rounded transition-colors cursor-pointer ${
              tab === "voice" ? "bg-[#1B4332] text-white" : "text-[#4D5E53]"
            }`}
          >
            {language === "ta" ? "B. தமிழ் குரல் பதிவு" : "B. Tamil Voice Registration"}
          </button>
        </div>
      </div>

      {!systemStatus.supabaseConfigured && (
        <div className="p-4 rounded-md border border-[#D8C5A3] bg-[#F6EFE2] flex flex-wrap items-center justify-between gap-3 text-xs text-[#4F3B22]">
          <span>
            Supabase credentials are not yet configured. You can test Tamil voice extraction live;
            saving to PostgreSQL requires Supabase setup.
          </span>
          <button
            type="button"
            onClick={onOpenSetup}
            className="font-semibold underline cursor-pointer text-[#143326]"
          >
            View Setup Instructions
          </button>
        </div>
      )}

      {tab === "voice" ? (
        <TamilVoiceAssistant mode="registration" onApplyExtracted={handleApplyVoice} />
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E5DEC9] rounded-lg p-6 sm:p-8 space-y-6"
        >
          {voiceConfirmedBanner && (
            <div className="p-3.5 rounded-md bg-[#F3FBF6] border border-[#BCE3CA] text-xs text-[#166534] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {language === "ta"
                  ? "குரல் விவரங்கள் படிவத்தில் நிரப்பப்பட்டுள்ளன. மொபைல் எண் மற்றும் கடவுச்சொல்லை உள்ளிட்டு சேமிக்கவும்."
                  : "Tamil voice details have been populated below. Please review, add your mobile number & password, and save."}
              </span>
            </div>
          )}

          {/* Personal Info */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#143326] border-b border-[#EFEAE0] pb-2">
              {language === "ta" ? "தனிப்பட்ட விவரங்கள்" : "Personal Information"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "முழு பெயர் *" : "Full Name *"}
                </label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "மொபைல் எண் *" : "Mobile Number *"}
                </label>
                <input
                  type="tel"
                  required
                  placeholder="9876543210"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "மின்னஞ்சல் (விருப்பம்)" : "Email (Optional)"}
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "கடவுச்சொல் (குறைந்தது 6 எழுத்து) *" : "Password (min 6 chars) *"}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "மாநிலம் *" : "State *"}
                </label>
                <input
                  type="text"
                  required
                  value={form.state}
                  onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "மாவட்டம் *" : "District *"}
                </label>
                <input
                  type="text"
                  required
                  placeholder="Villupuram"
                  value={form.district}
                  onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "கிராமம் *" : "Village *"}
                </label>
                <input
                  type="text"
                  required
                  value={form.village}
                  onChange={(e) => setForm((f) => ({ ...f, village: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "பண்ணை முகவரி *" : "Farm Address *"}
                </label>
                <input
                  type="text"
                  required
                  value={form.farm_address}
                  onChange={(e) => setForm((f) => ({ ...f, farm_address: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                />
              </div>
            </div>
          </div>

          {/* Farm Info */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#143326] border-b border-[#EFEAE0] pb-2">
              {language === "ta" ? "பண்ணை விவரங்கள்" : "Farm Information"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "பண்ணை பெயர் (விருப்பம்)" : "Farm Name (Optional)"}
                </label>
                <input
                  type="text"
                  value={form.farm_name}
                  onChange={(e) => setForm((f) => ({ ...f, farm_name: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#143326] mb-1">
                    {language === "ta" ? "மொத்த நிலப்பரப்பு *" : "Total Land Area *"}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={form.land_area}
                    onChange={(e) => setForm((f) => ({ ...f, land_area: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#143326] mb-1">
                    {language === "ta" ? "அலகு *" : "Unit *"}
                  </label>
                  <select
                    value={form.land_unit}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, land_unit: e.target.value as any }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                  >
                    <option value="Acres">Acres</option>
                    <option value="Hectares">Hectares</option>
                    <option value="Cents">Cents</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "முக்கிய பயிர் *" : "Main Crop *"}
                </label>
                <input
                  type="text"
                  required
                  value={form.main_crop}
                  onChange={(e) => setForm((f) => ({ ...f, main_crop: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  {language === "ta" ? "விவசாய முறை *" : "Farming Type *"}
                </label>
                <select
                  value={form.farming_type}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, farming_type: e.target.value as any }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                >
                  <option value="Conventional">Conventional</option>
                  <option value="Organic">Organic</option>
                  <option value="Natural Farming">Natural Farming</option>
                  <option value="Mixed">Mixed</option>
                </select>
              </div>
            </div>
          </div>

          {/* Optional Initial Crop Listing (populated by Voice or toggle) */}
          <div className="border-t border-[#EFEAE0] pt-4 space-y-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#143326] cursor-pointer">
              <input
                type="checkbox"
                checked={includeInitialProduct}
                onChange={(e) => setIncludeInitialProduct(e.target.checked)}
                className="w-4 h-4 accent-[#1B4332]"
              />
              <span>
                {language === "ta"
                  ? "முதல் விற்பனைப் பொருளையும் உடனடியாகப் பட்டியலிடவும்"
                  : "Also publish an initial agricultural product listing right away"}
              </span>
            </label>

            {includeInitialProduct && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#FAF8F2] p-4 rounded-md border border-[#E5DEC9]">
                <div>
                  <label className="block text-xs font-medium text-[#143326] mb-1">Crop Name</label>
                  <input
                    type="text"
                    required
                    value={initialProduct.crop_name}
                    onChange={(e) =>
                      setInitialProduct((p) => ({ ...p, crop_name: e.target.value }))
                    }
                    className="w-full px-3 py-1.5 text-sm border border-[#D8D0BC] rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#143326] mb-1">
                    Quantity & Unit
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      required
                      min="1"
                      value={initialProduct.available_quantity}
                      onChange={(e) =>
                        setInitialProduct((p) => ({ ...p, available_quantity: e.target.value }))
                      }
                      className="w-2/3 px-2.5 py-1.5 text-sm border border-[#D8D0BC] rounded bg-white"
                    />
                    <select
                      value={initialProduct.quantity_unit}
                      onChange={(e) =>
                        setInitialProduct((p) => ({
                          ...p,
                          quantity_unit: e.target.value as QuantityUnit,
                        }))
                      }
                      className="w-1/3 px-1.5 py-1.5 text-xs border border-[#D8D0BC] rounded bg-white"
                    >
                      <option value="Kg">Kg</option>
                      <option value="Quintal">Quintal</option>
                      <option value="Ton">Ton</option>
                      <option value="Bags">Bags</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#143326] mb-1">
                    Price per {initialProduct.quantity_unit} (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={initialProduct.price_per_unit}
                    onChange={(e) =>
                      setInitialProduct((p) => ({ ...p, price_per_unit: e.target.value }))
                    }
                    className="w-full px-3 py-1.5 text-sm border border-[#D8D0BC] rounded bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Assisted Registration & Consent */}
          <div className="border-t border-[#EFEAE0] pt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#143326] mb-1">
                {language === "ta"
                  ? "உதவியாளர் பெயர் / FPO மையம் (பகிரப்பட்ட சாதனம் எனில் மட்டும்)"
                  : "Assisted Registration Helper / FPO Center (Optional — for shared devices)"}
              </label>
              <input
                type="text"
                placeholder="e.g., Family Member / Villupuram FPO Service Center"
                value={assistedBy}
                onChange={(e) => setAssistedBy(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#143326] cursor-pointer">
              <input
                type="checkbox"
                required
                checked={consentRecorded}
                onChange={(e) => setConsentRecorded(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#1B4332]"
              />
              <span>
                {language === "ta"
                  ? "விவசாயியின் ஒப்புதலுடன் இந்த விவரங்கள் AgriBridge-இல் பதிவு செய்யப்படுகின்றன என்பதை உறுதிப்படுத்துகிறேன்."
                  : "I confirm the farmer has given explicit consent to register on AgriBridge and publish listed produce directly to verified organizations."}
              </span>
            </label>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={() => onNavigate("login")}
              className="text-xs font-medium text-[#55665B] hover:text-[#143326] cursor-pointer"
            >
              {language === "ta"
                ? "ஏற்கனவே கணக்கு உள்ளதா? உள்நுழையவும்"
                : "Already registered? Sign in"}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 text-sm font-semibold bg-[#1B4332] text-white rounded-md hover:bg-[#143326] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {copy.confirmAndSave}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function OrganizationRegistrationPage({ onNavigate, onOpenSetup }: AuthPagesProps) {
  const { language, setSession, systemStatus } = useAuth();
  const [form, setForm] = useState({
    organization_name: "",
    organization_type: "Rice Mill",
    authorized_person: "",
    email: "",
    phone: "",
    password: "",
    state: "Tamil Nadu",
    district: "",
    office_address: "",
    registration_number: "",
    description: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!systemStatus.supabaseConfigured) {
      setErrorMsg("Supabase database is not configured yet. Open Setup Guide first.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ accessToken: string | null }>(
        "/api/auth/register/organization",
        {
          method: "POST",
          body: JSON.stringify(form),
        }
      );

      if (res.accessToken) {
        const me = await apiFetch<any>("/api/auth/me", {
          headers: { Authorization: `Bearer ${res.accessToken}` },
        });
        setSession({
          accessToken: res.accessToken,
          profile: me.profile,
          farmer: me.farmer,
          organization: me.organization,
        });
        onNavigate("org-dashboard");
      } else {
        onNavigate("login");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Organization registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#143326]">
          {language === "ta" ? "நிறுவனப் பதிவு" : "Organization Registration"}
        </h1>
        <p className="text-sm text-[#55665B] mt-1">
          For wholesalers, rice mills, food processing companies, supermarkets, and agricultural
          traders.
        </p>
      </div>

      {!systemStatus.supabaseConfigured && (
        <div className="p-4 rounded-md border border-[#D8C5A3] bg-[#F6EFE2] flex flex-wrap items-center justify-between gap-3 text-xs text-[#4F3B22]">
          <span>Configure Supabase credentials to enable live organization account creation.</span>
          <button
            type="button"
            onClick={onOpenSetup}
            className="font-semibold underline cursor-pointer text-[#143326]"
          >
            View Setup Instructions
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E5DEC9] rounded-lg p-6 sm:p-8 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">
              Organization Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., ABC Rice Mills"
              value={form.organization_name}
              onChange={(e) => setForm((f) => ({ ...f, organization_name: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">
              Organization Type *
            </label>
            <select
              value={form.organization_type}
              onChange={(e) => setForm((f) => ({ ...f, organization_type: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
            >
              <option value="Wholesaler">Wholesaler</option>
              <option value="Rice Mill">Rice Mill</option>
              <option value="Food Processing Company">Food Processing Company</option>
              <option value="Supermarket">Supermarket</option>
              <option value="Agricultural Trading Company">Agricultural Trading Company</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">
              Authorized Person Name *
            </label>
            <input
              type="text"
              required
              value={form.authorized_person}
              onChange={(e) => setForm((f) => ({ ...f, authorized_person: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">
              Business Email *
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">
              Mobile Number *
            </label>
            <input
              type="tel"
              required
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">
              Password (min 6 chars) *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">State *</label>
            <input
              type="text"
              required
              value={form.state}
              onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">District *</label>
            <input
              type="text"
              required
              value={form.district}
              onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#143326] mb-1">
            Office Address *
          </label>
          <input
            type="text"
            required
            value={form.office_address}
            onChange={(e) => setForm((f) => ({ ...f, office_address: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">
              Registration Number (Optional)
            </label>
            <input
              type="text"
              value={form.registration_number}
              onChange={(e) => setForm((f) => ({ ...f, registration_number: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">
              Organization Description
            </label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
            />
          </div>
        </div>

        <div className="p-3 rounded-md bg-[#FAF8F2] border border-[#E5DEC9] text-xs text-[#4D5E53]">
          Note: Purchasing organizations are responsible for arranging their own transportation and
          collecting products directly from the farmer after request acceptance.
        </div>

        {errorMsg && (
          <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => onNavigate("login")}
            className="text-xs font-medium text-[#55665B] hover:text-[#143326] cursor-pointer"
          >
            Already have an account? Sign in
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 text-sm font-semibold bg-[#1B4332] text-white rounded-md hover:bg-[#143326] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Register Organization
          </button>
        </div>
      </form>
    </div>
  );
}

export function LoginPage({ onNavigate, onOpenSetup }: AuthPagesProps) {
  const { language, setSession, systemStatus } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!systemStatus.supabaseConfigured) {
      setErrorMsg("Supabase database is not configured yet. Open Setup Guide first.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<any>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });

      setSession({
        accessToken: res.accessToken,
        profile: res.profile,
        farmer: res.farmer,
        organization: res.organization,
      });

      if (res.profile.role === "farmer") onNavigate("farmer-dashboard");
      else if (res.profile.role === "organization") onNavigate("org-dashboard");
      else onNavigate("admin-dashboard");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E5DEC9] rounded-lg p-7 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#143326]">
            {language === "ta" ? "AgriBridge உள்நுழைவு" : "Sign in to AgriBridge"}
          </h1>
          <p className="text-xs text-[#55665B] mt-1">
            {language === "ta"
              ? "விவசாயி மொபைல் எண் அல்லது நிறுவன மின்னஞ்சலைப் பயன்படுத்தவும்."
              : "Use your registered email or farmer mobile number."}
          </p>
        </div>

        {!systemStatus.supabaseConfigured && (
          <div className="p-3 rounded bg-[#F6EFE2] border border-[#D8C5A3] text-xs text-[#4F3B22] space-y-1">
            <p>Supabase Auth requires environment setup.</p>
            <button
              type="button"
              onClick={onOpenSetup}
              className="font-semibold underline cursor-pointer text-[#143326]"
            >
              Open Setup Guide
            </button>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">
              {language === "ta" ? "மின்னஞ்சல் அல்லது மொபைல் எண்" : "Email or Mobile Number"}
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">
              {language === "ta" ? "கடவுச்சொல்" : "Password"}
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 text-sm font-semibold bg-[#1B4332] text-white rounded-md hover:bg-[#143326] disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "Signing in..." : language === "ta" ? "உள்நுழையவும்" : "Sign In"}
          </button>
        </form>

        <div className="pt-4 border-t border-[#EFEAE0] flex flex-wrap justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => onNavigate("register-farmer")}
            className="font-semibold text-[#1B4332] hover:underline cursor-pointer"
          >
            Register as Farmer
          </button>
          <button
            type="button"
            onClick={() => onNavigate("register-org")}
            className="font-semibold text-[#8B5E34] hover:underline cursor-pointer"
          >
            Register as Organization
          </button>
        </div>
      </div>
    </div>
  );
}
