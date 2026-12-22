import { z } from "zod";

export const quantityUnits = ["Kg", "Quintal", "Ton", "Bags"] as const;
export const cropCategories = [
  "Grains & Cereals",
  "Oilseeds & Pulses",
  "Fruits",
  "Vegetables",
  "Cash Crops",
  "Spices & Coconut",
] as const;

export const farmerRegisterSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().optional().or(z.literal("")),
  password: z.string().min(6).max(128),
  state: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  village: z.string().trim().min(2).max(80),
  farm_address: z.string().trim().min(4).max(300),
  farm_name: z.string().trim().max(120).optional().or(z.literal("")),
  land_area: z.coerce.number().positive().max(100000),
  land_unit: z.enum(["Acres", "Hectares", "Cents"]),
  main_crop: z.string().trim().min(2).max(80),
  farming_type: z.enum(["Conventional", "Organic", "Natural Farming", "Mixed"]),
  registration_method: z.enum(["normal", "tamil_voice", "assisted"]).default("normal"),
  assisted_by: z.string().trim().max(120).optional().or(z.literal("")),
  consent_recorded: z.boolean().refine((v) => v === true, {
    message: "Farmer consent is required before registration.",
  }),
  initial_product: z
    .object({
      crop_name: z.string().trim().min(2).max(80),
      crop_category: z.enum(cropCategories).default("Grains & Cereals"),
      crop_variety: z.string().trim().max(80).optional().or(z.literal("")),
      available_quantity: z.coerce.number().positive(),
      quantity_unit: z.enum(quantityUnits).default("Kg"),
      price_per_unit: z.coerce.number().positive(),
      pickup_location: z.string().trim().min(2).max(200),
    })
    .optional(),
});

export const organizationRegisterSchema = z.object({
  organization_name: z.string().trim().min(2).max(160),
  organization_type: z.enum([
    "Wholesaler",
    "Rice Mill",
    "Food Processing Company",
    "Supermarket",
    "Agricultural Trading Company",
    "Other",
  ]),
  authorized_person: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8).max(20),
  password: z.string().min(6).max(128),
  state: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  office_address: z.string().trim().min(4).max(300),
  registration_number: z.string().trim().max(80).optional().or(z.literal("")),
  description: z.string().trim().max(600).optional().or(z.literal("")),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3),
  password: z.string().min(6),
});

export const productCreateSchema = z.object({
  crop_name: z.string().trim().min(2).max(80),
  crop_category: z.enum(cropCategories),
  crop_variety: z.string().trim().max(80).optional().or(z.literal("")),
  available_quantity: z.coerce.number().min(0),
  quantity_unit: z.enum(quantityUnits),
  price_per_unit: z.coerce.number().positive(),
  harvest_date: z.string().trim().optional().or(z.literal("")),
  quality_grade: z.string().trim().max(80).optional().or(z.literal("")),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  image_url: z.string().trim().max(500).optional().or(z.literal("")),
  pickup_location: z.string().trim().min(2).max(200),
  availability_status: z.enum(["Available", "Low Stock", "Sold", "Paused"]).default("Available"),
});

export const productUpdateSchema = productCreateSchema.partial();

export const requirementCreateSchema = z.object({
  crop_name: z.string().trim().min(2).max(80),
  crop_category: z.enum(cropCategories),
  required_quantity: z.coerce.number().positive(),
  quantity_unit: z.enum(quantityUnits),
  maximum_budget: z.coerce.number().positive().optional().nullable(),
  preferred_state: z.string().trim().min(2).max(80),
  preferred_district: z.string().trim().min(2).max(80),
  required_date: z.string().trim().optional().or(z.literal("")),
  quality_requirements: z.string().trim().max(240).optional().or(z.literal("")),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const requirementUpdateSchema = requirementCreateSchema.partial().extend({
  status: z.enum(["Open", "Fulfilled", "Closed"]).optional(),
});

export const purchaseRequestCreateSchema = z.object({
  product_id: z.string().uuid(),
  requested_quantity: z.coerce.number().positive(),
  collection_date: z.string().trim().min(4),
  message: z.string().trim().max(600).optional().or(z.literal("")),
});

export const orderCollectionUpdateSchema = z.object({
  collection_status: z.enum(["Accepted", "Collection Scheduled", "Collected", "Completed", "Cancelled"]),
  transport_notes: z.string().trim().max(400).optional().or(z.literal("")),
  confirm_collection: z.boolean().optional(),
});

export const voiceExtractSchema = z.object({
  transcript: z.string().trim().min(2).max(3000),
  mode: z.enum(["registration", "product_listing"]).default("registration"),
  assisted_mode: z.boolean().optional().default(false),
});

export const voiceTranscribeSchema = z.object({
  audioBase64: z.string().min(20).max(8_000_000),
  mimeType: z.enum([
    "audio/webm",
    "audio/mp3",
    "audio/mpeg",
    "audio/wav",
    "audio/ogg",
    "audio/mp4",
  ]),
});

export const contactInquirySchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  organization_or_farm: z.string().trim().max(140).optional().or(z.literal("")),
  message: z.string().trim().min(5).max(1500),
});
