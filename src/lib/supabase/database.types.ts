export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          user_id: string;
          email: string;
          full_name: string;
          phone: string | null;
          suite_id: string;
          role: "customer" | "warehouse_staff" | "admin";
          saved_ph_addresses: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          email: string;
          full_name: string;
          phone?: string | null;
          suite_id: string;
          role?: "customer" | "warehouse_staff" | "admin";
          saved_ph_addresses?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          email?: string;
          full_name?: string;
          phone?: string | null;
          saved_ph_addresses?: Json;
          updated_at?: string;
        };
      };
      freight_rate_configs: {
        Row: {
          id: string;
          php_per_usd: number;
          air_metro_manila_per_lb_cents: number;
          air_provincial_per_lb_cents: number;
          air_min_charge_lbs: number;
          air_base_handling_cents: number;
          air_transit_days_mm: string;
          air_transit_days_prov: string;
          sea_metro_manila_per_lb_cents: number;
          sea_provincial_per_lb_cents: number;
          sea_min_charge_lbs: number;
          sea_base_handling_cents: number;
          sea_transit_days_mm: string;
          sea_transit_days_prov: string;
          repack_fee_cents: number;
          shoebox_removal_fee_cents: number;
          insurance_rate_bps: number;
          currency: string;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["freight_rate_configs"]["Row"]> & {
          air_metro_manila_per_lb_cents: number;
          air_provincial_per_lb_cents: number;
          sea_metro_manila_per_lb_cents: number;
          sea_provincial_per_lb_cents: number;
        };
        Update: Partial<Database["public"]["Tables"]["freight_rate_configs"]["Row"]>;
      };
      expected_packages: {
        Row: {
          id: string;
          customer_id: string;
          suite_id: string;
          tracking_number: string;
          carrier: string;
          merchant_name: string;
          declared_items: string;
          declared_value_cents: number;
          currency: string;
          notes: string | null;
          status: "AWAITING_ARRIVAL" | "RECEIVED" | "CANCELLED";
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["expected_packages"]["Row"],
          "id" | "created_at" | "updated_at" | "currency" | "status"
        > & {
          id?: string;
          currency?: string;
          status?: "AWAITING_ARRIVAL" | "RECEIVED" | "CANCELLED";
        };
        Update: Partial<Database["public"]["Tables"]["expected_packages"]["Row"]>;
      };
      warehouse_parcels: {
        Row: {
          id: string;
          customer_id: string;
          suite_id: string;
          tracking_number: string;
          carrier: string;
          merchant_name: string;
          description: string;
          declared_value_cents: number;
          currency: string;
          actual_weight_lbs: number;
          length_in: number;
          width_in: number;
          height_in: number;
          volumetric_weight_lbs: number;
          chargeable_weight_lbs: number;
          intake_photo_urls: string[];
          arrived_at: string;
          free_storage_expires_at: string;
          rack_bin_code: string;
          is_prohibited: boolean;
          is_fragile: boolean;
          status: "STORED" | "IN_CONSOLIDATION" | "SHIPPED" | "HOLD";
          intake_notes: string | null;
          received_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["warehouse_parcels"]["Row"],
          "id" | "volumetric_weight_lbs" | "chargeable_weight_lbs" | "created_at" | "updated_at"
        >;
        Update: Partial<
          Omit<
            Database["public"]["Tables"]["warehouse_parcels"]["Row"],
            "volumetric_weight_lbs" | "chargeable_weight_lbs"
          >
        >;
      };
      consolidations: {
        Row: {
          id: string;
          reference_code: string;
          customer_id: string;
          suite_id: string;
          parcel_ids: string[];
          remove_shoeboxes_option: boolean;
          repack_option: boolean;
          insurance_option: boolean;
          customs_items: Json;
          delivery_address: Json;
          original_chargeable_weight_lbs: number;
          master_length_in: number | null;
          master_width_in: number | null;
          master_height_in: number | null;
          master_actual_weight_lbs: number | null;
          master_chargeable_weight_lbs: number;
          saved_weight_lbs: number;
          freight_method: "AIR_EXPRESS" | "SEA_CARGO";
          destination_region: "METRO_MANILA" | "PROVINCIAL";
          base_freight_cents: number;
          handling_cents: number;
          insurance_cents: number;
          total_cents: number;
          currency: string;
          status:
            | "REQUESTED"
            | "PACKING"
            | "READY_FOR_DISPATCH"
            | "PAID"
            | "SHIPPED"
            | "CANCELLED";
          packed_by: string | null;
          packed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["consolidations"]["Row"]> & {
          reference_code: string;
          customer_id: string;
          suite_id: string;
          parcel_ids: string[];
          original_chargeable_weight_lbs: number;
          master_chargeable_weight_lbs: number;
          freight_method: "AIR_EXPRESS" | "SEA_CARGO";
          destination_region: "METRO_MANILA" | "PROVINCIAL";
          base_freight_cents: number;
          handling_cents: number;
          total_cents: number;
        };
        Update: Partial<Database["public"]["Tables"]["consolidations"]["Row"]>;
      };
      shipments: {
        Row: {
          id: string;
          consolidation_id: string;
          customer_id: string;
          suite_id: string;
          airwaybill_or_bl_number: string;
          freight_method: "AIR_EXPRESS" | "SEA_CARGO";
          destination_region: "METRO_MANILA" | "PROVINCIAL";
          recipient_name: string;
          delivery_summary: string;
          chargeable_weight_lbs: number;
          customs_declaration_items: Json;
          declared_total_cents: number;
          currency: string;
          current_milestone: string;
          milestone_events: Json;
          eta_date: string | null;
          dispatched_at: string | null;
          delivered_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["shipments"]["Row"]> & {
          consolidation_id: string;
          customer_id: string;
          suite_id: string;
          airwaybill_or_bl_number: string;
          freight_method: "AIR_EXPRESS" | "SEA_CARGO";
          destination_region: "METRO_MANILA" | "PROVINCIAL";
          recipient_name: string;
          delivery_summary: string;
          chargeable_weight_lbs: number;
        };
        Update: Partial<Database["public"]["Tables"]["shipments"]["Row"]>;
      };
      payments: {
        Row: {
          id: string;
          consolidation_id: string;
          customer_id: string;
          stripe_checkout_session_id: string | null;
          stripe_payment_intent_id: string | null;
          amount_cents: number;
          currency: string;
          status: "PENDING" | "SUCCEEDED" | "FAILED" | "REFUNDED";
          mode: "LIVE" | "TEST" | "DEMO";
          description: string | null;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["payments"]["Row"]> & {
          consolidation_id: string;
          customer_id: string;
          amount_cents: number;
        };
        Update: Partial<Database["public"]["Tables"]["payments"]["Row"]>;
      };
      stripe_webhook_events: {
        Row: {
          event_id: string;
          event_type: string;
          status: "PROCESSED" | "DUPLICATE_IGNORED" | "FAILED";
          payment_intent_id: string | null;
          checkout_session_id: string | null;
          summary: string | null;
          received_at: string;
          processed_at: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["stripe_webhook_events"]["Row"]> & {
          event_id: string;
          event_type: string;
          status: "PROCESSED" | "DUPLICATE_IGNORED" | "FAILED";
        };
        Update: Partial<Database["public"]["Tables"]["stripe_webhook_events"]["Row"]>;
      };
      buy_for_me_requests: {
        Row: {
          id: string;
          customer_id: string;
          suite_id: string;
          product_url: string;
          item_title: string;
          options_notes: string | null;
          quantity: number;
          unit_price_cents: number;
          service_fee_cents: number;
          currency: string;
          status: "QUOTED" | "APPROVED" | "PURCHASED" | "ARRIVED_AT_WAREHOUSE" | "CANCELLED";
          reviewed_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["buy_for_me_requests"]["Row"]> & {
          customer_id: string;
          suite_id: string;
          product_url: string;
          item_title: string;
          quantity: number;
        };
        Update: Partial<Database["public"]["Tables"]["buy_for_me_requests"]["Row"]>;
      };
    };
  };
}
