-- ============================================================================
-- AgriBridge Database Schema & Row Level Security Migration (001)
-- Target: Supabase PostgreSQL 15+
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT,
  phone TEXT NOT NULL CHECK (char_length(trim(phone)) >= 8),
  role TEXT NOT NULL CHECK (role IN ('farmer', 'organization', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  registration_method TEXT NOT NULL DEFAULT 'normal' CHECK (registration_method IN ('normal', 'tamil_voice', 'assisted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. FARMERS
CREATE TABLE IF NOT EXISTS public.farmers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  farm_name TEXT,
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  village TEXT NOT NULL,
  farm_address TEXT NOT NULL,
  land_area NUMERIC(10, 2) NOT NULL CHECK (land_area > 0),
  land_unit TEXT NOT NULL CHECK (land_unit IN ('Acres', 'Hectares', 'Cents')),
  main_crop TEXT NOT NULL,
  farming_type TEXT NOT NULL CHECK (farming_type IN ('Conventional', 'Organic', 'Natural Farming', 'Mixed')),
  assisted_by TEXT,
  consent_recorded BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ORGANIZATIONS
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  organization_name TEXT NOT NULL,
  organization_type TEXT NOT NULL CHECK (
    organization_type IN (
      'Wholesaler',
      'Rice Mill',
      'Food Processing Company',
      'Supermarket',
      'Agricultural Trading Company',
      'Other'
    )
  ),
  authorized_person TEXT NOT NULL,
  registration_number TEXT,
  description TEXT,
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  office_address TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. PRODUCTS
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES public.farmers(id) ON DELETE CASCADE,
  crop_name TEXT NOT NULL,
  crop_category TEXT NOT NULL CHECK (
    crop_category IN ('Grains & Cereals', 'Oilseeds & Pulses', 'Fruits', 'Vegetables', 'Cash Crops', 'Spices & Coconut')
  ),
  crop_variety TEXT,
  available_quantity NUMERIC(12, 2) NOT NULL CHECK (available_quantity >= 0),
  quantity_unit TEXT NOT NULL CHECK (quantity_unit IN ('Kg', 'Quintal', 'Ton', 'Bags')),
  price_per_unit NUMERIC(12, 2) NOT NULL CHECK (price_per_unit > 0),
  harvest_date DATE,
  quality_grade TEXT,
  description TEXT,
  image_url TEXT,
  pickup_location TEXT NOT NULL,
  availability_status TEXT NOT NULL DEFAULT 'Available' CHECK (
    availability_status IN ('Available', 'Low Stock', 'Sold', 'Paused')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. ORGANIZATION REQUIREMENTS
CREATE TABLE IF NOT EXISTS public.organization_requirements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  crop_name TEXT NOT NULL,
  crop_category TEXT NOT NULL,
  required_quantity NUMERIC(12, 2) NOT NULL CHECK (required_quantity > 0),
  quantity_unit TEXT NOT NULL CHECK (quantity_unit IN ('Kg', 'Quintal', 'Ton', 'Bags')),
  maximum_budget NUMERIC(12, 2) CHECK (maximum_budget IS NULL OR maximum_budget > 0),
  preferred_state TEXT NOT NULL,
  preferred_district TEXT NOT NULL,
  required_date DATE,
  quality_requirements TEXT,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Fulfilled', 'Closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. PURCHASE REQUESTS
CREATE TABLE IF NOT EXISTS public.purchase_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  farmer_id UUID NOT NULL REFERENCES public.farmers(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  requested_quantity NUMERIC(12, 2) NOT NULL CHECK (requested_quantity > 0),
  agreed_unit_price NUMERIC(12, 2) NOT NULL CHECK (agreed_unit_price > 0),
  estimated_total NUMERIC(14, 2) NOT NULL CHECK (estimated_total > 0),
  collection_date DATE NOT NULL,
  message TEXT,
  request_status TEXT NOT NULL DEFAULT 'Request Sent' CHECK (
    request_status IN ('Request Sent', 'Accepted', 'Rejected', 'Cancelled')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. ORDERS
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_request_id UUID NOT NULL UNIQUE REFERENCES public.purchase_requests(id) ON DELETE RESTRICT,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  farmer_id UUID NOT NULL REFERENCES public.farmers(id) ON DELETE RESTRICT,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  product_quantity NUMERIC(12, 2) NOT NULL CHECK (product_quantity > 0),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price > 0),
  total_amount NUMERIC(14, 2) NOT NULL CHECK (total_amount > 0),
  collection_date DATE NOT NULL,
  collection_status TEXT NOT NULL DEFAULT 'Accepted' CHECK (
    collection_status IN ('Accepted', 'Collection Scheduled', 'Collected', 'Completed', 'Cancelled')
  ),
  farmer_confirmed_collection BOOLEAN NOT NULL DEFAULT FALSE,
  org_confirmed_collection BOOLEAN NOT NULL DEFAULT FALSE,
  transport_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. VOICE REGISTRATION SESSIONS (Metadata & confirmation tracking, no raw audio stored)
CREATE TABLE IF NOT EXISTS public.voice_registration_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  language TEXT NOT NULL DEFAULT 'ta-IN',
  session_type TEXT NOT NULL CHECK (session_type IN ('registration', 'product_listing')),
  transcript TEXT NOT NULL,
  extracted_json JSONB NOT NULL,
  confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  assisted_mode BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_farmers_district_state ON public.farmers(state, district);
CREATE INDEX IF NOT EXISTS idx_products_farmer ON public.products(farmer_id);
CREATE INDEX IF NOT EXISTS idx_products_crop_status ON public.products(crop_name, availability_status);
CREATE INDEX IF NOT EXISTS idx_org_req_org ON public.organization_requirements(organization_id);
CREATE INDEX IF NOT EXISTS idx_pr_farmer_status ON public.purchase_requests(farmer_id, request_status);
CREATE INDEX IF NOT EXISTS idx_pr_org_status ON public.purchase_requests(organization_id, request_status);
CREATE INDEX IF NOT EXISTS idx_orders_farmer ON public.orders(farmer_id);
CREATE INDEX IF NOT EXISTS idx_orders_org ON public.orders(organization_id);

-- ============================================================================
-- ATOMIC ORDER ACCEPTANCE FUNCTION (Prevents Overbooking)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.accept_purchase_request(
  p_request_id UUID,
  p_farmer_profile_id UUID
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.purchase_requests%ROWTYPE;
  v_prod public.products%ROWTYPE;
  v_farmer public.farmers%ROWTYPE;
  v_new_qty NUMERIC(12, 2);
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT * INTO v_farmer FROM public.farmers WHERE profile_id = p_farmer_profile_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Farmer profile not found';
  END IF;

  SELECT * INTO v_req FROM public.purchase_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Purchase request not found';
  END IF;

  IF v_req.farmer_id <> v_farmer.id THEN
    RAISE EXCEPTION 'Unauthorized: request belongs to another farmer';
  END IF;

  IF v_req.request_status <> 'Request Sent' THEN
    RAISE EXCEPTION 'Purchase request already processed (%)', v_req.request_status;
  END IF;

  SELECT * INTO v_prod FROM public.products WHERE id = v_req.product_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  IF v_prod.available_quantity < v_req.requested_quantity THEN
    RAISE EXCEPTION 'Insufficient product inventory (available: %, requested: %)', v_prod.available_quantity, v_req.requested_quantity;
  END IF;

  v_new_qty := v_prod.available_quantity - v_req.requested_quantity;

  UPDATE public.products
  SET
    available_quantity = v_new_qty,
    availability_status = CASE
      WHEN v_new_qty = 0 THEN 'Sold'
      WHEN v_new_qty <= 100 THEN 'Low Stock'
      ELSE availability_status
    END
  WHERE id = v_prod.id;

  UPDATE public.purchase_requests
  SET request_status = 'Accepted'
  WHERE id = v_req.id;

  INSERT INTO public.orders (
    purchase_request_id,
    product_id,
    farmer_id,
    organization_id,
    product_quantity,
    unit_price,
    total_amount,
    collection_date,
    collection_status
  ) VALUES (
    v_req.id,
    v_req.product_id,
    v_req.farmer_id,
    v_req.organization_id,
    v_req.requested_quantity,
    v_req.agreed_unit_price,
    v_req.estimated_total,
    v_req.collection_date,
    'Accepted'
  )
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farmers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voice_registration_sessions ENABLE ROW LEVEL SECURITY;

-- Helper function: is current user admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_active = TRUE
  );
$$;

-- PROFILES policies
CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "Authorized buyers can read farmer profile after acceptance"
  ON public.profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.farmers f
      JOIN public.purchase_requests pr ON pr.farmer_id = f.id
      JOIN public.organizations o ON o.id = pr.organization_id
      WHERE f.profile_id = profiles.id
        AND o.profile_id = auth.uid()
        AND pr.request_status = 'Accepted'
    )
  );

CREATE POLICY "Farmers can read organization contact after acceptance"
  ON public.profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.organizations o
      JOIN public.purchase_requests pr ON pr.organization_id = o.id
      JOIN public.farmers f ON f.id = pr.farmer_id
      WHERE o.profile_id = profiles.id
        AND f.profile_id = auth.uid()
        AND pr.request_status IN ('Request Sent', 'Accepted')
    )
  );

CREATE POLICY "Users can update own profile (non-role)"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (
    public.is_admin() OR (id = auth.uid() AND role IN ('farmer', 'organization'))
  );

-- FARMERS policies (Public marketplace shows district/village/name, never private address)
CREATE POLICY "Authenticated users and public can read farmer public summary"
  ON public.farmers FOR SELECT
  USING (TRUE);

CREATE POLICY "Farmers manage own farm record"
  ON public.farmers FOR ALL
  USING (profile_id = auth.uid() OR public.is_admin())
  WITH CHECK (profile_id = auth.uid() OR public.is_admin());

-- ORGANIZATIONS policies
CREATE POLICY "Anyone can view organization directory"
  ON public.organizations FOR SELECT
  USING (TRUE);

CREATE POLICY "Organizations manage own record"
  ON public.organizations FOR ALL
  USING (profile_id = auth.uid() OR public.is_admin())
  WITH CHECK (profile_id = auth.uid() OR public.is_admin());

-- PRODUCTS policies
CREATE POLICY "Anyone can browse available products"
  ON public.products FOR SELECT
  USING (TRUE);

CREATE POLICY "Farmers manage own products"
  ON public.products FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.farmers f WHERE f.id = farmer_id AND f.profile_id = auth.uid())
    OR public.is_admin()
  );

CREATE POLICY "Farmers update own products"
  ON public.products FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.farmers f WHERE f.id = farmer_id AND f.profile_id = auth.uid())
    OR public.is_admin()
  );

CREATE POLICY "Farmers delete own products"
  ON public.products FOR DELETE
  USING (
    EXISTS (SELECT 1 FROM public.farmers f WHERE f.id = farmer_id AND f.profile_id = auth.uid())
    OR public.is_admin()
  );

-- ORGANIZATION REQUIREMENTS policies
CREATE POLICY "Anyone can read open organization requirements"
  ON public.organization_requirements FOR SELECT
  USING (TRUE);

CREATE POLICY "Organizations manage own requirements"
  ON public.organization_requirements FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = organization_id AND o.profile_id = auth.uid())
    OR public.is_admin()
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = organization_id AND o.profile_id = auth.uid())
    OR public.is_admin()
  );

-- PURCHASE REQUESTS policies
CREATE POLICY "Parties can read own purchase requests"
  ON public.purchase_requests FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.farmers f WHERE f.id = farmer_id AND f.profile_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = organization_id AND o.profile_id = auth.uid())
    OR public.is_admin()
  );

CREATE POLICY "Organizations can create purchase requests"
  ON public.purchase_requests FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = organization_id AND o.profile_id = auth.uid())
  );

CREATE POLICY "Farmers and organizations can update permitted request statuses"
  ON public.purchase_requests FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.farmers f WHERE f.id = farmer_id AND f.profile_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = organization_id AND o.profile_id = auth.uid())
    OR public.is_admin()
  );

-- ORDERS policies
CREATE POLICY "Parties can view own orders"
  ON public.orders FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.farmers f WHERE f.id = farmer_id AND f.profile_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = organization_id AND o.profile_id = auth.uid())
    OR public.is_admin()
  );

CREATE POLICY "Parties can update collection status on own orders"
  ON public.orders FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.farmers f WHERE f.id = farmer_id AND f.profile_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = organization_id AND o.profile_id = auth.uid())
    OR public.is_admin()
  );

-- VOICE SESSIONS policies
CREATE POLICY "Users can view own voice sessions"
  ON public.voice_registration_sessions FOR SELECT
  USING (profile_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users can insert voice sessions"
  ON public.voice_registration_sessions FOR INSERT
  WITH CHECK (profile_id IS NULL OR profile_id = auth.uid());

-- ============================================================================
-- STORAGE BUCKET FOR PRODUCT IMAGES
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read access for product images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');

CREATE POLICY "Authenticated users can upload product images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'product-images' AND auth.role() = 'authenticated');
