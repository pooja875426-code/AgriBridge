export type Language = "en" | "ta";

export type UserRole = "farmer" | "organization" | "admin";

export type QuantityUnit = "Kg" | "Quintal" | "Ton" | "Bags";

export type CropCategory =
  | "Grains & Cereals"
  | "Oilseeds & Pulses"
  | "Fruits"
  | "Vegetables"
  | "Cash Crops"
  | "Spices & Coconut";

export type AvailabilityStatus = "Available" | "Low Stock" | "Sold" | "Paused";

export type RequestStatus = "Request Sent" | "Accepted" | "Rejected" | "Cancelled";

export type CollectionStatus =
  | "Accepted"
  | "Collection Scheduled"
  | "Collected"
  | "Completed"
  | "Cancelled";

export interface SystemStatus {
  geminiConfigured: boolean;
  supabaseConfigured: boolean;
  missingSupabaseVars: string[];
}

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  phone: string;
  role: UserRole;
  is_active: boolean;
  registration_method: "normal" | "tamil_voice" | "assisted";
  created_at: string;
}

export interface FarmerProfile {
  id: string;
  profile_id: string;
  farm_name: string | null;
  state: string;
  district: string;
  village: string;
  farm_address: string;
  land_area: number;
  land_unit: "Acres" | "Hectares" | "Cents";
  main_crop: string;
  farming_type: "Conventional" | "Organic" | "Natural Farming" | "Mixed";
  assisted_by: string | null;
  consent_recorded: boolean;
  created_at: string;
}

export interface OrganizationProfile {
  id: string;
  profile_id: string;
  organization_name: string;
  organization_type: string;
  authorized_person: string;
  registration_number: string | null;
  description: string | null;
  state: string;
  district: string;
  office_address: string;
  created_at: string;
}

export interface MarketplaceProduct {
  id: string;
  farmer_id: string;
  farmer_name: string;
  farm_name: string | null;
  state: string;
  district: string;
  village: string;
  farming_type: string;
  crop_name: string;
  crop_category: CropCategory;
  crop_variety: string | null;
  available_quantity: number;
  quantity_unit: QuantityUnit;
  price_per_unit: number;
  harvest_date: string | null;
  quality_grade: string | null;
  description: string | null;
  image_url: string | null;
  pickup_location: string;
  availability_status: AvailabilityStatus;
  created_at: string;
  is_demo?: boolean;
}

export interface OrganizationRequirement {
  id: string;
  organization_id: string;
  crop_name: string;
  crop_category: CropCategory;
  required_quantity: number;
  quantity_unit: QuantityUnit;
  maximum_budget: number | null;
  preferred_state: string;
  preferred_district: string;
  required_date: string | null;
  quality_requirements: string | null;
  description: string | null;
  status: "Open" | "Fulfilled" | "Closed";
  created_at: string;
  is_demo?: boolean;
  organizations?: {
    organization_name: string;
    organization_type: string;
    district: string;
    state: string;
  };
}

export interface ExtractedVoiceData {
  farmer_name: string | null;
  district: string | null;
  village: string | null;
  state: string | null;
  crop_name: string | null;
  crop_category: CropCategory | null;
  crop_variety: string | null;
  available_quantity: number | null;
  quantity_unit: QuantityUnit | null;
  price_per_unit: number | null;
  currency: "INR";
  missing_fields: string[];
  follow_up_question_ta: string | null;
  follow_up_question_en: string | null;
  needs_confirmation: boolean;
}
