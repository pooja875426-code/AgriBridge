import React, { useState } from "react";
import { Menu, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n/translations";

export type AppView =
  | "home"
  | "marketplace"
  | "register-farmer"
  | "register-org"
  | "login"
  | "farmer-dashboard"
  | "org-dashboard"
  | "admin-dashboard";

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView, sectionId?: string) => void;
  onOpenSetup: () => void;
}

export function Navbar({ currentView, onNavigate, onOpenSetup }: NavbarProps) {
  const { profile, language, setLanguage, logout, systemStatus } = useAuth();
  const copy = t(language);
  const [mobileOpen, setMobileOpen] = useState(false);

  const goDashboard = () => {
    if (!profile) return onNavigate("login");
    if (profile.role === "farmer") return onNavigate("farmer-dashboard");
    if (profile.role === "organization") return onNavigate("org-dashboard");
    return onNavigate("admin-dashboard");
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F2]/95 backdrop-blur-sm border-b border-[#E5DEC9]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="font-display text-xl font-bold tracking-tight text-[#143326] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copy.brand}
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#34463B]">
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className={`hover:text-[#143326] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === "home" ? "text-[#143326] font-semibold" : ""
            }`}
          >
            {copy.navHome}
          </button>
          <button
            type="button"
            onClick={() => onNavigate("home", "about")}
            className="hover:text-[#143326] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copy.navAbout}
          </button>
          <button
            type="button"
            onClick={() => onNavigate("marketplace")}
            className={`hover:text-[#143326] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === "marketplace" ? "text-[#143326] font-semibold" : ""
            }`}
          >
            {copy.navMarketplace}
          </button>
          <button
            type="button"
            onClick={() => onNavigate("home", "how-it-works")}
            className="hover:text-[#143326] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copy.navHowItWorks}
          </button>
          <button
            type="button"
            onClick={() => onNavigate("home", "contact")}
            className="hover:text-[#143326] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copy.navContact}
          </button>
        </nav>

        {/* Zone 3: Language switch + Account action */}
        <div className="hidden lg:flex items-center gap-4 shrink-0">
          <div
            className="flex items-center border border-[#D8D0BC] rounded-md overflow-hidden bg-white"
            role="group"
            aria-label="Language selector"
          >
            <button
              type="button"
              onClick={() => setLanguage("en")}
              className={`px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                language === "en"
                  ? "bg-[#143326] text-white"
                  : "text-[#34463B] hover:bg-[#F3EFE6]"
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage("ta")}
              className={`px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                language === "ta"
                  ? "bg-[#143326] text-white"
                  : "text-[#34463B] hover:bg-[#F3EFE6]"
              }`}
            >
              தமிழ்
            </button>
          </div>

          {!systemStatus.supabaseConfigured && (
            <button
              type="button"
              onClick={onOpenSetup}
              className="text-xs font-medium text-[#8B5E34] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {language === "ta" ? "தரவுத்தள அமைப்பு" : "DB Setup"}
            </button>
          )}

          {profile ? (
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={goDashboard}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4332] hover:bg-[#143326] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.navDashboard}
              </button>
              <button
                type="button"
                onClick={() => {
                  logout();
                  onNavigate("home");
                }}
                className="text-xs font-medium text-[#4A5D52] hover:text-[#143326] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.navLogout}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate("login")}
                className="text-sm font-medium text-[#143326] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.navLogin}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("register-farmer")}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4332] hover:bg-[#143326] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.navRegister}
              </button>
            </div>
          )}
        </div>

        {/* Mobile Menu Button */}
        <div className="flex lg:hidden items-center gap-3">
          <button
            type="button"
            onClick={() => setLanguage(language === "en" ? "ta" : "en")}
            className="px-2.5 py-1.5 text-xs font-medium border border-[#D8D0BC] rounded-md bg-white text-[#143326] whitespace-nowrap"
          >
            {language === "en" ? "தமிழ்" : "EN"}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="p-2 text-[#143326] rounded-md hover:bg-[#EAE4D3]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E5DEC9] bg-[#FAF8F2] px-4 py-4 space-y-3">
          <div className="flex flex-col space-y-2 text-sm font-medium text-[#2A3B31]">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate("home");
              }}
              className="text-left py-2 border-b border-[#EFEAE0]"
            >
              {copy.navHome}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate("marketplace");
              }}
              className="text-left py-2 border-b border-[#EFEAE0]"
            >
              {copy.navMarketplace}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate("home", "how-it-works");
              }}
              className="text-left py-2 border-b border-[#EFEAE0]"
            >
              {copy.navHowItWorks}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate("home", "contact");
              }}
              className="text-left py-2 border-b border-[#EFEAE0]"
            >
              {copy.navContact}
            </button>
          </div>
          <div className="pt-2 flex flex-wrap gap-2">
            {profile ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    goDashboard();
                  }}
                  className="px-4 py-2.5 text-xs font-semibold bg-[#1B4332] text-white rounded-md"
                >
                  {copy.navDashboard}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                    onNavigate("home");
                  }}
                  className="px-4 py-2.5 text-xs font-medium border border-[#D8D0BC] rounded-md"
                >
                  {copy.navLogout}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigate("login");
                  }}
                  className="px-4 py-2.5 text-xs font-medium border border-[#D8D0BC] bg-white rounded-md"
                >
                  {copy.navLogin}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigate("register-farmer");
                  }}
                  className="px-4 py-2.5 text-xs font-semibold bg-[#1B4332] text-white rounded-md"
                >
                  {copy.btnRegisterFarmer}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigate("register-org");
                  }}
                  className="px-4 py-2.5 text-xs font-semibold bg-[#8B5E34] text-white rounded-md"
                >
                  {copy.btnRegisterOrg}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
