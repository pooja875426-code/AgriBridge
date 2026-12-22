import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Trash2, Truck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n/translations";
import { apiFetch } from "../lib/api";
import { CollectionStatus, CropCategory, QuantityUnit } from "../types";
import { AppView } from "./Navbar";
import { OrderTimeline } from "./OrderTimeline";

export function OrganizationDashboard({ onNavigate }: { onNavigate: (v: AppView) => void }) {
  const { organization, language } = useAuth();
  const copy = t(language);

  const [tab, setTab] = useState<"requirements" | "requests" | "orders" | "post">("requirements");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [data, setData] = useState<{
    summary: {
      totalRequirements: number;
      availableFarmerProducts: number;
      requestsSent: number;
      acceptedPurchases: number;
      completedOrders: number;
    };
    requirements: any[];
    purchaseRequests: any[];
    orders: any[];
  } | null>(null);

  const [reqForm, setReqForm] = useState({
    crop_name: "",
    crop_category: "Grains & Cereals" as CropCategory,
    required_quantity: "",
    quantity_unit: "Kg" as QuantityUnit,
    maximum_budget: "",
    preferred_state: organization?.state || "Tamil Nadu",
    preferred_district: organization?.district || "",
    required_date: "",
    quality_requirements: "",
    description: "",
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<any>("/api/organization/dashboard");
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load organization dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handlePostRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBanner(null);
    try {
      await apiFetch("/api/organization/requirements", {
        method: "POST",
        body: JSON.stringify({
          ...reqForm,
          required_quantity: Number(reqForm.required_quantity),
          maximum_budget: reqForm.maximum_budget ? Number(reqForm.maximum_budget) : null,
        }),
      });
      setBanner("Agricultural requirement posted.");
      setReqForm({
        crop_name: "",
        crop_category: "Grains & Cereals",
        required_quantity: "",
        quantity_unit: "Kg",
        maximum_budget: "",
        preferred_state: organization?.state || "Tamil Nadu",
        preferred_district: organization?.district || "",
        required_date: "",
        quality_requirements: "",
        description: "",
      });
      setTab("requirements");
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to post requirement.");
    }
  };

  const handleDeleteReq = async (id: string) => {
    try {
      await apiFetch(`/api/organization/requirements/${id}`, { method: "DELETE" });
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete requirement.");
    }
  };

  const handleOrderCollectionUpdate = async (
    orderId: string,
    collection_status: CollectionStatus,
    transport_notes?: string
  ) => {
    try {
      await apiFetch(`/api/organization/orders/${orderId}/collection`, {
        method: "PATCH",
        body: JSON.stringify({
          collection_status,
          transport_notes,
          confirm_collection:
            collection_status === "Collected" || collection_status === "Completed",
        }),
      });
      setBanner(`Order status updated to ${collection_status}.`);
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update collection.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DEC9] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#143326]">
            {copy.orgDashboard}
          </h1>
          <p className="text-xs text-[#55665B] mt-1">
            {organization?.organization_name} · {organization?.organization_type} ·{" "}
            {organization?.district}, {organization?.state}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate("marketplace")}
            className="px-4 py-2 text-xs font-semibold border border-[#D8D0BC] bg-white rounded-md text-[#143326] cursor-pointer"
          >
            Browse Farmer Produce
          </button>
          <button
            type="button"
            onClick={() => setTab("post")}
            className="px-4 py-2 text-xs font-semibold bg-[#1B4332] text-white rounded-md inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {copy.postRequirement}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: "Total Requirements Posted", value: data?.summary.totalRequirements ?? 0 },
          {
            label: "Available Farmer Products",
            value: data?.summary.availableFarmerProducts ?? 0,
          },
          { label: "Purchase Requests Sent", value: data?.summary.requestsSent ?? 0 },
          { label: "Accepted Purchases", value: data?.summary.acceptedPurchases ?? 0 },
          { label: "Completed Orders", value: data?.summary.completedOrders ?? 0 },
        ].map((c) => (
          <div key={c.label} className="bg-white border border-[#E5DEC9] rounded-lg p-4">
            <p className="text-xs text-[#55665B]">{c.label}</p>
            <p className="font-mono-num text-2xl font-bold text-[#143326] mt-1">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="p-3.5 rounded-md bg-[#FAF8F2] border border-[#E5DEC9] text-xs text-[#4D5E53] flex items-center gap-2">
        <Truck className="w-4 h-4 text-[#8B5E34] shrink-0" />
        <span>{copy.transportNote}</span>
      </div>

      {banner && (
        <div className="p-3 rounded bg-[#F3FBF6] border border-[#BCE3CA] text-xs text-[#166534] font-medium">
          {banner}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] font-medium">
          {errorMsg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5DEC9] pb-3">
        {[
          { id: "requirements", label: "My Requirements" },
          { id: "post", label: copy.postRequirement },
          { id: "requests", label: "Purchase Requests Sent" },
          { id: "orders", label: "Accepted Orders & Transport" },
        ].map((tItem) => (
          <button
            key={tItem.id}
            type="button"
            onClick={() => setTab(tItem.id as any)}
            className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${
              tab === tItem.id
                ? "bg-[#143326] text-white"
                : "bg-white border border-[#D8D0BC] text-[#33443A]"
            }`}
          >
            {tItem.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#1B4332]" />
        </div>
      ) : (
        <>
          {tab === "post" && (
            <form
              onSubmit={handlePostRequirement}
              className="bg-white border border-[#E5DEC9] rounded-lg p-6 space-y-4 max-w-3xl"
            >
              <h2 className="text-lg font-bold text-[#143326]">{copy.postRequirement}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#143326] mb-1">
                    Required Product *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Paddy"
                    value={reqForm.crop_name}
                    onChange={(e) => setReqForm((r) => ({ ...r, crop_name: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#143326] mb-1">
                    Crop Category *
                  </label>
                  <select
                    value={reqForm.crop_category}
                    onChange={(e) =>
                      setReqForm((r) => ({ ...r, crop_category: e.target.value as CropCategory }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                  >
                    <option value="Grains & Cereals">Grains & Cereals</option>
                    <option value="Oilseeds & Pulses">Oilseeds & Pulses</option>
                    <option value="Fruits">Fruits</option>
                    <option value="Vegetables">Vegetables</option>
                    <option value="Cash Crops">Cash Crops</option>
                    <option value="Spices & Coconut">Spices & Coconut</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#143326] mb-1">
                      Required Quantity *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={reqForm.required_quantity}
                      onChange={(e) =>
                        setReqForm((r) => ({ ...r, required_quantity: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#143326] mb-1">Unit *</label>
                    <select
                      value={reqForm.quantity_unit}
                      onChange={(e) =>
                        setReqForm((r) => ({
                          ...r,
                          quantity_unit: e.target.value as QuantityUnit,
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                    >
                      <option value="Kg">Kg</option>
                      <option value="Quintal">Quintal</option>
                      <option value="Ton">Ton</option>
                      <option value="Bags">Bags</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#143326] mb-1">
                    Maximum Budget per unit (Optional ₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={reqForm.maximum_budget}
                    onChange={(e) =>
                      setReqForm((r) => ({ ...r, maximum_budget: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#143326] mb-1">
                    Preferred State *
                  </label>
                  <input
                    type="text"
                    required
                    value={reqForm.preferred_state}
                    onChange={(e) =>
                      setReqForm((r) => ({ ...r, preferred_state: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#143326] mb-1">
                    Preferred District *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Villupuram"
                    value={reqForm.preferred_district}
                    onChange={(e) =>
                      setReqForm((r) => ({ ...r, preferred_district: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#143326] mb-1">
                    Required Collection Date
                  </label>
                  <input
                    type="date"
                    value={reqForm.required_date}
                    onChange={(e) =>
                      setReqForm((r) => ({ ...r, required_date: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#143326] mb-1">
                    Quality Requirements
                  </label>
                  <input
                    type="text"
                    value={reqForm.quality_requirements}
                    onChange={(e) =>
                      setReqForm((r) => ({ ...r, quality_requirements: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#143326] mb-1">
                  Additional Description
                </label>
                <textarea
                  rows={2}
                  value={reqForm.description}
                  onChange={(e) => setReqForm((r) => ({ ...r, description: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold bg-[#1B4332] text-white rounded-md cursor-pointer"
              >
                Publish Requirement
              </button>
            </form>
          )}

          {tab === "requirements" && (
            <div className="space-y-3">
              {data?.requirements.length === 0 ? (
                <div className="bg-white border border-[#E5DEC9] rounded-lg p-8 text-center text-sm text-[#55665B]">
                  No requirements posted yet. Click “Post Agricultural Requirement” to notify farmers.
                </div>
              ) : (
                data?.requirements.map((r: any) => (
                  <div
                    key={r.id}
                    className="bg-white border border-[#E5DEC9] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-[#55665B]">
                        {r.crop_category} · {r.preferred_district}, {r.preferred_state} · Status:{" "}
                        {r.status}
                      </p>
                      <h3 className="text-base font-bold text-[#143326]">
                        {r.crop_name} —{" "}
                        <span className="font-mono-num">
                          {r.required_quantity} {r.quantity_unit}
                        </span>
                      </h3>
                      {r.quality_requirements && (
                        <p className="text-xs text-[#4D5E53] mt-0.5">{r.quality_requirements}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteReq(r.id)}
                      className="p-2 text-[#991B1B] hover:bg-[#FEF2F2] rounded cursor-pointer"
                      aria-label="Delete requirement"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "requests" && (
            <div className="space-y-3">
              {data?.purchaseRequests.length === 0 ? (
                <div className="bg-white border border-[#E5DEC9] rounded-lg p-8 text-center text-sm text-[#55665B]">
                  No purchase requests sent yet. Browse the Marketplace to send requests to farmers.
                </div>
              ) : (
                data?.purchaseRequests.map((pr: any) => (
                  <div
                    key={pr.id}
                    className="bg-white border border-[#E5DEC9] rounded-lg p-5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[#143326]">
                          {pr.products?.crop_name} ({pr.requested_quantity}{" "}
                          {pr.products?.quantity_unit})
                        </h3>
                        <p className="text-xs text-[#55665B]">
                          Farmer: {pr.farmers?.profiles?.full_name} · {pr.farmers?.village},{" "}
                          {pr.farmers?.district}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-semibold text-[#143326] block">
                          {pr.request_status}
                        </span>
                        <span className="font-mono-num text-sm font-bold text-[#1B4332]">
                          ₹{Number(pr.estimated_total).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    {pr.request_status === "Accepted" && (
                      <div className="p-3 rounded bg-[#F3FBF6] border border-[#BCE3CA] text-xs text-[#143326]">
                        <strong>Farmer Contact Unlocked:</strong> Phone:{" "}
                        <span className="font-mono-num">{pr.farmers?.profiles?.phone}</span> · Farm
                        Address: {pr.farmers?.farm_address}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "orders" && (
            <div className="space-y-4">
              {data?.orders.length === 0 ? (
                <div className="bg-white border border-[#E5DEC9] rounded-lg p-8 text-center text-sm text-[#55665B]">
                  No accepted orders yet.
                </div>
              ) : (
                data?.orders.map((ord: any) => (
                  <OrgOrderCard
                    key={ord.id}
                    ord={ord}
                    onUpdate={handleOrderCollectionUpdate}
                  />
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function OrgOrderCard({
  ord,
  onUpdate,
}: {
  ord: any;
  onUpdate: (id: string, status: CollectionStatus, notes?: string) => void;
}) {
  const [notes, setNotes] = useState(ord.transport_notes || "");

  return (
    <div className="bg-white border border-[#E5DEC9] rounded-lg p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-[#143326]">
            {ord.products?.crop_name} —{" "}
            <span className="font-mono-num">
              {ord.product_quantity} {ord.products?.quantity_unit}
            </span>
          </h3>
          <p className="text-xs text-[#33443A] mt-1">
            Farmer: <strong>{ord.farmers?.profiles?.full_name}</strong> · Phone:{" "}
            <span className="font-mono-num font-semibold">{ord.farmers?.profiles?.phone}</span>
          </p>
          <p className="text-xs text-[#55665B]">
            Pickup Address: {ord.farmers?.farm_address}, {ord.farmers?.village},{" "}
            {ord.farmers?.district}
          </p>
        </div>
        <div className="text-right">
          <span className="font-mono-num text-lg font-bold text-[#143326]">
            ₹{Number(ord.total_amount).toLocaleString()}
          </span>
          <p className="text-xs text-[#55665B]">Scheduled: {ord.collection_date}</p>
        </div>
      </div>

      <OrderTimeline status={ord.collection_status} />

      {ord.collection_status !== "Completed" && (
        <div className="pt-2 border-t border-[#EFEAE0] space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#143326] mb-1">
              Self-Arranged Transport Notes (Vehicle number / driver contact / arrival window)
            </label>
            <input
              type="text"
              placeholder="e.g., Own Lorry TN-32-AB-1234 arriving 9 AM"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#D8D0BC] rounded bg-[#FAF8F2]"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onUpdate(ord.id, "Collection Scheduled", notes)}
              className="px-3.5 py-2 text-xs font-semibold border border-[#D8D0BC] bg-[#FAF8F2] rounded cursor-pointer"
            >
              Schedule Own Transport
            </button>
            <button
              type="button"
              onClick={() => onUpdate(ord.id, "Collected", notes)}
              className="px-3.5 py-2 text-xs font-semibold border border-[#1B4332] text-[#1B4332] rounded cursor-pointer"
            >
              Mark Collected
            </button>
            <button
              type="button"
              onClick={() => onUpdate(ord.id, "Completed", notes)}
              className="px-3.5 py-2 text-xs font-semibold bg-[#1B4332] text-white rounded cursor-pointer"
            >
              Mark Completed
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
