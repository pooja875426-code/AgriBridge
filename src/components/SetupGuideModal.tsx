import React from "react";
import { AlertCircle, CheckCircle2, Database, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

interface SetupGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function SetupGuideModal({ open, onClose }: SetupGuideModalProps) {
  const { systemStatus } = useAuth();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-guide-title"
    >
      <div className="bg-white border border-[#E5DEC9] rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-[#EFEAE0] pb-4">
          <div className="flex items-center gap-3">
            <Database className="w-5 h-5 text-[#1B4332]" />
            <div>
              <h2 id="setup-guide-title" className="text-lg font-bold text-[#143326]">
                Backend & Database Connection Status
              </h2>
              <p className="text-xs text-[#5B6B60]">
                Honest live service check — unconfigured credentials are never mocked.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#5B6B60] hover:text-[#143326] rounded cursor-pointer"
            aria-label="Close setup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="p-3.5 rounded-md border border-[#E5DEC9] bg-[#FAF8F2] flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-[#143326]">Gemini AI Tamil Voice Engine</p>
              <p className="text-xs text-[#5B6B60]">
                Server-side speech transcription & structured crop JSON extraction
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              {systemStatus.geminiConfigured ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                  <span className="text-[#166534]">Connected</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-[#D97706]" />
                  <span className="text-[#92400E]">GEMINI_API_KEY missing</span>
                </>
              )}
            </span>
          </div>

          <div className="p-3.5 rounded-md border border-[#E5DEC9] bg-[#FAF8F2] flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-[#143326]">
                Supabase PostgreSQL, Auth & Storage
              </p>
              <p className="text-xs text-[#5B6B60]">
                Persistent user registration, product listings, purchase requests, orders & RLS
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              {systemStatus.supabaseConfigured ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                  <span className="text-[#166534]">Connected</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-[#D97706]" />
                  <span className="text-[#92400E]">Credentials Required</span>
                </>
              )}
            </span>
          </div>
        </div>

        {!systemStatus.supabaseConfigured && (
          <div className="space-y-3 text-sm text-[#2A3B31]">
            <h3 className="font-semibold text-[#143326]">
              Exact Setup Instructions for Supabase
            </h3>
            <ol className="list-decimal pl-5 space-y-2 text-xs leading-relaxed">
              <li>
                Create a Supabase project and run the SQL migration file{" "}
                <code className="font-mono bg-[#F3EFE6] px-1.5 py-0.5 rounded">
                  supabase/migrations/001_agribridge_schema.sql
                </code>{" "}
                in your Supabase SQL Editor. This provisions all 8 tables, RLS policies, the
                atomic{" "}
                <code className="font-mono bg-[#F3EFE6] px-1.5 py-0.5 rounded">
                  accept_purchase_request
                </code>{" "}
                function, and the <code className="font-mono">product-images</code> bucket.
              </li>
              <li>
                Configure the following server environment secrets:
                <div className="mt-1.5 font-mono text-[11px] bg-[#143326] text-[#FAF8F2] p-3 rounded-md overflow-x-auto">
                  {systemStatus.missingSupabaseVars.map((v) => (
                    <div key={v}>{v}=your_value_here</div>
                  ))}
                  <div>VITE_SUPABASE_URL=your_supabase_url</div>
                  <div>VITE_SUPABASE_ANON_KEY=your_supabase_anon_key</div>
                </div>
              </li>
              <li>
                Restart the application server so the new credentials take effect. Until Supabase
                is connected, you can still test live{" "}
                <strong>Tamil Voice Recognition & Gemini Extraction</strong> and browse the{" "}
                <strong>clearly labeled Fictional Demo Sample records</strong> in the Marketplace.
              </li>
            </ol>
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-[#EFEAE0]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-[#1B4332] text-white rounded-md hover:bg-[#143326] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
