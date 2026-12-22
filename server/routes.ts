import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";
import { extractAgriculturalVoiceData, transcribeTamilAudio } from "./gemini.ts";
import { getSupabaseAdmin, getSupabaseAuthClient, getSupabaseConfigStatus } from "./supabase.ts";
import {
  contactInquirySchema,
  farmerRegisterSchema,
  loginSchema,
  orderCollectionUpdateSchema,
  organizationRegisterSchema,
  productCreateSchema,
  productUpdateSchema,
  purchaseRequestCreateSchema,
  requirementCreateSchema,
  requirementUpdateSchema,
  voiceExtractSchema,
  voiceTranscribeSchema,
} from "./validation.ts";

interface AuthedRequest extends Request {
  authUser?: {
    id: string;
    email?: string;
    role: "farmer" | "organization" | "admin";
    farmerId?: string;
    organizationId?: string;
  };
}

function normalizePhoneEmail(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return `farmer.${digits}@phone.agribridge.local`;
}

function sendSupabaseMissing(res: Response) {
  const status = getSupabaseConfigStatus();
  return res.status(503).json({
    error: "Supabase is not configured on this server yet.",
    code: "SUPABASE_NOT_CONFIGURED",
    missingVars: status.missingSupabaseVars,
    setupHint:
      "Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in environment secrets and run supabase/migrations/001_agribridge_schema.sql.",
  });
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const status = getSupabaseConfigStatus();
  if (!status.supabaseConfigured) {
    return sendSupabaseMissing(res);
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication token required." });
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return res.status(401).json({ error: "Invalid authentication token." });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: userRes, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userRes?.user) {
      return res.status(401).json({ error: "Session expired or invalid. Please log in again." });
    }

    const { data: profile, error: profErr } = await supabase
      .from("profiles")
      .select("id, email, role, is_active")
      .eq("id", userRes.user.id)
      .single();

    if (profErr || !profile) {
      return res.status(403).json({ error: "User profile record not found." });
    }

    if (!profile.is_active) {
      return res.status(403).json({ error: "This account has been suspended by an administrator." });
    }

    let farmerId: string | undefined;
    let organizationId: string | undefined;

    if (profile.role === "farmer") {
      const { data: farmer } = await supabase
        .from("farmers")
        .select("id")
        .eq("profile_id", profile.id)
        .single();
      farmerId = farmer?.id;
    } else if (profile.role === "organization") {
      const { data: org } = await supabase
        .from("organizations")
        .select("id")
        .eq("profile_id", profile.id)
        .single();
      organizationId = org?.id;
    }

    req.authUser = {
      id: profile.id,
      email: profile.email || userRes.user.email,
      role: profile.role as "farmer" | "organization" | "admin",
      farmerId,
      organizationId,
    };

    next();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Authentication verification failed.";
    return res.status(500).json({ error: msg });
  }
}

function requireRole(...allowed: Array<"farmer" | "organization" | "admin">) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      return res.status(401).json({ error: "Authentication required." });
    }
    if (!allowed.includes(req.authUser.role)) {
      return res.status(403).json({
        error: `Access restricted. This endpoint requires role: ${allowed.join(" or ")}.`,
      });
    }
    next();
  };
}

export function createApiRouter(): Router {
  const router = Router();

  // 1. SYSTEM STATUS
  router.get("/system/status", (_req: Request, res: Response) => {
    const status = getSupabaseConfigStatus();
    res.json({
      geminiConfigured: status.geminiConfigured,
      supabaseConfigured: status.supabaseConfigured,
      missingSupabaseVars: status.missingSupabaseVars,
    });
  });

  // 2. GEMINI AI VOICE TRANSCRIPTION & EXTRACTION
  router.post("/voice/transcribe", async (req: Request, res: Response) => {
    const parsed = voiceTranscribeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Invalid audio payload.",
        details: parsed.error.flatten(),
      });
    }

    try {
      const transcript = await transcribeTamilAudio(
        parsed.data.audioBase64,
        parsed.data.mimeType
      );
      return res.json({ transcript });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Audio transcription failed.";
      return res.status(500).json({ error: msg });
    }
  });

  router.post("/voice/extract", async (req: Request, res: Response) => {
    const parsed = voiceExtractSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Invalid transcript input.",
        details: parsed.error.flatten(),
      });
    }

    try {
      const extracted = await extractAgriculturalVoiceData(
        parsed.data.transcript,
        parsed.data.mode
      );

      // Optionally record metadata in voice_registration_sessions if Supabase is configured
      const status = getSupabaseConfigStatus();
      if (status.supabaseConfigured) {
        const authHeader = req.headers.authorization;
        let profileId: string | null = null;
        if (authHeader?.startsWith("Bearer ")) {
          const supabase = getSupabaseAdmin();
          const { data } = await supabase.auth.getUser(authHeader.slice(7).trim());
          profileId = data?.user?.id ?? null;
        }
        const supabase = getSupabaseAdmin();
        await supabase.from("voice_registration_sessions").insert({
          profile_id: profileId,
          language: "ta-IN",
          session_type: parsed.data.mode,
          transcript: parsed.data.transcript,
          extracted_json: extracted,
          confirmed: false,
          assisted_mode: parsed.data.assisted_mode,
        });
      }

      return res.json({ extracted });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Structured extraction failed.";
      return res.status(500).json({ error: msg });
    }
  });

  // 3. AUTHENTICATION & REGISTRATION
  router.post("/auth/register/farmer", async (req: Request, res: Response) => {
    if (!getSupabaseConfigStatus().supabaseConfigured) {
      return sendSupabaseMissing(res);
    }

    const parsed = farmerRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Please verify all required farmer registration fields.",
        details: parsed.error.flatten(),
      });
    }

    const data = parsed.data;
    const authEmail = data.email && data.email.length > 0 ? data.email : normalizePhoneEmail(data.phone);
    const supabaseAdmin = getSupabaseAdmin();
    const supabaseAuth = getSupabaseAuthClient();

    try {
      const { data: createdAuth, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: authEmail,
        password: data.password,
        email_confirm: true,
        user_metadata: {
          full_name: data.full_name,
          role: "farmer",
          phone: data.phone,
        },
      });

      if (createErr || !createdAuth.user) {
        return res.status(400).json({
          error: createErr?.message || "Failed to register farmer account.",
        });
      }

      const userId = createdAuth.user.id;

      const { error: profErr } = await supabaseAdmin.from("profiles").insert({
        id: userId,
        full_name: data.full_name,
        email: data.email || null,
        phone: data.phone,
        role: "farmer",
        registration_method: data.registration_method,
      });

      if (profErr) {
        await supabaseAdmin.auth.admin.deleteUser(userId);
        return res.status(400).json({ error: profErr.message });
      }

      const { data: farmerRow, error: farmerErr } = await supabaseAdmin
        .from("farmers")
        .insert({
          profile_id: userId,
          farm_name: data.farm_name || null,
          state: data.state,
          district: data.district,
          village: data.village,
          farm_address: data.farm_address,
          land_area: data.land_area,
          land_unit: data.land_unit,
          main_crop: data.main_crop,
          farming_type: data.farming_type,
          assisted_by: data.assisted_by || null,
          consent_recorded: data.consent_recorded,
        })
        .select()
        .single();

      if (farmerErr || !farmerRow) {
        await supabaseAdmin.auth.admin.deleteUser(userId);
        return res.status(400).json({ error: farmerErr?.message || "Failed to save farm profile." });
      }

      if (data.initial_product) {
        await supabaseAdmin.from("products").insert({
          farmer_id: farmerRow.id,
          crop_name: data.initial_product.crop_name,
          crop_category: data.initial_product.crop_category,
          crop_variety: data.initial_product.crop_variety || null,
          available_quantity: data.initial_product.available_quantity,
          quantity_unit: data.initial_product.quantity_unit,
          price_per_unit: data.initial_product.price_per_unit,
          pickup_location: data.initial_product.pickup_location,
          availability_status: "Available",
        });
      }

      const { data: signInData } = await supabaseAuth.auth.signInWithPassword({
        email: authEmail,
        password: data.password,
      });

      return res.status(201).json({
        message: "Farmer registered successfully.",
        accessToken: signInData?.session?.access_token ?? null,
        role: "farmer",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Farmer registration failed.";
      return res.status(500).json({ error: msg });
    }
  });

  router.post("/auth/register/organization", async (req: Request, res: Response) => {
    if (!getSupabaseConfigStatus().supabaseConfigured) {
      return sendSupabaseMissing(res);
    }

    const parsed = organizationRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Please verify all required organization registration fields.",
        details: parsed.error.flatten(),
      });
    }

    const data = parsed.data;
    const supabaseAdmin = getSupabaseAdmin();
    const supabaseAuth = getSupabaseAuthClient();

    try {
      const { data: createdAuth, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: data.email,
        password: data.password,
        email_confirm: true,
        user_metadata: {
          full_name: data.authorized_person,
          role: "organization",
          organization_name: data.organization_name,
        },
      });

      if (createErr || !createdAuth.user) {
        return res.status(400).json({
          error: createErr?.message || "Failed to create organization account.",
        });
      }

      const userId = createdAuth.user.id;

      const { error: profErr } = await supabaseAdmin.from("profiles").insert({
        id: userId,
        full_name: data.authorized_person,
        email: data.email,
        phone: data.phone,
        role: "organization",
        registration_method: "normal",
      });

      if (profErr) {
        await supabaseAdmin.auth.admin.deleteUser(userId);
        return res.status(400).json({ error: profErr.message });
      }

      const { error: orgErr } = await supabaseAdmin.from("organizations").insert({
        profile_id: userId,
        organization_name: data.organization_name,
        organization_type: data.organization_type,
        authorized_person: data.authorized_person,
        registration_number: data.registration_number || null,
        description: data.description || null,
        state: data.state,
        district: data.district,
        office_address: data.office_address,
      });

      if (orgErr) {
        await supabaseAdmin.auth.admin.deleteUser(userId);
        return res.status(400).json({ error: orgErr.message });
      }

      const { data: signInData } = await supabaseAuth.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });

      return res.status(201).json({
        message: "Organization registered successfully.",
        accessToken: signInData?.session?.access_token ?? null,
        role: "organization",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Organization registration failed.";
      return res.status(500).json({ error: msg });
    }
  });

  router.post("/auth/login", async (req: Request, res: Response) => {
    if (!getSupabaseConfigStatus().supabaseConfigured) {
      return sendSupabaseMissing(res);
    }

    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Please provide valid login credentials." });
    }

    const { identifier, password } = parsed.data;
    const loginEmail = identifier.includes("@") ? identifier : normalizePhoneEmail(identifier);

    try {
      const supabaseAuth = getSupabaseAuthClient();
      const supabaseAdmin = getSupabaseAdmin();

      const { data: authData, error: authErr } = await supabaseAuth.auth.signInWithPassword({
        email: loginEmail,
        password,
      });

      if (authErr || !authData.session || !authData.user) {
        return res.status(401).json({ error: authErr?.message || "Invalid email/phone or password." });
      }

      const { data: profile, error: profErr } = await supabaseAdmin
        .from("profiles")
        .select("*")
        .eq("id", authData.user.id)
        .single();

      if (profErr || !profile) {
        return res.status(404).json({ error: "User profile not found." });
      }

      if (!profile.is_active) {
        return res.status(403).json({ error: "Account is currently inactive. Contact support." });
      }

      let farmer = null;
      let organization = null;

      if (profile.role === "farmer") {
        const { data } = await supabaseAdmin
          .from("farmers")
          .select("*")
          .eq("profile_id", profile.id)
          .single();
        farmer = data;
      } else if (profile.role === "organization") {
        const { data } = await supabaseAdmin
          .from("organizations")
          .select("*")
          .eq("profile_id", profile.id)
          .single();
        organization = data;
      }

      return res.json({
        accessToken: authData.session.access_token,
        profile,
        farmer,
        organization,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Login failed.";
      return res.status(500).json({ error: msg });
    }
  });

  router.get("/auth/me", requireAuth, async (req: AuthedRequest, res: Response) => {
    const supabase = getSupabaseAdmin();
    const userId = req.authUser!.id;

    const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).single();
    let farmer = null;
    let organization = null;

    if (profile?.role === "farmer") {
      const { data } = await supabase.from("farmers").select("*").eq("profile_id", userId).single();
      farmer = data;
    } else if (profile?.role === "organization") {
      const { data } = await supabase
        .from("organizations")
        .select("*")
        .eq("profile_id", userId)
        .single();
      organization = data;
    }

    res.json({ profile, farmer, organization });
  });

  // Secure admin verification (never allows public role selection)
  router.post("/admin/verify-allowlist", requireAuth, async (req: AuthedRequest, res: Response) => {
    const allowlist = (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const userEmail = (req.authUser?.email || "").toLowerCase();
    if (!userEmail || !allowlist.includes(userEmail)) {
      return res.status(403).json({
        error: "Your account is not provisioned in ADMIN_EMAILS.",
      });
    }

    const supabase = getSupabaseAdmin();
    await supabase.from("profiles").update({ role: "admin" }).eq("id", req.authUser!.id);
    return res.json({ message: "Admin access verified.", role: "admin" });
  });

  // 4. PUBLIC MARKETPLACE (Never exposes farmer PII phone/email/address publicly)
  router.get("/marketplace/products", async (req: Request, res: Response) => {
    if (!getSupabaseConfigStatus().supabaseConfigured) {
      return res.json({
        supabaseConfigured: false,
        products: [],
      });
    }

    try {
      const supabase = getSupabaseAdmin();
      const { q, category, state, district, variety, minPrice, maxPrice, minQty } = req.query;

      let query = supabase
        .from("products")
        .select(
          `
          id,
          farmer_id,
          crop_name,
          crop_category,
          crop_variety,
          available_quantity,
          quantity_unit,
          price_per_unit,
          harvest_date,
          quality_grade,
          description,
          image_url,
          pickup_location,
          availability_status,
          created_at,
          farmers (
            id,
            farm_name,
            state,
            district,
            village,
            farming_type,
            profiles (
              full_name
            )
          )
        `
        )
        .neq("availability_status", "Paused")
        .order("created_at", { ascending: false });

      if (category && typeof category === "string" && category !== "All") {
        query = query.eq("crop_category", category);
      }
      if (minPrice && !Number.isNaN(Number(minPrice))) {
        query = query.gte("price_per_unit", Number(minPrice));
      }
      if (maxPrice && !Number.isNaN(Number(maxPrice))) {
        query = query.lte("price_per_unit", Number(maxPrice));
      }
      if (minQty && !Number.isNaN(Number(minQty))) {
        query = query.gte("available_quantity", Number(minQty));
      }

      const { data, error } = await query;
      if (error) {
        return res.status(500).json({ error: error.message });
      }

      let results = (data || []).map((item: any) => ({
        id: item.id,
        farmer_id: item.farmer_id,
        farmer_name: item.farmers?.profiles?.full_name || "Registered Farmer",
        farm_name: item.farmers?.farm_name || null,
        state: item.farmers?.state || "",
        district: item.farmers?.district || "",
        village: item.farmers?.village || "",
        farming_type: item.farmers?.farming_type || "Conventional",
        crop_name: item.crop_name,
        crop_category: item.crop_category,
        crop_variety: item.crop_variety,
        available_quantity: Number(item.available_quantity),
        quantity_unit: item.quantity_unit,
        price_per_unit: Number(item.price_per_unit),
        harvest_date: item.harvest_date,
        quality_grade: item.quality_grade,
        description: item.description,
        image_url: item.image_url,
        pickup_location: item.pickup_location,
        availability_status: item.availability_status,
        created_at: item.created_at,
        is_demo: false,
      }));

      if (typeof q === "string" && q.trim()) {
        const term = q.trim().toLowerCase();
        results = results.filter(
          (p) =>
            p.crop_name.toLowerCase().includes(term) ||
            p.crop_category.toLowerCase().includes(term) ||
            (p.crop_variety || "").toLowerCase().includes(term) ||
            p.district.toLowerCase().includes(term) ||
            p.village.toLowerCase().includes(term) ||
            p.farmer_name.toLowerCase().includes(term)
        );
      }
      if (typeof state === "string" && state && state !== "All") {
        results = results.filter((p) => p.state.toLowerCase() === state.toLowerCase());
      }
      if (typeof district === "string" && district && district !== "All") {
        results = results.filter((p) => p.district.toLowerCase() === district.toLowerCase());
      }
      if (typeof variety === "string" && variety.trim()) {
        const v = variety.trim().toLowerCase();
        results = results.filter((p) => (p.crop_variety || "").toLowerCase().includes(v));
      }

      return res.json({ supabaseConfigured: true, products: results });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load marketplace products.";
      return res.status(500).json({ error: msg });
    }
  });

  router.get("/marketplace/requirements", async (_req: Request, res: Response) => {
    if (!getSupabaseConfigStatus().supabaseConfigured) {
      return res.json({ supabaseConfigured: false, requirements: [] });
    }

    try {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from("organization_requirements")
        .select(
          `
          *,
          organizations (
            organization_name,
            organization_type,
            district,
            state
          )
        `
        )
        .eq("status", "Open")
        .order("created_at", { ascending: false });

      if (error) return res.status(500).json({ error: error.message });
      return res.json({ supabaseConfigured: true, requirements: data || [] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load requirements.";
      return res.status(500).json({ error: msg });
    }
  });

  // 5. FARMER DASHBOARD & CRUD
  router.get(
    "/farmer/dashboard",
    requireAuth,
    requireRole("farmer"),
    async (req: AuthedRequest, res: Response) => {
      const supabase = getSupabaseAdmin();
      const farmerId = req.authUser!.farmerId;
      if (!farmerId) {
        return res.status(404).json({ error: "Farmer record not found." });
      }

      const [productsRes, requestsRes, ordersRes, reqMatchesRes] = await Promise.all([
        supabase
          .from("products")
          .select("*")
          .eq("farmer_id", farmerId)
          .order("created_at", { ascending: false }),
        supabase
          .from("purchase_requests")
          .select(
            `
            *,
            products (crop_name, quantity_unit, price_per_unit),
            organizations (
              organization_name,
              organization_type,
              authorized_person,
              district,
              state,
              profiles (phone, email)
            )
          `
          )
          .eq("farmer_id", farmerId)
          .order("created_at", { ascending: false }),
        supabase
          .from("orders")
          .select(
            `
            *,
            products (crop_name, quantity_unit),
            organizations (
              organization_name,
              organization_type,
              authorized_person,
              district,
              state,
              office_address,
              profiles (phone, email)
            )
          `
          )
          .eq("farmer_id", farmerId)
          .order("created_at", { ascending: false }),
        supabase
          .from("organization_requirements")
          .select(
            `
            *,
            organizations (organization_name, organization_type, district, state)
          `
          )
          .eq("status", "Open")
          .order("created_at", { ascending: false })
          .limit(8),
      ]);

      const products = productsRes.data || [];
      const requests = requestsRes.data || [];
      const orders = ordersRes.data || [];

      const totalQuantity = products.reduce(
        (sum: number, p: any) => sum + Number(p.available_quantity || 0),
        0
      );

      res.json({
        summary: {
          totalProducts: products.length,
          totalAvailableQuantity: totalQuantity,
          newPurchaseRequests: requests.filter((r: any) => r.request_status === "Request Sent").length,
          acceptedRequests: requests.filter((r: any) => r.request_status === "Accepted").length,
          completedOrders: orders.filter((o: any) => o.collection_status === "Completed").length,
        },
        products,
        purchaseRequests: requests,
        orders,
        openRequirements: reqMatchesRes.data || [],
      });
    }
  );

  router.post(
    "/farmer/products",
    requireAuth,
    requireRole("farmer"),
    async (req: AuthedRequest, res: Response) => {
      const parsed = productCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid product details.", details: parsed.error.flatten() });
      }

      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from("products")
        .insert({
          ...parsed.data,
          farmer_id: req.authUser!.farmerId,
          crop_variety: parsed.data.crop_variety || null,
          harvest_date: parsed.data.harvest_date || null,
          quality_grade: parsed.data.quality_grade || null,
          description: parsed.data.description || null,
          image_url: parsed.data.image_url || null,
        })
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.status(201).json({ product: data });
    }
  );

  router.patch(
    "/farmer/products/:id",
    requireAuth,
    requireRole("farmer"),
    async (req: AuthedRequest, res: Response) => {
      const parsed = productUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid product update payload." });
      }

      const supabase = getSupabaseAdmin();
      const { data: existing } = await supabase
        .from("products")
        .select("id, farmer_id")
        .eq("id", req.params.id)
        .single();

      if (!existing || existing.farmer_id !== req.authUser!.farmerId) {
        return res.status(403).json({ error: "You can only update your own products." });
      }

      const { data, error } = await supabase
        .from("products")
        .update(parsed.data)
        .eq("id", req.params.id)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ product: data });
    }
  );

  router.delete(
    "/farmer/products/:id",
    requireAuth,
    requireRole("farmer"),
    async (req: AuthedRequest, res: Response) => {
      const supabase = getSupabaseAdmin();
      const { data: existing } = await supabase
        .from("products")
        .select("id, farmer_id")
        .eq("id", req.params.id)
        .single();

      if (!existing || existing.farmer_id !== req.authUser!.farmerId) {
        return res.status(403).json({ error: "You can only delete your own products." });
      }

      const { error } = await supabase.from("products").delete().eq("id", req.params.id);
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ deleted: true });
    }
  );

  router.post(
    "/farmer/upload-image",
    requireAuth,
    requireRole("farmer"),
    async (req: AuthedRequest, res: Response) => {
      const { base64Data, mimeType } = req.body as { base64Data?: string; mimeType?: string };
      const allowedTypes: Record<string, string> = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
      };

      if (!base64Data || !mimeType || !allowedTypes[mimeType]) {
        return res.status(400).json({ error: "Only JPEG, PNG, and WEBP product images are supported." });
      }

      const buffer = Buffer.from(base64Data, "base64");
      if (buffer.byteLength > 3 * 1024 * 1024) {
        return res.status(400).json({ error: "Image must be smaller than 3 MB." });
      }

      const supabase = getSupabaseAdmin();
      const filePath = `${req.authUser!.farmerId}/${randomUUID()}.${allowedTypes[mimeType]}`;

      const { error: uploadErr } = await supabase.storage
        .from("product-images")
        .upload(filePath, buffer, {
          contentType: mimeType,
          upsert: false,
        });

      if (uploadErr) {
        return res.status(500).json({ error: uploadErr.message });
      }

      const { data: publicUrlData } = supabase.storage
        .from("product-images")
        .getPublicUrl(filePath);

      return res.json({ imageUrl: publicUrlData.publicUrl });
    }
  );

  router.post(
    "/farmer/requests/:id/accept",
    requireAuth,
    requireRole("farmer"),
    async (req: AuthedRequest, res: Response) => {
      const supabase = getSupabaseAdmin();
      const { data: order, error } = await supabase.rpc("accept_purchase_request", {
        p_request_id: req.params.id,
        p_farmer_profile_id: req.authUser!.id,
      });

      if (error) {
        return res.status(400).json({ error: error.message });
      }
      return res.json({ message: "Purchase request accepted and order created.", order });
    }
  );

  router.post(
    "/farmer/requests/:id/reject",
    requireAuth,
    requireRole("farmer"),
    async (req: AuthedRequest, res: Response) => {
      const supabase = getSupabaseAdmin();
      const { data: reqRow } = await supabase
        .from("purchase_requests")
        .select("id, farmer_id, request_status")
        .eq("id", req.params.id)
        .single();

      if (!reqRow || reqRow.farmer_id !== req.authUser!.farmerId) {
        return res.status(403).json({ error: "Unauthorized request action." });
      }
      if (reqRow.request_status !== "Request Sent") {
        return res.status(400).json({ error: "Only pending requests can be rejected." });
      }

      const { data, error } = await supabase
        .from("purchase_requests")
        .update({ request_status: "Rejected" })
        .eq("id", req.params.id)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ request: data });
    }
  );

  router.patch(
    "/farmer/orders/:id/collection",
    requireAuth,
    requireRole("farmer"),
    async (req: AuthedRequest, res: Response) => {
      const parsed = orderCollectionUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid collection status update." });
      }

      const supabase = getSupabaseAdmin();
      const { data: order } = await supabase
        .from("orders")
        .select("id, farmer_id")
        .eq("id", req.params.id)
        .single();

      if (!order || order.farmer_id !== req.authUser!.farmerId) {
        return res.status(403).json({ error: "Unauthorized order update." });
      }

      const { data, error } = await supabase
        .from("orders")
        .update({
          collection_status: parsed.data.collection_status,
          farmer_confirmed_collection:
            parsed.data.confirm_collection ??
            (parsed.data.collection_status === "Collected" ||
              parsed.data.collection_status === "Completed"),
          updated_at: new Date().toISOString(),
        })
        .eq("id", req.params.id)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ order: data });
    }
  );

  // 6. ORGANIZATION DASHBOARD, REQUIREMENTS & PURCHASE REQUESTS
  router.get(
    "/organization/dashboard",
    requireAuth,
    requireRole("organization"),
    async (req: AuthedRequest, res: Response) => {
      const supabase = getSupabaseAdmin();
      const orgId = req.authUser!.organizationId;
      if (!orgId) {
        return res.status(404).json({ error: "Organization record not found." });
      }

      const [reqsRes, sentRes, ordersRes, availCountRes] = await Promise.all([
        supabase
          .from("organization_requirements")
          .select("*")
          .eq("organization_id", orgId)
          .order("created_at", { ascending: false }),
        supabase
          .from("purchase_requests")
          .select(
            `
            *,
            products (crop_name, crop_variety, quantity_unit, pickup_location),
            farmers (
              farm_name,
              district,
              village,
              state,
              farm_address,
              profiles (full_name, phone, email)
            )
          `
          )
          .eq("organization_id", orgId)
          .order("created_at", { ascending: false }),
        supabase
          .from("orders")
          .select(
            `
            *,
            products (crop_name, crop_variety, quantity_unit, pickup_location),
            farmers (
              farm_name,
              district,
              village,
              state,
              farm_address,
              profiles (full_name, phone, email)
            )
          `
          )
          .eq("organization_id", orgId)
          .order("created_at", { ascending: false }),
        supabase
          .from("products")
          .select("id", { count: "exact", head: true })
          .eq("availability_status", "Available"),
      ]);

      // Strip private farmer phone/email/farm_address on unaccepted purchase requests!
      const sanitizedRequests = (sentRes.data || []).map((r: any) => {
        if (r.request_status !== "Accepted" && r.farmers) {
          return {
            ...r,
            farmers: {
              ...r.farmers,
              farm_address: "Shared after farmer acceptance",
              profiles: {
                full_name: r.farmers.profiles?.full_name,
                phone: null,
                email: null,
              },
            },
          };
        }
        return r;
      });

      const requirements = reqsRes.data || [];
      const orders = ordersRes.data || [];

      res.json({
        summary: {
          totalRequirements: requirements.length,
          availableFarmerProducts: availCountRes.count ?? 0,
          requestsSent: sanitizedRequests.length,
          acceptedPurchases: sanitizedRequests.filter((r: any) => r.request_status === "Accepted").length,
          completedOrders: orders.filter((o: any) => o.collection_status === "Completed").length,
        },
        requirements,
        purchaseRequests: sanitizedRequests,
        orders,
      });
    }
  );

  router.post(
    "/organization/requirements",
    requireAuth,
    requireRole("organization"),
    async (req: AuthedRequest, res: Response) => {
      const parsed = requirementCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid requirement fields.", details: parsed.error.flatten() });
      }

      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from("organization_requirements")
        .insert({
          ...parsed.data,
          organization_id: req.authUser!.organizationId,
          required_date: parsed.data.required_date || null,
          quality_requirements: parsed.data.quality_requirements || null,
          description: parsed.data.description || null,
        })
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.status(201).json({ requirement: data });
    }
  );

  router.patch(
    "/organization/requirements/:id",
    requireAuth,
    requireRole("organization"),
    async (req: AuthedRequest, res: Response) => {
      const parsed = requirementUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid requirement update." });
      }

      const supabase = getSupabaseAdmin();
      const { data: existing } = await supabase
        .from("organization_requirements")
        .select("id, organization_id")
        .eq("id", req.params.id)
        .single();

      if (!existing || existing.organization_id !== req.authUser!.organizationId) {
        return res.status(403).json({ error: "Unauthorized requirement update." });
      }

      const { data, error } = await supabase
        .from("organization_requirements")
        .update(parsed.data)
        .eq("id", req.params.id)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ requirement: data });
    }
  );

  router.delete(
    "/organization/requirements/:id",
    requireAuth,
    requireRole("organization"),
    async (req: AuthedRequest, res: Response) => {
      const supabase = getSupabaseAdmin();
      const { data: existing } = await supabase
        .from("organization_requirements")
        .select("id, organization_id")
        .eq("id", req.params.id)
        .single();

      if (!existing || existing.organization_id !== req.authUser!.organizationId) {
        return res.status(403).json({ error: "Unauthorized requirement deletion." });
      }

      const { error } = await supabase
        .from("organization_requirements")
        .delete()
        .eq("id", req.params.id);

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ deleted: true });
    }
  );

  router.post(
    "/organization/purchase-requests",
    requireAuth,
    requireRole("organization"),
    async (req: AuthedRequest, res: Response) => {
      const parsed = purchaseRequestCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid purchase request details.", details: parsed.error.flatten() });
      }

      const supabase = getSupabaseAdmin();
      const { data: product, error: prodErr } = await supabase
        .from("products")
        .select("*")
        .eq("id", parsed.data.product_id)
        .single();

      if (prodErr || !product) {
        return res.status(404).json({ error: "Selected agricultural product not found." });
      }

      if (product.availability_status === "Sold" || product.availability_status === "Paused") {
        return res.status(400).json({ error: "This product is no longer available for purchase." });
      }

      if (parsed.data.requested_quantity > Number(product.available_quantity)) {
        return res.status(400).json({
          error: `Requested quantity (${parsed.data.requested_quantity}) exceeds available stock (${product.available_quantity} ${product.quantity_unit}).`,
        });
      }

      // Server-enforced farmer price: never modify or override farmer's listed price
      const agreedUnitPrice = Number(product.price_per_unit);
      const estimatedTotal = Number((parsed.data.requested_quantity * agreedUnitPrice).toFixed(2));

      const { data: createdReq, error: reqErr } = await supabase
        .from("purchase_requests")
        .insert({
          product_id: product.id,
          farmer_id: product.farmer_id,
          organization_id: req.authUser!.organizationId,
          requested_quantity: parsed.data.requested_quantity,
          agreed_unit_price: agreedUnitPrice,
          estimated_total: estimatedTotal,
          collection_date: parsed.data.collection_date,
          message: parsed.data.message || null,
          request_status: "Request Sent",
        })
        .select()
        .single();

      if (reqErr) return res.status(400).json({ error: reqErr.message });
      return res.status(201).json({ purchaseRequest: createdReq });
    }
  );

  router.patch(
    "/organization/orders/:id/collection",
    requireAuth,
    requireRole("organization"),
    async (req: AuthedRequest, res: Response) => {
      const parsed = orderCollectionUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid collection update." });
      }

      const supabase = getSupabaseAdmin();
      const { data: order } = await supabase
        .from("orders")
        .select("id, organization_id")
        .eq("id", req.params.id)
        .single();

      if (!order || order.organization_id !== req.authUser!.organizationId) {
        return res.status(403).json({ error: "Unauthorized order update." });
      }

      const { data, error } = await supabase
        .from("orders")
        .update({
          collection_status: parsed.data.collection_status,
          transport_notes: parsed.data.transport_notes || null,
          org_confirmed_collection:
            parsed.data.confirm_collection ??
            (parsed.data.collection_status === "Collected" ||
              parsed.data.collection_status === "Completed"),
          updated_at: new Date().toISOString(),
        })
        .eq("id", req.params.id)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ order: data });
    }
  );

  // 7. ADMIN DASHBOARD
  router.get(
    "/admin/overview",
    requireAuth,
    requireRole("admin"),
    async (_req: AuthedRequest, res: Response) => {
      const supabase = getSupabaseAdmin();

      const [farmersRes, orgsRes, productsRes, requestsRes, ordersRes] = await Promise.all([
        supabase
          .from("farmers")
          .select("*, profiles(id, full_name, phone, email, is_active, registration_method, created_at)")
          .order("created_at", { ascending: false }),
        supabase
          .from("organizations")
          .select("*, profiles(id, full_name, phone, email, is_active, created_at)")
          .order("created_at", { ascending: false }),
        supabase
          .from("products")
          .select("*, farmers(district, village, profiles(full_name))")
          .order("created_at", { ascending: false }),
        supabase
          .from("purchase_requests")
          .select("*, products(crop_name, quantity_unit), farmers(profiles(full_name)), organizations(organization_name)")
          .order("created_at", { ascending: false }),
        supabase
          .from("orders")
          .select("*, products(crop_name, quantity_unit), farmers(profiles(full_name)), organizations(organization_name)")
          .order("created_at", { ascending: false }),
      ]);

      const farmers = farmersRes.data || [];
      const organizations = orgsRes.data || [];
      const products = productsRes.data || [];
      const requests = requestsRes.data || [];
      const orders = ordersRes.data || [];

      res.json({
        summary: {
          totalFarmers: farmers.length,
          totalOrganizations: organizations.length,
          totalProducts: products.length,
          totalPurchaseRequests: requests.length,
          completedOrders: orders.filter((o: any) => o.collection_status === "Completed").length,
        },
        farmers,
        organizations,
        products,
        purchaseRequests: requests,
        orders,
      });
    }
  );

  router.patch(
    "/admin/profiles/:id/status",
    requireAuth,
    requireRole("admin"),
    async (req: AuthedRequest, res: Response) => {
      const { is_active } = req.body as { is_active?: boolean };
      if (typeof is_active !== "boolean") {
        return res.status(400).json({ error: "is_active boolean required." });
      }

      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from("profiles")
        .update({ is_active })
        .eq("id", req.params.id)
        .select()
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ profile: data });
    }
  );

  router.delete(
    "/admin/products/:id",
    requireAuth,
    requireRole("admin"),
    async (req: AuthedRequest, res: Response) => {
      const supabase = getSupabaseAdmin();
      const { error } = await supabase.from("products").delete().eq("id", req.params.id);
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ deleted: true });
    }
  );

  // 8. CONTACT FORM
  router.post("/contact", (req: Request, res: Response) => {
    const parsed = contactInquirySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Please fill all contact form fields validly." });
    }
    return res.json({
      received: true,
      message: "Thank you for contacting AgriBridge. Our regional onboarding team will respond shortly.",
    });
  });

  return router;
}
