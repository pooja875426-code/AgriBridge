import React, { useCallback, useEffect, useState } from "react";
import { Loader2, ShieldAlert, Trash2 } from "lucide-react";
import { apiFetch } from "../lib/api";

export function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<"farmers" | "organizations" | "products" | "requests" | "orders">(
    "farmers"
  );
  const [data, setData] = useState<{
    summary: {
      totalFarmers: number;
      totalOrganizations: number;
      totalProducts: number;
      totalPurchaseRequests: number;
      completedOrders: number;
    };
    farmers: any[];
    organizations: any[];
    products: any[];
    purchaseRequests: any[];
    orders: any[];
  } | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<any>("/api/admin/overview");
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load admin overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const toggleAccountStatus = async (profileId: string, currentActive: boolean) => {
    try {
      await apiFetch(`/api/admin/profiles/${profileId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !currentActive }),
      });
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update account status.");
    }
  };

  const removeProduct = async (productId: string) => {
    try {
      await apiFetch(`/api/admin/products/${productId}`, { method: "DELETE" });
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to remove product.");
    }
  };

  const cropBreakdown = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of data?.products || []) {
      counts[p.crop_name] = (counts[p.crop_name] || 0) + 1;
    }
    return Object.entries(counts).slice(0, 6);
  }, [data]);

  const maxCropCount = Math.max(1, ...cropBreakdown.map(([, c]) => c));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-b border-[#E5DEC9] pb-4 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#143326]">Admin Dashboard</h1>
          <p className="text-xs text-[#55665B] mt-1">
            Secure platform monitoring, account moderation, and marketplace analytics.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#143326]">
          <ShieldAlert className="w-4 h-4 text-[#8B5E34]" />
          Admin Authorized
        </span>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: "Total Farmers", value: data?.summary.totalFarmers ?? 0 },
          { label: "Total Organizations", value: data?.summary.totalOrganizations ?? 0 },
          { label: "Total Products", value: data?.summary.totalProducts ?? 0 },
          { label: "Total Purchase Requests", value: data?.summary.totalPurchaseRequests ?? 0 },
          { label: "Completed Orders", value: data?.summary.completedOrders ?? 0 },
        ].map((c) => (
          <div key={c.label} className="bg-white border border-[#E5DEC9] rounded-lg p-4">
            <p className="text-xs text-[#55665B]">{c.label}</p>
            <p className="font-mono-num text-2xl font-bold text-[#143326] mt-1">{c.value}</p>
          </div>
        ))}
      </div>

      {errorMsg && (
        <div className="p-3 rounded bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
          {errorMsg}
        </div>
      )}

      {/* Simple Analytics Bar Visualization */}
      {cropBreakdown.length > 0 && (
        <div className="bg-white border border-[#E5DEC9] rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#143326]">Listed Products by Crop</h2>
          <div className="space-y-2">
            {cropBreakdown.map(([crop, count]) => (
              <div key={crop} className="flex items-center gap-3 text-xs">
                <span className="w-28 truncate font-medium text-[#33443A]">{crop}</span>
                <div className="flex-1 bg-[#FAF8F2] h-5 rounded overflow-hidden border border-[#EFEAE0]">
                  <div
                    className="bg-[#1B4332] h-full"
                    style={{ width: `${(count / maxCropCount) * 100}%` }}
                  />
                </div>
                <span className="font-mono-num w-8 text-right font-semibold">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "farmers", label: `Farmers (${data?.farmers.length ?? 0})` },
          { id: "organizations", label: `Organizations (${data?.organizations.length ?? 0})` },
          { id: "products", label: `Products (${data?.products.length ?? 0})` },
          { id: "requests", label: `Requests (${data?.purchaseRequests.length ?? 0})` },
          { id: "orders", label: `Orders (${data?.orders.length ?? 0})` },
        ].map((tItem) => (
          <button
            key={tItem.id}
            type="button"
            onClick={() => setTab(tItem.id as any)}
            className={`px-3.5 py-2 text-xs font-semibold rounded cursor-pointer ${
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
        <div className="py-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#1B4332]" />
        </div>
      ) : (
        <div className="bg-white border border-[#E5DEC9] rounded-lg overflow-x-auto">
          {tab === "farmers" && (
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF8F2] border-b border-[#E5DEC9] text-[#55665B]">
                <tr>
                  <th className="p-3">Farmer</th>
                  <th className="p-3">District / Village</th>
                  <th className="p-3">Method</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                {data?.farmers.map((f: any) => (
                  <tr key={f.id}>
                    <td className="p-3 font-semibold text-[#143326]">{f.profiles?.full_name}</td>
                    <td className="p-3">
                      {f.village}, {f.district}
                    </td>
                    <td className="p-3">{f.profiles?.registration_method}</td>
                    <td className="p-3">{f.profiles?.is_active ? "Active" : "Suspended"}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleAccountStatus(f.profiles.id, f.profiles.is_active)}
                        className="px-2.5 py-1 border border-[#D8D0BC] rounded hover:bg-[#FAF8F2] cursor-pointer"
                      >
                        {f.profiles?.is_active ? "Suspend" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "organizations" && (
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF8F2] border-b border-[#E5DEC9] text-[#55665B]">
                <tr>
                  <th className="p-3">Organization</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Location</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                {data?.organizations.map((o: any) => (
                  <tr key={o.id}>
                    <td className="p-3 font-semibold text-[#143326]">{o.organization_name}</td>
                    <td className="p-3">{o.organization_type}</td>
                    <td className="p-3">
                      {o.district}, {o.state}
                    </td>
                    <td className="p-3">{o.profiles?.is_active ? "Active" : "Suspended"}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleAccountStatus(o.profiles.id, o.profiles.is_active)}
                        className="px-2.5 py-1 border border-[#D8D0BC] rounded hover:bg-[#FAF8F2] cursor-pointer"
                      >
                        {o.profiles?.is_active ? "Suspend" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "products" && (
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF8F2] border-b border-[#E5DEC9] text-[#55665B]">
                <tr>
                  <th className="p-3">Crop</th>
                  <th className="p-3">Farmer</th>
                  <th className="p-3">Qty</th>
                  <th className="p-3">Price</th>
                  <th className="p-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                {data?.products.map((p: any) => (
                  <tr key={p.id}>
                    <td className="p-3 font-semibold">{p.crop_name}</td>
                    <td className="p-3">{p.farmers?.profiles?.full_name}</td>
                    <td className="p-3 font-mono-num">
                      {p.available_quantity} {p.quantity_unit}
                    </td>
                    <td className="p-3 font-mono-num">₹{p.price_per_unit}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeProduct(p.id)}
                        className="p-1 text-[#991B1B] hover:bg-[#FEF2F2] rounded cursor-pointer"
                        aria-label="Remove product"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "requests" && (
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF8F2] border-b border-[#E5DEC9] text-[#55665B]">
                <tr>
                  <th className="p-3">Crop</th>
                  <th className="p-3">Organization</th>
                  <th className="p-3">Farmer</th>
                  <th className="p-3">Qty</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                {data?.purchaseRequests.map((r: any) => (
                  <tr key={r.id}>
                    <td className="p-3 font-semibold">{r.products?.crop_name}</td>
                    <td className="p-3">{r.organizations?.organization_name}</td>
                    <td className="p-3">{r.farmers?.profiles?.full_name}</td>
                    <td className="p-3 font-mono-num">
                      {r.requested_quantity} {r.products?.quantity_unit}
                    </td>
                    <td className="p-3">{r.request_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "orders" && (
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF8F2] border-b border-[#E5DEC9] text-[#55665B]">
                <tr>
                  <th className="p-3">Crop</th>
                  <th className="p-3">Buyer</th>
                  <th className="p-3">Farmer</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Collection Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                {data?.orders.map((o: any) => (
                  <tr key={o.id}>
                    <td className="p-3 font-semibold">{o.products?.crop_name}</td>
                    <td className="p-3">{o.organizations?.organization_name}</td>
                    <td className="p-3">{o.farmers?.profiles?.full_name}</td>
                    <td className="p-3 font-mono-num">₹{Number(o.total_amount).toLocaleString()}</td>
                    <td className="p-3">{o.collection_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
