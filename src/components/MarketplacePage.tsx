import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  GitCompare,
  Loader2,
  Search,
  Truck,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { DEMO_PRODUCTS } from "../data/demoData";
import { t } from "../i18n/translations";
import { apiFetch } from "../lib/api";
import { MarketplaceProduct } from "../types";
import { AppView } from "./Navbar";
import { ResilientImage } from "./ResilientImage";

interface MarketplacePageProps {
  liveProducts: MarketplaceProduct[];
  loadingProducts: boolean;
  selectedProduct: MarketplaceProduct | null;
  onSelectProduct: (p: MarketplaceProduct | null) => void;
  onNavigate: (view: AppView) => void;
  onRefreshProducts: () => Promise<void>;
}

export function MarketplacePage({
  liveProducts,
  loadingProducts,
  selectedProduct,
  onSelectProduct,
  onNavigate,
  onRefreshProducts,
}: MarketplacePageProps) {
  const { profile, language, systemStatus } = useAuth();
  const copy = t(language);

  const [showDemoSamples, setShowDemoSamples] = useState(!systemStatus.supabaseConfigured);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [stateFilter, setStateFilter] = useState("All");
  const [districtFilter, setDistrictFilter] = useState("All");
  const [varietyFilter, setVarietyFilter] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minQty, setMinQty] = useState("");

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  // Purchase request form state
  const [reqQty, setReqQty] = useState("");
  const [collectionDate, setCollectionDate] = useState("");
  const [message, setMessage] = useState("");
  const [submittingReq, setSubmittingReq] = useState(false);
  const [reqFeedback, setReqFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const activeCatalog = useMemo(() => {
    if (systemStatus.supabaseConfigured && !showDemoSamples) {
      return liveProducts;
    }
    if (liveProducts.length > 0 && showDemoSamples) {
      return [...liveProducts, ...DEMO_PRODUCTS];
    }
    return showDemoSamples ? DEMO_PRODUCTS : liveProducts;
  }, [liveProducts, showDemoSamples, systemStatus.supabaseConfigured]);

  const states = useMemo(
    () => ["All", ...Array.from(new Set(activeCatalog.map((p) => p.state).filter(Boolean)))],
    [activeCatalog]
  );

  const districts = useMemo(
    () => ["All", ...Array.from(new Set(activeCatalog.map((p) => p.district).filter(Boolean)))],
    [activeCatalog]
  );

  const filteredProducts = useMemo(() => {
    return activeCatalog.filter((p) => {
      if (categoryFilter !== "All" && p.crop_category !== categoryFilter) return false;
      if (stateFilter !== "All" && p.state !== stateFilter) return false;
      if (districtFilter !== "All" && p.district !== districtFilter) return false;
      if (
        varietyFilter.trim() &&
        !(p.crop_variety || "").toLowerCase().includes(varietyFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (maxPrice && !Number.isNaN(Number(maxPrice)) && p.price_per_unit > Number(maxPrice)) {
        return false;
      }
      if (minQty && !Number.isNaN(Number(minQty)) && p.available_quantity < Number(minQty)) {
        return false;
      }
      if (search.trim()) {
        const term = search.trim().toLowerCase();
        const match =
          p.crop_name.toLowerCase().includes(term) ||
          p.crop_category.toLowerCase().includes(term) ||
          (p.crop_variety || "").toLowerCase().includes(term) ||
          p.district.toLowerCase().includes(term) ||
          p.village.toLowerCase().includes(term) ||
          p.farmer_name.toLowerCase().includes(term);
        if (!match) return false;
      }
      return true;
    });
  }, [
    activeCatalog,
    categoryFilter,
    stateFilter,
    districtFilter,
    varietyFilter,
    maxPrice,
    minQty,
    search,
  ]);

  const compareItems = activeCatalog.filter((p) => compareIds.includes(p.id));

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const estimatedTotal = useMemo(() => {
    if (!selectedProduct) return 0;
    const qtyNum = Number(reqQty);
    if (!qtyNum || qtyNum <= 0) return 0;
    return qtyNum * selectedProduct.price_per_unit;
  }, [reqQty, selectedProduct]);

  const handleOpenProduct = (p: MarketplaceProduct) => {
    onSelectProduct(p);
    setReqQty(String(Math.min(500, p.available_quantity)));
    setCollectionDate("");
    setMessage("");
    setReqFeedback(null);
  };

  const handleSubmitPurchaseRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setReqFeedback(null);

    if (selectedProduct.is_demo) {
      setReqFeedback({
        type: "error",
        text: "This is a fictional Demo Sample record. Connect Supabase and register an organization + farmer to submit live purchase requests.",
      });
      return;
    }

    if (!profile || profile.role !== "organization") {
      setReqFeedback({
        type: "error",
        text: "Please sign in as a registered Organization to send a purchase request.",
      });
      return;
    }

    setSubmittingReq(true);
    try {
      await apiFetch("/api/organization/purchase-requests", {
        method: "POST",
        body: JSON.stringify({
          product_id: selectedProduct.id,
          requested_quantity: Number(reqQty),
          collection_date: collectionDate,
          message,
        }),
      });
      setReqFeedback({
        type: "success",
        text: "Purchase request sent to the farmer! Track approval in your Organization Dashboard.",
      });
      await onRefreshProducts();
    } catch (err) {
      setReqFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to submit purchase request.",
      });
    } finally {
      setSubmittingReq(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DEC9] pb-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#143326]">
            {language === "ta" ? "வேளாண் சந்தை" : "Agricultural Marketplace"}
          </h1>
          <p className="text-sm text-[#55665B] mt-1">
            {language === "ta"
              ? "விவசாயிகள் நேரடியாக நிர்ணயித்த விலையில் விளைபொருட்களைத் தேர்ந்தெடுக்கவும்."
              : "Browse direct farmer listings with transparent farmer-determined pricing."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCompare(true)}
              className="px-3.5 py-2 text-xs font-semibold bg-[#8B5E34] text-white rounded-md inline-flex items-center gap-1.5 cursor-pointer"
            >
              <GitCompare className="w-4 h-4" />
              Compare ({compareIds.length})
            </button>
          )}
          <label className="flex items-center gap-2 text-xs text-[#4D5E53] cursor-pointer">
            <input
              type="checkbox"
              checked={showDemoSamples}
              onChange={(e) => setShowDemoSamples(e.target.checked)}
              className="w-4 h-4 accent-[#8B5E34]"
            />
            <span>Include Fictional Demo Samples</span>
          </label>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-[#E5DEC9] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-[#6B7B70] absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search crop, district, village, farmer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
        >
          <option value="All">All Categories</option>
          <option value="Grains & Cereals">Grains & Cereals</option>
          <option value="Oilseeds & Pulses">Oilseeds & Pulses</option>
          <option value="Fruits">Fruits</option>
          <option value="Vegetables">Vegetables</option>
          <option value="Cash Crops">Cash Crops</option>
          <option value="Spices & Coconut">Spices & Coconut</option>
        </select>
        <select
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
        >
          {districts.map((d) => (
            <option key={d} value={d}>
              {d === "All" ? "All Districts" : d}
            </option>
          ))}
        </select>
        <input
          type="number"
          placeholder="Max Price (₹)"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          className="px-3 py-2 text-xs border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
        />
        <input
          type="number"
          placeholder="Min Qty"
          value={minQty}
          onChange={(e) => setMinQty(e.target.value)}
          className="px-3 py-2 text-xs border border-[#D8D0BC] rounded-md bg-[#FAF8F2]"
        />
      </div>

      {/* Secondary Row for State & Variety */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="px-3 py-1.5 border border-[#D8D0BC] rounded bg-white"
        >
          {states.map((s) => (
            <option key={s} value={s}>
              {s === "All" ? "All States" : s}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Filter crop variety (e.g., Ponni)"
          value={varietyFilter}
          onChange={(e) => setVarietyFilter(e.target.value)}
          className="px-3 py-1.5 border border-[#D8D0BC] rounded bg-white w-56"
        />
        <span className="text-[#55665B] font-mono-num">
          {filteredProducts.length} listings shown
        </span>
      </div>

      {/* Product Grid */}
      {loadingProducts ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#1B4332]" />
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white border border-[#E5DEC9] rounded-lg p-12 text-center space-y-2">
          <p className="text-base font-semibold text-[#143326]">No matching farmer listings found</p>
          <p className="text-xs text-[#55665B]">
            Try clearing filters, or register as a farmer to publish real agricultural products.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((p) => {
            const isCompared = compareIds.includes(p.id);
            return (
              <article
                key={p.id}
                className="bg-white border border-[#E5DEC9] rounded-lg overflow-hidden flex flex-col hover:border-[#B9AF95] transition-colors"
              >
                <div className="aspect-[4/3] bg-[#EAE4D3]">
                  <ResilientImage
                    src={p.image_url}
                    alt={`${p.crop_name} from ${p.district}`}
                    label={p.crop_name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#55665B]">
                      {p.crop_category} · {p.availability_status}
                      {p.is_demo && (
                        <>
                          {" "}
                          · <span className="text-[#8B5E34] font-semibold">Fictional Demo</span>
                        </>
                      )}
                    </p>
                    <h2 className="text-lg font-bold text-[#143326]">
                      {p.crop_name} {p.crop_variety ? `(${p.crop_variety})` : ""}
                    </h2>
                    <p className="text-xs text-[#33443A]">
                      Farmer: <strong>{p.farmer_name}</strong> · {p.village}, {p.district}
                    </p>
                    {p.harvest_date && (
                      <p className="text-xs text-[#55665B]">Harvested: {p.harvest_date}</p>
                    )}
                    {p.quality_grade && (
                      <p className="text-xs text-[#4D5E53]">{p.quality_grade}</p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#EFEAE0] space-y-3">
                    <div className="flex items-baseline justify-between">
                      <span className="font-mono-num text-lg font-bold text-[#143326]">
                        ₹{p.price_per_unit}/{p.quantity_unit}
                      </span>
                      <span className="font-mono-num text-xs text-[#55665B]">
                        {p.available_quantity.toLocaleString()} {p.quantity_unit} avail.
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenProduct(p)}
                        className="flex-1 py-2 text-xs font-semibold bg-[#1B4332] text-white rounded-md hover:bg-[#143326] cursor-pointer"
                      >
                        View & Request Purchase
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompare(p.id)}
                        className={`px-3 py-2 text-xs font-semibold rounded-md border cursor-pointer ${
                          isCompared
                            ? "bg-[#8B5E34] text-white border-[#8B5E34]"
                            : "bg-[#FAF8F2] text-[#33443A] border-[#D8D0BC]"
                        }`}
                      >
                        {isCompared ? "Selected" : "Compare"}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Product Details & Purchase Request Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E5DEC9] rounded-lg max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#EFEAE0] pb-4">
              <div>
                <p className="text-xs text-[#55665B]">
                  {selectedProduct.crop_category} · {selectedProduct.district},{" "}
                  {selectedProduct.state}
                  {selectedProduct.is_demo ? " · Fictional Demo Sample" : ""}
                </p>
                <h2 className="font-display text-2xl font-bold text-[#143326]">
                  {selectedProduct.crop_name}
                  {selectedProduct.crop_variety ? ` (${selectedProduct.crop_variety})` : ""}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectProduct(null)}
                className="p-1.5 text-[#55665B] hover:text-[#143326] cursor-pointer"
                aria-label="Close product detail"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="aspect-[4/3] rounded-md overflow-hidden bg-[#EAE4D3]">
                  <ResilientImage
                    src={selectedProduct.image_url}
                    alt={selectedProduct.crop_name}
                    label={selectedProduct.crop_name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="text-xs space-y-1.5 text-[#33443A]">
                  <p>
                    <strong>Farmer:</strong> {selectedProduct.farmer_name} (
                    {selectedProduct.farming_type})
                  </p>
                  <p>
                    <strong>Pickup Location:</strong> {selectedProduct.pickup_location}
                  </p>
                  <p>
                    <strong>Harvest Date:</strong> {selectedProduct.harvest_date || "Recently harvested"}
                  </p>
                  <p>
                    <strong>Quality:</strong> {selectedProduct.quality_grade || "Standard Farm Grade"}
                  </p>
                  <p className="text-[#55665B] pt-1">{selectedProduct.description}</p>
                </div>
              </div>

              <form
                onSubmit={handleSubmitPurchaseRequest}
                className="bg-[#FAF8F2] border border-[#E5DEC9] rounded-lg p-5 space-y-4"
              >
                <h3 className="text-base font-bold text-[#143326]">{copy.requestPurchase}</h3>

                <div className="grid grid-cols-2 gap-3 text-xs bg-white border border-[#E5DEC9] p-3 rounded">
                  <div>
                    <span className="text-[#55665B] block">Farmer Listed Price (Read-Only)</span>
                    <span className="font-mono-num text-base font-bold text-[#143326]">
                      ₹{selectedProduct.price_per_unit}/{selectedProduct.quantity_unit}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#55665B] block">Available Stock</span>
                    <span className="font-mono-num text-base font-bold text-[#143326]">
                      {selectedProduct.available_quantity} {selectedProduct.quantity_unit}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#143326] mb-1">
                    Requested Quantity ({selectedProduct.quantity_unit}) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={selectedProduct.available_quantity}
                    value={reqQty}
                    onChange={(e) => setReqQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded bg-white font-mono-num"
                  />
                </div>

                <div className="p-3 rounded bg-white border border-[#E5DEC9] flex items-center justify-between">
                  <span className="text-xs font-medium text-[#55665B]">Estimated Total Cost</span>
                  <span className="font-mono-num text-lg font-bold text-[#1B4332]">
                    ₹{estimatedTotal.toLocaleString()}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#143326] mb-1">
                    Proposed Collection Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={collectionDate}
                    onChange={(e) => setCollectionDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D8D0BC] rounded bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#143326] mb-1">
                    Message to Farmer
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Mention vehicle type or preferred pickup hours..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#D8D0BC] rounded bg-white"
                  />
                </div>

                <div className="flex items-start gap-2 text-[11px] text-[#4D5E53]">
                  <Truck className="w-4 h-4 text-[#8B5E34] shrink-0 mt-0.5" />
                  <span>
                    After farmer acceptance, your organization arranges its own transport and
                    collects directly from the farm.
                  </span>
                </div>

                {reqFeedback && (
                  <div
                    className={`p-3 rounded text-xs flex items-start gap-2 ${
                      reqFeedback.type === "success"
                        ? "bg-[#F3FBF6] border border-[#BCE3CA] text-[#166534]"
                        : "bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]"
                    }`}
                  >
                    {reqFeedback.type === "success" ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{reqFeedback.text}</span>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {!profile || profile.role !== "organization" ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProduct(null);
                        onNavigate("login");
                      }}
                      className="w-full py-2.5 text-xs font-semibold bg-[#8B5E34] text-white rounded-md cursor-pointer"
                    >
                      Sign in as Organization to Send Request
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={submittingReq}
                      className="w-full py-2.5 text-xs font-semibold bg-[#1B4332] text-white rounded-md hover:bg-[#143326] disabled:opacity-60 cursor-pointer"
                    >
                      {submittingReq ? "Sending Request..." : "Send Purchase Request"}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Compare Drawer Modal */}
      {showCompare && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E5DEC9] rounded-lg max-w-4xl w-full p-6 space-y-4 overflow-x-auto">
            <div className="flex items-center justify-between border-b border-[#EFEAE0] pb-3">
              <h2 className="text-lg font-bold text-[#143326]">Compare Agricultural Listings</h2>
              <button
                type="button"
                onClick={() => setShowCompare(false)}
                className="p-1 text-[#55665B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5DEC9] text-[#55665B]">
                  <th className="py-2 pr-4">Attribute</th>
                  {compareItems.map((item) => (
                    <th key={item.id} className="py-2 px-3 text-[#143326] font-bold">
                      {item.crop_name} ({item.farmer_name})
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                <tr>
                  <td className="py-2 pr-4 font-medium">Price</td>
                  {compareItems.map((i) => (
                    <td key={i.id} className="py-2 px-3 font-mono-num font-bold text-[#1B4332]">
                      ₹{i.price_per_unit}/{i.quantity_unit}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-medium">Available Quantity</td>
                  {compareItems.map((i) => (
                    <td key={i.id} className="py-2 px-3 font-mono-num">
                      {i.available_quantity} {i.quantity_unit}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-medium">Location</td>
                  {compareItems.map((i) => (
                    <td key={i.id} className="py-2 px-3">
                      {i.village}, {i.district}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-medium">Variety</td>
                  {compareItems.map((i) => (
                    <td key={i.id} className="py-2 px-3">
                      {i.crop_variety || "—"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-medium">Quality</td>
                  {compareItems.map((i) => (
                    <td key={i.id} className="py-2 px-3">
                      {i.quality_grade || "Standard"}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
