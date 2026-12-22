import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Mic,
  Package,
  Plus,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { t } from "../i18n/translations";
import { apiFetch } from "../lib/api";
import { CropCategory, ExtractedVoiceData, QuantityUnit } from "../types";
import { OrderTimeline } from "./OrderTimeline";
import { ResilientImage } from "./ResilientImage";
import { TamilVoiceAssistant } from "./TamilVoiceAssistant";

type FarmerTab =
  | "products"
  | "add-product"
  | "requests"
  | "orders"
  | "history"
  | "profile"
  | "farm"
  | "settings";

export function FarmerDashboard() {
  const { profile, farmer, language, setLanguage } = useAuth();
  const copy = t(language);

  const [activeTab, setActiveTab] = useState<FarmerTab>("products");
  const [addMode, setAddMode] = useState<"normal" | "voice">("normal");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<{
    summary: {
      totalProducts: number;
      totalAvailableQuantity: number;
      newPurchaseRequests: number;
      acceptedRequests: number;
      completedOrders: number;
    };
    products: any[];
    purchaseRequests: any[];
    orders: any[];
    openRequirements: any[];
  } | null>(null);

  const [productForm, setProductForm] = useState({
    crop_name: "",
    crop_category: "Grains & Cereals" as CropCategory,
    crop_variety: "",
    available_quantity: "",
    quantity_unit: "Kg" as QuantityUnit,
    price_per_unit: "",
    harvest_date: "",
    quality_grade: "",
    description: "",
    image_url: "",
    pickup_location: farmer ? `${farmer.village}, ${farmer.district}, ${farmer.state}` : "",
    availability_status: "Available" as "Available" | "Low Stock" | "Sold" | "Paused",
  });

  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiFetch<any>("/api/farmer/dashboard");
      setDashboard(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setErrorMsg(null);

    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = String(reader.result || "");
          resolve(result.split(",")[1] || "");
        };
        reader.onerror = () => reject(new Error("Failed to read file."));
        reader.readAsDataURL(file);
      });

      const res = await apiFetch<{ imageUrl: string }>("/api/farmer/upload-image", {
        method: "POST",
        body: JSON.stringify({ base64Data, mimeType: file.type }),
      });

      setProductForm((p) => ({ ...p, image_url: res.imageUrl }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploadingImg(false);
    }
  };

  const handleVoiceProductApply = (data: ExtractedVoiceData) => {
    setProductForm((prev) => ({
      ...prev,
      crop_name: data.crop_name || prev.crop_name,
      crop_category: data.crop_category || prev.crop_category,
      crop_variety: data.crop_variety || prev.crop_variety,
      available_quantity:
        data.available_quantity !== null ? String(data.available_quantity) : prev.available_quantity,
      quantity_unit: data.quantity_unit || prev.quantity_unit,
      price_per_unit:
        data.price_per_unit !== null ? String(data.price_per_unit) : prev.price_per_unit,
    }));
    setAddMode("normal");
    setActionBanner(
      language === "ta"
        ? "குரல் விவரங்கள் நிரப்பப்பட்டுள்ளன. சரிபார்த்து வெளியிடவும்."
        : "Voice crop details populated below. Review and click Confirm and Save to publish."
    );
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setErrorMsg(null);
    setActionBanner(null);

    try {
      await apiFetch("/api/farmer/products", {
        method: "POST",
        body: JSON.stringify({
          ...productForm,
          available_quantity: Number(productForm.available_quantity),
          price_per_unit: Number(productForm.price_per_unit),
        }),
      });
      setActionBanner(
        language === "ta" ? "பொருள் வெற்றிகரமாகச் சேர்க்கப்பட்டது." : "Product published to marketplace."
      );
      setProductForm({
        crop_name: "",
        crop_category: "Grains & Cereals",
        crop_variety: "",
        available_quantity: "",
        quantity_unit: "Kg",
        price_per_unit: "",
        harvest_date: "",
        quality_grade: "",
        description: "",
        image_url: "",
        pickup_location: farmer ? `${farmer.village}, ${farmer.district}, ${farmer.state}` : "",
        availability_status: "Available",
      });
      setActiveTab("products");
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save product.");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleMarkSold = async (id: string) => {
    try {
      await apiFetch(`/api/farmer/products/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ availability_status: "Sold", available_quantity: 0 }),
      });
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update product.");
    }
  };

  const handleUpdateQtyPrice = async (id: string, currentQty: number, currentPrice: number) => {
    try {
      await apiFetch(`/api/farmer/products/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ available_quantity: currentQty, price_per_unit: currentPrice }),
      });
      setActionBanner("Product quantity & price updated.");
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update.");
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await apiFetch(`/api/farmer/products/${id}`, { method: "DELETE" });
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete product.");
    }
  };

  const handleAcceptRequest = async (reqId: string) => {
    setErrorMsg(null);
    try {
      await apiFetch(`/api/farmer/requests/${reqId}/accept`, { method: "POST" });
      setActionBanner(
        language === "ta"
          ? "கொள்முதல் கோரிக்கை ஏற்றுக்கொள்ளப்பட்டது. நிறுவனத்திற்கு தொடர்பு விவரம் பகிரப்பட்டது."
          : "Purchase request accepted atomically! Order created and contact details shared with buyer."
      );
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to accept request.");
    }
  };

  const handleRejectRequest = async (reqId: string) => {
    setErrorMsg(null);
    try {
      await apiFetch(`/api/farmer/requests/${reqId}/reject`, { method: "POST" });
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reject request.");
    }
  };

  const handleFarmerCollectionConfirm = async (
    orderId: string,
    nextStatus: "Collected" | "Completed"
  ) => {
    try {
      await apiFetch(`/api/farmer/orders/${orderId}/collection`, {
        method: "PATCH",
        body: JSON.stringify({ collection_status: nextStatus, confirm_collection: true }),
      });
      setActionBanner(`Order updated to ${nextStatus}.`);
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update collection status.");
    }
  };

  const navItems: Array<{ id: FarmerTab; label: string }> = [
    { id: "products", label: copy.myProducts },
    { id: "add-product", label: copy.addProduct },
    { id: "requests", label: copy.purchaseRequests },
    { id: "orders", label: copy.acceptedOrders },
    { id: "history", label: copy.orderHistory },
    { id: "profile", label: language === "ta" ? "எனது சுயவிவரம்" : "My Profile" },
    { id: "farm", label: language === "ta" ? "எனது பண்ணை" : "My Farm" },
    { id: "settings", label: language === "ta" ? "அமைப்புகள்" : "Settings" },
  ];

  const activeOrders = (dashboard?.orders || []).filter(
    (o) => o.collection_status !== "Completed" && o.collection_status !== "Cancelled"
  );
  const completedOrders = (dashboard?.orders || []).filter(
    (o) => o.collection_status === "Completed" || o.collection_status === "Cancelled"
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DEC9] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#143326]">
            {copy.farmerDashboard}
          </h1>
          <p className="text-xs text-[#55665B] mt-1">
            {profile?.full_name} · {farmer?.village}, {farmer?.district}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveTab("add-product");
            setAddMode("voice");
          }}
          className="px-4 py-2 text-xs font-semibold bg-[#1B4332] text-white rounded-md hover:bg-[#143326] inline-flex items-center gap-2 cursor-pointer"
        >
          <Mic className="w-4 h-4" />
          {language === "ta" ? "தமிழ் குரலில் பொருள் சேர்க்க" : "Add Product via Tamil Voice"}
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            label: language === "ta" ? "மொத்த பொருட்கள்" : "Total Products Listed",
            value: dashboard?.summary.totalProducts ?? 0,
          },
          {
            label: copy.availableQty,
            value: (dashboard?.summary.totalAvailableQuantity ?? 0).toLocaleString(),
          },
          {
            label: language === "ta" ? "புதிய கோரிக்கைகள்" : "New Purchase Requests",
            value: dashboard?.summary.newPurchaseRequests ?? 0,
          },
          {
            label: language === "ta" ? "ஏற்றுக்கொண்டவை" : "Accepted Requests",
            value: dashboard?.summary.acceptedRequests ?? 0,
          },
          {
            label: language === "ta" ? "முடிந்த ஆர்டர்கள்" : "Completed Orders",
            value: dashboard?.summary.completedOrders ?? 0,
          },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-[#E5DEC9] rounded-lg p-4">
            <p className="text-xs text-[#55665B]">{card.label}</p>
            <p className="font-mono-num text-2xl font-bold text-[#143326] mt-1">{card.value}</p>
          </div>
        ))}
      </div>

      {actionBanner && (
        <div className="p-3.5 rounded-md bg-[#F3FBF6] border border-[#BCE3CA] text-xs text-[#166534] font-medium">
          {actionBanner}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] font-medium">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 bg-white border border-[#E5DEC9] rounded-lg p-2 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`w-full text-left px-3.5 py-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === item.id
                  ? "bg-[#143326] text-white"
                  : "text-[#33443A] hover:bg-[#FAF8F2]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 space-y-6">
          {loading ? (
            <div className="bg-white border border-[#E5DEC9] rounded-lg p-12 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1B4332]" />
            </div>
          ) : (
            <>
              {/* TAB: MY PRODUCTS */}
              {activeTab === "products" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[#143326]">{copy.myProducts}</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("add-product")}
                      className="px-3.5 py-2 text-xs font-semibold bg-[#1B4332] text-white rounded-md inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      {copy.addProduct}
                    </button>
                  </div>

                  {dashboard?.products.length === 0 ? (
                    <div className="bg-white border border-[#E5DEC9] rounded-lg p-8 text-center space-y-3">
                      <Package className="w-8 h-8 text-[#8B5E34] mx-auto" />
                      <p className="text-sm text-[#4D5E53]">
                        {language === "ta"
                          ? "நீங்கள் இன்னும் எந்தப் பொருளையும் சேர்க்கவில்லை."
                          : "You have not listed any agricultural products yet."}
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab("add-product")}
                        className="px-4 py-2 text-xs font-semibold bg-[#1B4332] text-white rounded-md cursor-pointer"
                      >
                        {copy.addProduct}
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {dashboard?.products.map((prod) => (
                        <ProductManageCard
                          key={prod.id}
                          prod={prod}
                          language={language}
                          onUpdate={handleUpdateQtyPrice}
                          onMarkSold={handleMarkSold}
                          onDelete={handleDeleteProduct}
                        />
                      ))}
                    </div>
                  )}

                  {/* Matching Open Buyer Requirements */}
                  {dashboard?.openRequirements && dashboard.openRequirements.length > 0 && (
                    <div className="bg-white border border-[#E5DEC9] rounded-lg p-5 space-y-3 mt-6">
                      <h3 className="text-sm font-bold text-[#143326]">
                        {language === "ta"
                          ? "நிறுவனங்களின் தற்போதைய தேவைகள்"
                          : "Open Organization Requirements"}
                      </h3>
                      <div className="divide-y divide-[#EFEAE0]">
                        {dashboard.openRequirements.map((req: any) => (
                          <div
                            key={req.id}
                            className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-[#143326]">{req.crop_name}</span>
                              <span className="text-[#55665B]">
                                {" "}
                                · {req.organizations?.organization_name} ({req.preferred_district})
                              </span>
                            </div>
                            <div className="font-mono-num text-[#1B4332] font-semibold">
                              Need: {req.required_quantity} {req.quantity_unit}
                              {req.maximum_budget ? ` · Max ₹${req.maximum_budget}` : ""}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB: ADD AGRICULTURAL PRODUCT */}
              {activeTab === "add-product" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[#143326]">{copy.addProduct}</h2>
                    <div className="flex items-center p-1 bg-[#EFEAE0] rounded-md border border-[#D8D0BC]">
                      <button
                        type="button"
                        onClick={() => setAddMode("normal")}
                        className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                          addMode === "normal" ? "bg-white text-[#143326]" : "text-[#4D5E53]"
                        }`}
                      >
                        Normal Form
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddMode("voice")}
                        className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                          addMode === "voice" ? "bg-[#1B4332] text-white" : "text-[#4D5E53]"
                        }`}
                      >
                        Tamil Voice Entry
                      </button>
                    </div>
                  </div>

                  {addMode === "voice" ? (
                    <TamilVoiceAssistant
                      mode="product_listing"
                      onApplyExtracted={handleVoiceProductApply}
                    />
                  ) : (
                    <form
                      onSubmit={handleCreateProduct}
                      className="bg-white border border-[#E5DEC9] rounded-lg p-6 space-y-4"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#143326] mb-1">
                            Product / Crop Name *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g., Paddy, Groundnut"
                            value={productForm.crop_name}
                            onChange={(e) =>
                              setProductForm((p) => ({ ...p, crop_name: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#143326] mb-1">
                            Crop Category *
                          </label>
                          <select
                            value={productForm.crop_category}
                            onChange={(e) =>
                              setProductForm((p) => ({
                                ...p,
                                crop_category: e.target.value as CropCategory,
                              }))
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
                        <div>
                          <label className="block text-xs font-semibold text-[#143326] mb-1">
                            Crop Variety
                          </label>
                          <input
                            type="text"
                            placeholder="e.g., Ponni Samba, TMV 7"
                            value={productForm.crop_variety}
                            onChange={(e) =>
                              setProductForm((p) => ({ ...p, crop_variety: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-xs font-semibold text-[#143326] mb-1">
                              {copy.availableQty} *
                            </label>
                            <input
                              type="number"
                              required
                              min="1"
                              value={productForm.available_quantity}
                              onChange={(e) =>
                                setProductForm((p) => ({
                                  ...p,
                                  available_quantity: e.target.value,
                                }))
                              }
                              className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#143326] mb-1">
                              Unit *
                            </label>
                            <select
                              value={productForm.quantity_unit}
                              onChange={(e) =>
                                setProductForm((p) => ({
                                  ...p,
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
                            {copy.pricePerUnit} (₹ INR) *
                          </label>
                          <input
                            type="number"
                            required
                            min="1"
                            step="0.5"
                            value={productForm.price_per_unit}
                            onChange={(e) =>
                              setProductForm((p) => ({ ...p, price_per_unit: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#143326] mb-1">
                            Harvest Date
                          </label>
                          <input
                            type="date"
                            value={productForm.harvest_date}
                            onChange={(e) =>
                              setProductForm((p) => ({ ...p, harvest_date: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#143326] mb-1">
                            Product Quality
                          </label>
                          <input
                            type="text"
                            placeholder="e.g., Grade A · Sun Dried"
                            value={productForm.quality_grade}
                            onChange={(e) =>
                              setProductForm((p) => ({ ...p, quality_grade: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#143326] mb-1">
                            Pickup Location *
                          </label>
                          <input
                            type="text"
                            required
                            value={productForm.pickup_location}
                            onChange={(e) =>
                              setProductForm((p) => ({ ...p, pickup_location: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#143326] mb-1">
                          Product Image (Supabase Storage Upload)
                        </label>
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="px-3.5 py-2 text-xs font-semibold border border-[#D8D0BC] bg-[#FAF8F2] rounded-md hover:bg-[#EFEAE0] cursor-pointer inline-flex items-center gap-2">
                            <Upload className="w-4 h-4" />
                            {uploadingImg ? "Uploading..." : "Upload Crop Photo"}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleImageUpload}
                              className="hidden"
                            />
                          </label>
                          {productForm.image_url && (
                            <span className="text-xs text-[#166534] font-medium">
                              Image uploaded cleanly
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#143326] mb-1">
                          Product Description
                        </label>
                        <textarea
                          rows={2}
                          value={productForm.description}
                          onChange={(e) =>
                            setProductForm((p) => ({ ...p, description: e.target.value }))
                          }
                          className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
                        />
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={savingProduct}
                          className="px-6 py-2.5 text-sm font-semibold bg-[#1B4332] text-white rounded-md hover:bg-[#143326] disabled:opacity-60 cursor-pointer"
                        >
                          {savingProduct ? "Publishing..." : copy.confirmAndSave}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* TAB: PURCHASE REQUESTS */}
              {activeTab === "requests" && (
                <div className="space-y-4">
                  <h2 className="text-lg font-bold text-[#143326]">{copy.purchaseRequests}</h2>
                  {dashboard?.purchaseRequests.length === 0 ? (
                    <div className="bg-white border border-[#E5DEC9] rounded-lg p-8 text-center text-sm text-[#55665B]">
                      No purchase requests received yet.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {dashboard?.purchaseRequests.map((req: any) => (
                        <div
                          key={req.id}
                          className="bg-white border border-[#E5DEC9] rounded-lg p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-xs text-[#55665B]">
                                {req.organizations?.organization_type} ·{" "}
                                {req.organizations?.district}, {req.organizations?.state}
                              </p>
                              <h3 className="text-base font-bold text-[#143326]">
                                {req.organizations?.organization_name}
                              </h3>
                              <p className="text-xs text-[#33443A] mt-0.5">
                                Crop: <strong>{req.products?.crop_name}</strong> · Requested:{" "}
                                <span className="font-mono-num font-semibold">
                                  {req.requested_quantity} {req.products?.quantity_unit}
                                </span>{" "}
                                · Total:{" "}
                                <span className="font-mono-num font-semibold">
                                  ₹{Number(req.estimated_total).toLocaleString()}
                                </span>
                              </p>
                              <p className="text-xs text-[#55665B] mt-1">
                                Proposed Collection Date: {req.collection_date}
                              </p>
                              {req.message && (
                                <p className="text-xs text-[#4D5E53] mt-1 italic">
                                  “{req.message}”
                                </p>
                              )}
                            </div>

                            <span className="text-xs font-semibold text-[#143326]">
                              {copy.statusLabels[req.request_status as keyof typeof copy.statusLabels] ||
                                req.request_status}
                            </span>
                          </div>

                          {req.request_status === "Request Sent" && (
                            <div className="flex flex-wrap gap-3 pt-2 border-t border-[#EFEAE0]">
                              <button
                                type="button"
                                onClick={() => handleAcceptRequest(req.id)}
                                className="px-4 py-2 text-xs font-semibold bg-[#1B4332] text-white rounded-md hover:bg-[#143326] inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                {language === "ta" ? "கோரிக்கையை ஏற்றுக்கொள்" : "Accept Request"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRejectRequest(req.id)}
                                className="px-4 py-2 text-xs font-semibold border border-[#FECACA] text-[#991B1B] bg-[#FEF2F2] rounded-md inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <XCircle className="w-4 h-4" />
                                {language === "ta" ? "நிராகரி" : "Reject"}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB: ACCEPTED ORDERS & HISTORY */}
              {(activeTab === "orders" || activeTab === "history") && (
                <div className="space-y-4">
                  <h2 className="text-lg font-bold text-[#143326]">
                    {activeTab === "orders" ? copy.acceptedOrders : copy.orderHistory}
                  </h2>
                  {(activeTab === "orders" ? activeOrders : completedOrders).length === 0 ? (
                    <div className="bg-white border border-[#E5DEC9] rounded-lg p-8 text-center text-sm text-[#55665B]">
                      {activeTab === "orders"
                        ? "No active accepted orders right now."
                        : "No completed orders yet."}
                    </div>
                  ) : (
                    (activeTab === "orders" ? activeOrders : completedOrders).map((ord: any) => (
                      <div
                        key={ord.id}
                        className="bg-white border border-[#E5DEC9] rounded-lg p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 className="text-base font-bold text-[#143326]">
                              {ord.products?.crop_name} —{" "}
                              <span className="font-mono-num">
                                {ord.product_quantity} {ord.products?.quantity_unit}
                              </span>
                            </h3>
                            <p className="text-xs text-[#4D5E53]">
                              Buyer: {ord.organizations?.organization_name} (
                              {ord.organizations?.authorized_person}) · Phone:{" "}
                              <span className="font-mono-num">
                                {ord.organizations?.profiles?.phone}
                              </span>
                            </p>
                            <p className="text-xs text-[#55665B] mt-1">
                              Total Amount:{" "}
                              <span className="font-mono-num font-semibold text-[#143326]">
                                ₹{Number(ord.total_amount).toLocaleString()}
                              </span>{" "}
                              · Scheduled Date: {ord.collection_date}
                            </p>
                            {ord.transport_notes && (
                              <p className="text-xs text-[#1B4332] mt-1">
                                Buyer Transport Notes: {ord.transport_notes}
                              </p>
                            )}
                          </div>
                        </div>

                        <OrderTimeline status={ord.collection_status} />

                        {ord.collection_status !== "Completed" && (
                          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EFEAE0]">
                            <button
                              type="button"
                              onClick={() => handleFarmerCollectionConfirm(ord.id, "Collected")}
                              className="px-3.5 py-2 text-xs font-semibold border border-[#D8D0BC] bg-[#FAF8F2] rounded-md text-[#143326] cursor-pointer"
                            >
                              Confirm Produce Collected
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFarmerCollectionConfirm(ord.id, "Completed")}
                              className="px-3.5 py-2 text-xs font-semibold bg-[#1B4332] text-white rounded-md cursor-pointer"
                            >
                              Mark Order Completed
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB: PROFILE & FARM & SETTINGS */}
              {activeTab === "profile" && (
                <div className="bg-white border border-[#E5DEC9] rounded-lg p-6 space-y-3 text-sm">
                  <h2 className="text-lg font-bold text-[#143326]">My Profile</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                      <span className="text-xs text-[#55665B] block">Full Name</span>
                      <span className="font-semibold">{profile?.full_name}</span>
                    </div>
                    <div>
                      <span className="text-xs text-[#55665B] block">Mobile Number</span>
                      <span className="font-mono-num font-semibold">{profile?.phone}</span>
                    </div>
                    <div>
                      <span className="text-xs text-[#55665B] block">Registration Method</span>
                      <span className="font-semibold">{profile?.registration_method}</span>
                    </div>
                    <div>
                      <span className="text-xs text-[#55665B] block">Assisted By</span>
                      <span className="font-semibold">{farmer?.assisted_by || "Self"}</span>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "farm" && (
                <div className="bg-white border border-[#E5DEC9] rounded-lg p-6 space-y-3 text-sm">
                  <h2 className="text-lg font-bold text-[#143326]">My Farm</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                      <span className="text-xs text-[#55665B] block">Farm Name</span>
                      <span className="font-semibold">{farmer?.farm_name || "—"}</span>
                    </div>
                    <div>
                      <span className="text-xs text-[#55665B] block">Location</span>
                      <span className="font-semibold">
                        {farmer?.village}, {farmer?.district}, {farmer?.state}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-[#55665B] block">Land Area</span>
                      <span className="font-mono-num font-semibold">
                        {farmer?.land_area} {farmer?.land_unit}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-[#55665B] block">Main Crop & Type</span>
                      <span className="font-semibold">
                        {farmer?.main_crop} · {farmer?.farming_type}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "settings" && (
                <div className="bg-white border border-[#E5DEC9] rounded-lg p-6 space-y-4 text-sm">
                  <h2 className="text-lg font-bold text-[#143326]">Dashboard Language & Preferences</h2>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setLanguage("en")}
                      className={`px-4 py-2 text-xs font-semibold rounded border cursor-pointer ${
                        language === "en"
                          ? "bg-[#143326] text-white border-[#143326]"
                          : "bg-white text-[#143326] border-[#D8D0BC]"
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage("ta")}
                      className={`px-4 py-2 text-xs font-semibold rounded border cursor-pointer ${
                        language === "ta"
                          ? "bg-[#143326] text-white border-[#143326]"
                          : "bg-white text-[#143326] border-[#D8D0BC]"
                      }`}
                    >
                      தமிழ் (Tamil)
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ProductManageCard({
  prod,
  language,
  onUpdate,
  onMarkSold,
  onDelete,
}: {
  prod: any;
  language: string;
  onUpdate: (id: string, qty: number, price: number) => void;
  onMarkSold: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [qty, setQty] = useState(String(prod.available_quantity));
  const [price, setPrice] = useState(String(prod.price_per_unit));

  return (
    <div className="bg-white border border-[#E5DEC9] rounded-lg overflow-hidden flex flex-col">
      <div className="aspect-[4/3] bg-[#EAE4D3]">
        <ResilientImage
          src={prod.image_url}
          alt={prod.crop_name}
          label={prod.crop_name}
          className="w-full h-full object-cover"
        />
      </div>
      <div className="p-4 space-y-3 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-[#55665B]">
              {prod.crop_category} · {prod.availability_status}
            </p>
            <h3 className="text-base font-bold text-[#143326]">
              {prod.crop_name} {prod.crop_variety ? `(${prod.crop_variety})` : ""}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onDelete(prod.id)}
            aria-label="Delete product"
            className="p-1.5 text-[#991B1B] hover:bg-[#FEF2F2] rounded cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <label className="text-[#55665B] block mb-1">Qty ({prod.quantity_unit})</label>
            <input
              type="number"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-[#D8D0BC] rounded bg-[#FAF8F2] font-mono-num"
            />
          </div>
          <div>
            <label className="text-[#55665B] block mb-1">Price ₹/{prod.quantity_unit}</label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-[#D8D0BC] rounded bg-[#FAF8F2] font-mono-num"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => onUpdate(prod.id, Number(qty), Number(price))}
            className="px-3 py-1.5 text-xs font-semibold bg-[#1B4332] text-white rounded cursor-pointer"
          >
            {language === "ta" ? "புதுப்பி" : "Save Update"}
          </button>
          {prod.availability_status !== "Sold" && (
            <button
              type="button"
              onClick={() => onMarkSold(prod.id)}
              className="px-3 py-1.5 text-xs font-semibold border border-[#D8D0BC] rounded text-[#4D5E53] cursor-pointer"
            >
              Mark as Sold
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
