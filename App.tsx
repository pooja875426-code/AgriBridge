import React, { useCallback, useEffect, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { apiFetch } from "./lib/api";
import { MarketplaceProduct } from "./types";
import { Navbar, AppView } from "./components/Navbar";
import { LandingPage } from "./components/LandingPage";
import { MarketplacePage } from "./components/MarketplacePage";
import {
  FarmerRegistrationPage,
  LoginPage,
  OrganizationRegistrationPage,
} from "./components/AuthPages";
import { FarmerDashboard } from "./components/FarmerDashboard";
import { OrganizationDashboard } from "./components/OrganizationDashboard";
import { AdminDashboard } from "./components/AdminDashboard";
import { SetupGuideModal } from "./components/SetupGuideModal";

function AgriBridgeShell() {
  const { profile, systemStatus } = useAuth();
  const [view, setView] = useState<AppView>("home");
  const [setupOpen, setSetupOpen] = useState(false);
  const [liveProducts, setLiveProducts] = useState<MarketplaceProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<MarketplaceProduct | null>(null);

  const loadMarketplaceProducts = useCallback(async () => {
    if (!systemStatus.supabaseConfigured) {
      setLiveProducts([]);
      return;
    }
    setLoadingProducts(true);
    try {
      const res = await apiFetch<{ products: MarketplaceProduct[] }>("/api/marketplace/products");
      setLiveProducts(res.products || []);
    } catch {
      setLiveProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  }, [systemStatus.supabaseConfigured]);

  useEffect(() => {
    loadMarketplaceProducts();
  }, [loadMarketplaceProducts]);

  const handleNavigate = (nextView: AppView, sectionId?: string) => {
    // Role-based route guard
    if (nextView === "farmer-dashboard" && profile?.role !== "farmer") {
      setView("login");
      return;
    }
    if (nextView === "org-dashboard" && profile?.role !== "organization") {
      setView("login");
      return;
    }
    if (nextView === "admin-dashboard" && profile?.role !== "admin") {
      setView("login");
      return;
    }

    setView(nextView);
    if (nextView === "home" && sectionId) {
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F2] text-[#17231C]">
      <Navbar
        currentView={view}
        onNavigate={handleNavigate}
        onOpenSetup={() => setSetupOpen(true)}
      />

      <main className="flex-1">
        {view === "home" && (
          <LandingPage
            onNavigate={handleNavigate}
            liveProducts={liveProducts}
            onSelectProduct={(p) => {
              setSelectedProduct(p);
              setView("marketplace");
            }}
            onOpenSetup={() => setSetupOpen(true)}
          />
        )}

        {view === "marketplace" && (
          <MarketplacePage
            liveProducts={liveProducts}
            loadingProducts={loadingProducts}
            selectedProduct={selectedProduct}
            onSelectProduct={setSelectedProduct}
            onNavigate={handleNavigate}
            onRefreshProducts={loadMarketplaceProducts}
          />
        )}

        {view === "register-farmer" && (
          <FarmerRegistrationPage
            onNavigate={handleNavigate}
            onOpenSetup={() => setSetupOpen(true)}
          />
        )}

        {view === "register-org" && (
          <OrganizationRegistrationPage
            onNavigate={handleNavigate}
            onOpenSetup={() => setSetupOpen(true)}
          />
        )}

        {view === "login" && (
          <LoginPage
            onNavigate={handleNavigate}
            onOpenSetup={() => setSetupOpen(true)}
          />
        )}

        {view === "farmer-dashboard" && profile?.role === "farmer" && <FarmerDashboard />}
        {view === "org-dashboard" && profile?.role === "organization" && (
          <OrganizationDashboard onNavigate={handleNavigate} />
        )}
        {view === "admin-dashboard" && profile?.role === "admin" && <AdminDashboard />}
      </main>

      <SetupGuideModal open={setupOpen} onClose={() => setSetupOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AgriBridgeShell />
    </AuthProvider>
  );
}
