import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, setAuthToken } from "../lib/api";
import {
  FarmerProfile,
  Language,
  OrganizationProfile,
  Profile,
  SystemStatus,
} from "../types";

interface AuthState {
  profile: Profile | null;
  farmer: FarmerProfile | null;
  organization: OrganizationProfile | null;
  accessToken: string | null;
  systemStatus: SystemStatus;
  language: Language;
  loading: boolean;
  setLanguage: (lang: Language) => void;
  setSession: (payload: {
    accessToken: string | null;
    profile: Profile | null;
    farmer: FarmerProfile | null;
    organization: OrganizationProfile | null;
  }) => void;
  refreshMe: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [farmer, setFarmer] = useState<FarmerProfile | null>(null);
  const [organization, setOrganization] = useState<OrganizationProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [language, setLanguageState] = useState<Language>("en");
  const [loading, setLoading] = useState(true);
  const [systemStatus, setSystemStatus] = useState<SystemStatus>({
    geminiConfigured: false,
    supabaseConfigured: false,
    missingSupabaseVars: [],
  });

  const refreshStatus = useCallback(async () => {
    try {
      const status = await apiFetch<SystemStatus>("/api/system/status");
      setSystemStatus(status);
    } catch {
      // Ignore transient status error on boot
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
  }, []);

  const setSession = useCallback(
    (payload: {
      accessToken: string | null;
      profile: Profile | null;
      farmer: FarmerProfile | null;
      organization: OrganizationProfile | null;
    }) => {
      setAuthToken(payload.accessToken);
      setAccessToken(payload.accessToken);
      setProfile(payload.profile);
      setFarmer(payload.farmer);
      setOrganization(payload.organization);
    },
    []
  );

  const refreshMe = useCallback(async () => {
    if (!accessToken) return;
    const data = await apiFetch<{
      profile: Profile;
      farmer: FarmerProfile | null;
      organization: OrganizationProfile | null;
    }>("/api/auth/me");
    setProfile(data.profile);
    setFarmer(data.farmer);
    setOrganization(data.organization);
  }, [accessToken]);

  const logout = useCallback(() => {
    setAuthToken(null);
    setAccessToken(null);
    setProfile(null);
    setFarmer(null);
    setOrganization(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        profile,
        farmer,
        organization,
        accessToken,
        systemStatus,
        language,
        loading,
        setLanguage,
        setSession,
        refreshMe,
        refreshStatus,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
