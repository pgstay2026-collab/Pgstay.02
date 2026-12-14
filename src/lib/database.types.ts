export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admin_moderation_events: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          property_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          property_id: string
          reason: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          property_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_moderation_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_moderation_events_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_moderation_events_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "public_discoverable_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_moderation_events_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "public_property_room_tiers"
            referencedColumns: ["property_id"]
          },
        ]
      }
      admin_preferences: {
        Row: {
          admin_name: string
          alert_on_new_reports: boolean
          auto_open_previews: boolean
          campus_radius_threshold_km: number
          compact_view: boolean
          contact_email: string | null
          created_at: string
          high_contrast_badges: boolean
          role_title: string
          theme_accent: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_name?: string
          alert_on_new_reports?: boolean
          auto_open_previews?: boolean
          campus_radius_threshold_km?: number
          compact_view?: boolean
          contact_email?: string | null
          created_at?: string
          high_contrast_badges?: boolean
          role_title?: string
          theme_accent?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_name?: string
          alert_on_new_reports?: boolean
          auto_open_previews?: boolean
          campus_radius_threshold_km?: number
          compact_view?: boolean
          contact_email?: string | null
          created_at?: string
          high_contrast_badges?: boolean
          role_title?: string
          theme_accent?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admission_attendance_events: {
        Row: {
          admission_id: string
          created_at: string
          event_type: string
          id: string
          notes: string | null
          occurred_at: string
          owner_id: string
          property_id: string
          qr_token_id: string | null
          recorded_by: string
          student_id: string
          verification_method: string
        }
        ComputedFields: never
        Insert: {
          admission_id: string
          created_at?: string
          event_type: string
          id?: string
          notes?: string | null
          occurred_at?: string
          owner_id: string
          property_id: string
          qr_token_id?: string | null
          recorded_by: string
          student_id: string
          verification_method: string
        }
        Update: {
          admission_id?: string
          created_at?: string
          event_type?: string
          id?: string
          notes?: string | null
          occurred_at?: string
          owner_id?: string
          property_id?: string
          qr_token_id?: string | null
          recorded_by?: string
          student_id?: string
          verification_method?: string
        }
        Relationships: [
          {
            foreignKeyName: "admission_attendance_events_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_attendance_admission_scope"
            columns: ["admission_id", "student_id", "property_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "admissions"
            referencedColumns: ["id", "student_id", "property_id", "owner_id"]
          },
          {
            foreignKeyName: "fk_attendance_qr_token_scope"
            columns: [
              "qr_token_id",
              "admission_id",
              "student_id",
              "property_id",
              "owner_id",
            ]
            isOneToOne: false
            referencedRelation: "admission_qr_tokens"
            referencedColumns: [
              "id",
              "admission_id",
              "student_id",
              "property_id",
              "owner_id",
            ]
          },
        ]
      }
      admission_events: {
        Row: {
          actor_id: string | null
          actor_role: string
          admission_id: string | null
          admission_qr_token_id: string | null
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          owner_id: string | null
          property_id: string | null
          proposal_id: string | null
          student_id: string | null
          student_identity_qr_token_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_role: string
          admission_id?: string | null
          admission_qr_token_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          owner_id?: string | null
          property_id?: string | null
          proposal_id?: string | null
          student_id?: string | null
          student_identity_qr_token_id?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_role?: string
          admission_id?: string | null
          admission_qr_token_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          owner_id?: string | null
          property_id?: string | null
          proposal_id?: string | null
          student_id?: string | null
          student_identity_qr_token_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admission_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_events_admission_id_fkey"
            columns: ["admission_id"]
            isOneToOne: false
            referencedRelation: "admissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_events_admission_qr_token_id_fkey"
            columns: ["admission_qr_token_id"]
            isOneToOne: false
            referencedRelation: "admission_qr_tokens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_events_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_events_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_events_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "public_discoverable_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_events_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "public_property_room_tiers"
            referencedColumns: ["property_id"]
          },
          {
            foreignKeyName: "admission_events_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "admission_onboarding_proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_events_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "owner_admission_proposal_details"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_events_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_events_student_identity_qr_token_id_fkey"
            columns: ["student_identity_qr_token_id"]
            isOneToOne: false
            referencedRelation: "student_identity_qr_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      admission_onboarding_proposals: {
        Row: {
          bed_id: string
          bed_number: string
          cancelled_at: string | null
          check_in_date: string
          created_at: string
          expected_check_out_date: string | null
          expires_at: string
          finalized_at: string | null
          id: string
          initial_payment_status: string
          monthly_rent: number
          owner_id: string
          owner_initiated_at: string
          owner_notes: string | null
          payment_frequency: string
          property_id: string
          property_name: string
          reference_code: string
          room_category: string
          room_id: string
          room_number: string
          security_deposit: number
          status: string
          student_decline_reason: string | null
          student_id: string
          student_name: string
          student_responded_at: string | null
          student_university: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bed_id: string
          bed_number: string
          cancelled_at?: string | null
          check_in_date: string
          created_at?: string
          expected_check_out_date?: string | null
          expires_at?: string
          finalized_at?: string | null
          id?: string
          initial_payment_status: string
          monthly_rent: number
          owner_id: string
          owner_initiated_at?: string
          owner_notes?: string | null
          payment_frequency: string
          property_id: string
          property_name: string
          reference_code: string
          room_category: string
          room_id: string
          room_number: string
          security_deposit?: number
          status?: string
          student_decline_reason?: string | null
          student_id: string
          student_name: string
          student_responded_at?: string | null
          student_university: string
          updated_at?: string
        }
        Update: {
          bed_id?: string
          bed_number?: string
          cancelled_at?: string | null
          check_in_date?: string
          created_at?: string
          expected_check_out_date?: string | null
          expires_at?: string
          finalized_at?: string | null
          id?: string
          initial_payment_status?: string
          monthly_rent?: number
          owner_id?: string
          owner_initiated_at?: string
          owner_notes?: string | null
          payment_frequency?: string
          property_id?: string
          property_name?: string
          reference_code?: string
          room_category?: string
          room_id?: string
          room_number?: string
          security_deposit?: number
          status?: string
          student_decline_reason?: string | null
          student_id?: string
          student_name?: string
          student_responded_at?: string | null
          student_university?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admission_onboarding_proposals_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_onboarding_proposals_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_proposals_bed_scope"
            columns: ["bed_id", "room_id", "property_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beds"
            referencedColumns: ["id", "room_id", "property_id", "owner_id"]
          },
        ]
      }
      admission_payments: {
        Row: {
          admission_id: string
          amount: number
          category: string
          created_at: string
          created_by: string
          id: string
          notes: string | null
          owner_id: string
          payment_date: string | null
          payment_method: string
          period_label: string | null
          property_id: string
          reference_number: string | null
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          admission_id: string
          amount: number
          category?: string
          created_at?: string
          created_by: string
          id?: string
          notes?: string | null
          owner_id: string
          payment_date?: string | null
          payment_method: string
          period_label?: string | null
          property_id: string
          reference_number?: string | null
          status?: string
          student_id: string
        }
        Update: {
          admission_id?: string
          amount?: number
          category?: string
          created_at?: string
          created_by?: string
          id?: string
          notes?: string | null
          owner_id?: string
          payment_date?: string | null
          payment_method?: string
          period_label?: string | null
          property_id?: string
          reference_number?: string | null
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admission_payments_admission_id_fkey"
            columns: ["admission_id"]
            isOneToOne: false
            referencedRelation: "admissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_payments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_payments_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_payments_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "public_discoverable_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_payments_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "public_property_room_tiers"
            referencedColumns: ["property_id"]
          },
          {
            foreignKeyName: "admission_payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_admission_payments_admission_scope"
            columns: ["admission_id", "student_id", "property_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "admissions"
            referencedColumns: ["id", "student_id", "property_id", "owner_id"]
          },
        ]
      }
      admission_qr_tokens: {
        Row: {
          admission_id: string
          created_at: string
          id: string
          issued_at: string
          last_validated_at: string | null
          owner_id: string
          property_id: string
          revoked_at: string | null
          revoked_reason: string | null
          status: string
          student_id: string
          token_hash: string
          token_last4: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admission_id: string
          created_at?: string
          id?: string
          issued_at?: string
          last_validated_at?: string | null
          owner_id: string
          property_id: string
          revoked_at?: string | null
          revoked_reason?: string | null
          status?: string
          student_id: string
          token_hash: string
          token_last4: string
          updated_at?: string
        }
        Update: {
          admission_id?: string
          created_at?: string
          id?: string
          issued_at?: string
          last_validated_at?: string | null
          owner_id?: string
          property_id?: string
          revoked_at?: string | null
          revoked_reason?: string | null
          status?: string
          student_id?: string
          token_hash?: string
          token_last4?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_admission_qr_admission_scope"
            columns: ["admission_id", "student_id", "property_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "admissions"
            referencedColumns: ["id", "student_id", "property_id", "owner_id"]
          },
        ]
      }
      admissions: {
        Row: {
          admission_code: string
          bed_id: string
          bed_number: string
          cancelled_at: string | null
          check_in_date: string
          completed_at: string | null
          created_at: string
          end_reason: string | null
          ended_by: string | null
          expected_check_out_date: string | null
          finalized_at: string
          finalized_by: string
          id: string
          initial_payment_status: string
          is_demo: boolean
          monthly_rent: number
          owner_id: string
          payment_frequency: string
          property_area: string
          property_id: string
          property_name: string
          proposal_id: string
          room_id: string
          room_label: string
          security_deposit: number
          status: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admission_code: string
          bed_id: string
          bed_number: string
          cancelled_at?: string | null
          check_in_date: string
          completed_at?: string | null
          created_at?: string
          end_reason?: string | null
          ended_by?: string | null
          expected_check_out_date?: string | null
          finalized_at?: string
          finalized_by: string
          id?: string
          initial_payment_status: string
          is_demo?: boolean
          monthly_rent: number
          owner_id: string
          payment_frequency: string
          property_area: string
          property_id: string
          property_name: string
          proposal_id: string
          room_id: string
          room_label: string
          security_deposit?: number
          status?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          admission_code?: string
          bed_id?: string
          bed_number?: string
          cancelled_at?: string | null
          check_in_date?: string
          completed_at?: string | null
          created_at?: string
          end_reason?: string | null
          ended_by?: string | null
          expected_check_out_date?: string | null
          finalized_at?: string
          finalized_by?: string
          id?: string
          initial_payment_status?: string
          is_demo?: boolean
          monthly_rent?: number
          owner_id?: string
          payment_frequency?: string
          property_area?: string
          property_id?: string
          property_name?: string
          proposal_id?: string
          room_id?: string
          room_label?: string
          security_deposit?: number
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admissions_ended_by_fkey"
            columns: ["ended_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_finalized_by_fkey"
            columns: ["finalized_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: true
            referencedRelation: "admission_onboarding_proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: true
            referencedRelation: "owner_admission_proposal_details"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_admissions_bed_scope"
            columns: ["bed_id", "room_id", "property_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beds"
            referencedColumns: ["id", "room_id", "property_id", "owner_id"]
          },
        ]
      }
      beds: {
        Row: {
          active_admission_id: string | null
          bed_code: string
          bed_number: string
          created_at: string
          id: string
          owner_id: string
          property_id: string
          room_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_admission_id?: string | null
          bed_code: string
          bed_number: string
          created_at?: string
          id?: string
          owner_id: string
          property_id: string
          room_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          active_admission_id?: string | null
          bed_code?: string
          bed_number?: string
          created_at?: string
          id?: string
          owner_id?: string
          property_id?: string
          room_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "beds_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_beds_active_admission_bed_scope"
            columns: [
              "active_admission_id",
              "id",
              "room_id",
              "property_id",
              "owner_id",
            ]
            isOneToOne: false
            referencedRelation: "admissions"
            referencedColumns: [
              "id",
              "bed_id",
              "room_id",
              "property_id",
              "owner_id",
            ]
          },
          {
            foreignKeyName: "fk_beds_room_property_owner"
            columns: ["room_id", "property_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id", "property_id", "owner_id"]
          },
        ]
      }
      enquiries: {
        Row: {
          closed_at: string | null
          converted_at: string | null
          created_at: string
          enquiry_code: string
          id: string
          internal_owner_notes: string | null
          message: string | null
          owner_id: string
          phone_consent: boolean
          preferred_move_in_date: string
          preferred_room_type: string
          property_id: string
          requested_visit_date: string | null
          requested_visit_time_slot: string | null
          status: string
          student_id: string
          student_phone: string | null
          timeline: NonNullable<Json>
          updated_at: string
          visit_date: string | null
          visit_outcome: string | null
          visit_time_slot: string | null
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          converted_at?: string | null
          created_at?: string
          enquiry_code: string
          id?: string
          internal_owner_notes?: string | null
          message?: string | null
          owner_id: string
          phone_consent?: boolean
          preferred_move_in_date: string
          preferred_room_type: string
          property_id: string
          requested_visit_date?: string | null
          requested_visit_time_slot?: string | null
          status?: string
          student_id: string
          student_phone?: string | null
          timeline?: NonNullable<Json>
          updated_at?: string
          visit_date?: string | null
          visit_outcome?: string | null
          visit_time_slot?: string | null
        }
        Update: {
          closed_at?: string | null
          converted_at?: string | null
          created_at?: string
          enquiry_code?: string
          id?: string
          internal_owner_notes?: string | null
          message?: string | null
          owner_id?: string
          phone_consent?: boolean
          preferred_move_in_date?: string
          preferred_room_type?: string
          property_id?: string
          requested_visit_date?: string | null
          requested_visit_time_slot?: string | null
          status?: string
          student_id?: string
          student_phone?: string | null
          timeline?: NonNullable<Json>
          updated_at?: string
          visit_date?: string | null
          visit_outcome?: string | null
          visit_time_slot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enquiries_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enquiries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_enquiries_property_owner"
            columns: ["property_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      notification_email_deliveries: {
        Row: {
          created_at: string
          email_attempts: number
          email_error: string | null
          email_last_attempt_at: string | null
          email_sent_at: string | null
          email_status: string
          notification_id: string
          resend_email_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_attempts?: number
          email_error?: string | null
          email_last_attempt_at?: string | null
          email_sent_at?: string | null
          email_status?: string
          notification_id: string
          resend_email_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email_attempts?: number
          email_error?: string | null
          email_last_attempt_at?: string | null
          email_sent_at?: string | null
          email_status?: string
          notification_id?: string
          resend_email_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_email_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: true
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_url: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          is_read: boolean
          message: string
          notification_type: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          message: string
          notification_type: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          message?: string
          notification_type?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_verification_events: {
        Row: {
          actor_id: string | null
          actor_role: string
          created_at: string
          event_type: string
          explanation: string
          id: string
          new_status: string
          owner_id: string
          previous_status: string | null
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_role: string
          created_at?: string
          event_type: string
          explanation?: string
          id?: string
          new_status: string
          owner_id: string
          previous_status?: string | null
          submission_id: string
        }
        Update: {
          actor_id?: string | null
          actor_role?: string
          created_at?: string
          event_type?: string
          explanation?: string
          id?: string
          new_status?: string
          owner_id?: string
          previous_status?: string | null
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_owner_verif_events_sub_owner"
            columns: ["submission_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "owner_verification_submissions"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "owner_verification_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_verification_submissions: {
        Row: {
          business_name: string | null
          created_at: string
          evidence_metadata: NonNullable<Json>
          id: string
          id_document_last4: string | null
          id_document_type: string | null
          legal_name: string | null
          owner_id: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          status: string
          submission_notes: string | null
          submitted_at: string | null
          updated_at: string
          verification_code: string
        }
        ComputedFields: never
        Insert: {
          business_name?: string | null
          created_at?: string
          evidence_metadata?: NonNullable<Json>
          id?: string
          id_document_last4?: string | null
          id_document_type?: string | null
          legal_name?: string | null
          owner_id: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: string
          submission_notes?: string | null
          submitted_at?: string | null
          updated_at?: string
          verification_code: string
        }
        Update: {
          business_name?: string | null
          created_at?: string
          evidence_metadata?: NonNullable<Json>
          id?: string
          id_document_last4?: string | null
          id_document_type?: string | null
          legal_name?: string | null
          owner_id?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: string
          submission_notes?: string | null
          submitted_at?: string | null
          updated_at?: string
          verification_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_verification_submissions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owner_verification_submissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      owners: {
        Row: {
          created_at: string
          id: string
          is_system_demo: boolean
          owner_code: string
          role_guard: string | null
          updated_at: string
          user_id: string
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_system_demo?: boolean
          owner_code: string
          role_guard?: never
          updated_at?: string
          user_id: string
          verification_status?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_system_demo?: boolean
          owner_code?: string
          role_guard?: never
          updated_at?: string
          user_id?: string
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_owners_profile_role"
            columns: ["user_id", "role_guard"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "role"]
          },
        ]
      }
      platform_report_events: {
        Row: {
          actor_id: string
          actor_role: string
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          property_id: string | null
          report_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          actor_role: string
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          property_id?: string | null
          report_id: string
        }
        Update: {
          actor_id?: string
          actor_role?: string
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          property_id?: string | null
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_report_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_report_events_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_report_events_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "public_discoverable_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_report_events_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "public_property_room_tiers"
            referencedColumns: ["property_id"]
          },
          {
            foreignKeyName: "platform_report_events_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "admin_platform_report_details"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_report_events_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "platform_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_reports: {
        Row: {
          action_taken: string | null
          admin_notes: string | null
          category: string
          created_at: string
          description: string
          id: string
          property_id: string | null
          property_name_snapshot: string | null
          reporter_contact: string | null
          reporter_name: string
          reporter_user_id: string
          resolved_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          admin_notes?: string | null
          category: string
          created_at?: string
          description: string
          id?: string
          property_id?: string | null
          property_name_snapshot?: string | null
          reporter_contact?: string | null
          reporter_name: string
          reporter_user_id: string
          resolved_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          action_taken?: string | null
          admin_notes?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          property_id?: string | null
          property_name_snapshot?: string | null
          reporter_contact?: string | null
          reporter_name?: string
          reporter_user_id?: string
          resolved_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_reports_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_reports_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "public_discoverable_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_reports_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "public_property_room_tiers"
            referencedColumns: ["property_id"]
          },
          {
            foreignKeyName: "platform_reports_reporter_user_id_fkey"
            columns: ["reporter_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_reports_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: string
          anonymized_at: string | null
          created_at: string
          deleted_at: string | null
          email: string
          full_name: string
          id: string
          phone: string | null
          role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_status?: string
          anonymized_at?: string | null
          created_at?: string
          deleted_at?: string | null
          email: string
          full_name: string
          id: string
          phone?: string | null
          role: string
          updated_at?: string
        }
        Update: {
          account_status?: string
          anonymized_at?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      properties: {
        Row: {
          address_line1: string
          address_line2: string | null
          amenities: NonNullable<Json>
          caretaker_name: string | null
          caretaker_phone: string | null
          city: string
          commute_info: NonNullable<Json>
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          country: string
          created_at: string
          description: string
          dining_info: NonNullable<Json>
          facilities: NonNullable<Json>
          gender_policy: string
          hostel_code: string
          house_rules: NonNullable<Json>
          id: string
          images: NonNullable<Json>
          is_publicly_discoverable: boolean | null
          is_system_demo: boolean
          landmark: string | null
          latitude: number | null
          locality: string
          longitude: number | null
          name: string
          owner_id: string
          postal_code: string
          property_type: string
          publication_status: string
          published_at: string | null
          security_facilities: NonNullable<Json>
          slug: string
          state: string
          updated_at: string
          verification_status: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          address_line1: string
          address_line2?: string | null
          amenities?: NonNullable<Json>
          caretaker_name?: string | null
          caretaker_phone?: string | null
          city: string
          commute_info?: NonNullable<Json>
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          country?: string
          created_at?: string
          description?: string
          dining_info?: NonNullable<Json>
          facilities?: NonNullable<Json>
          gender_policy?: string
          hostel_code: string
          house_rules?: NonNullable<Json>
          id?: string
          images?: NonNullable<Json>
          is_publicly_discoverable?: never
          is_system_demo?: boolean
          landmark?: string | null
          latitude?: number | null
          locality: string
          longitude?: number | null
          name: string
          owner_id: string
          postal_code: string
          property_type: string
          publication_status?: string
          published_at?: string | null
          security_facilities?: NonNullable<Json>
          slug: string
          state: string
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
        }
        Update: {
          address_line1?: string
          address_line2?: string | null
          amenities?: NonNullable<Json>
          caretaker_name?: string | null
          caretaker_phone?: string | null
          city?: string
          commute_info?: NonNullable<Json>
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          country?: string
          created_at?: string
          description?: string
          dining_info?: NonNullable<Json>
          facilities?: NonNullable<Json>
          gender_policy?: string
          hostel_code?: string
          house_rules?: NonNullable<Json>
          id?: string
          images?: NonNullable<Json>
          is_publicly_discoverable?: never
          is_system_demo?: boolean
          landmark?: string | null
          latitude?: number | null
          locality?: string
          longitude?: number | null
          name?: string
          owner_id?: string
          postal_code?: string
          property_type?: string
          publication_status?: string
          published_at?: string | null
          security_facilities?: NonNullable<Json>
          slug?: string
          state?: string
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "properties_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
        ]
      }
      property_verification_events: {
        Row: {
          actor_id: string | null
          actor_role: string
          created_at: string
          event_type: string
          explanation: string
          id: string
          new_status: string
          previous_status: string | null
          property_id: string
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_role: string
          created_at?: string
          event_type: string
          explanation?: string
          id?: string
          new_status: string
          previous_status?: string | null
          property_id: string
          submission_id: string
        }
        Update: {
          actor_id?: string | null
          actor_role?: string
          created_at?: string
          event_type?: string
          explanation?: string
          id?: string
          new_status?: string
          previous_status?: string | null
          property_id?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_prop_verif_events_sub_property"
            columns: ["submission_id", "property_id"]
            isOneToOne: false
            referencedRelation: "property_verification_submissions"
            referencedColumns: ["id", "property_id"]
          },
          {
            foreignKeyName: "property_verification_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      property_verification_submissions: {
        Row: {
          created_at: string
          evidence_metadata: NonNullable<Json>
          id: string
          owner_id: string
          property_id: string
          property_snapshot: NonNullable<Json>
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          status: string
          submission_notes: string | null
          submitted_at: string | null
          updated_at: string
          verification_code: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evidence_metadata?: NonNullable<Json>
          id?: string
          owner_id: string
          property_id: string
          property_snapshot?: NonNullable<Json>
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: string
          submission_notes?: string | null
          submitted_at?: string | null
          updated_at?: string
          verification_code: string
        }
        Update: {
          created_at?: string
          evidence_metadata?: NonNullable<Json>
          id?: string
          owner_id?: string
          property_id?: string
          property_snapshot?: NonNullable<Json>
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: string
          submission_notes?: string | null
          submitted_at?: string | null
          updated_at?: string
          verification_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_prop_verif_sub_property_owner"
            columns: ["property_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "property_verification_submissions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "property_verification_submissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          capacity: number
          created_at: string
          description: string
          floor: string
          id: string
          is_active: boolean
          monthly_rent: number
          occupancy_type: string
          owner_id: string
          property_id: string
          room_code: string
          room_number: string
          room_type: string
          security_deposit: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          created_at?: string
          description?: string
          floor: string
          id?: string
          is_active?: boolean
          monthly_rent?: number
          occupancy_type: string
          owner_id: string
          property_id: string
          room_code: string
          room_number: string
          room_type: string
          security_deposit?: number
          updated_at?: string
        }
        Update: {
          capacity?: number
          created_at?: string
          description?: string
          floor?: string
          id?: string
          is_active?: boolean
          monthly_rent?: number
          occupancy_type?: string
          owner_id?: string
          property_id?: string
          room_code?: string
          room_number?: string
          room_type?: string
          security_deposit?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_rooms_property_owner"
            columns: ["property_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "rooms_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
        ]
      }
      student_applications: {
        Row: {
          academic_year: string | null
          application_code: string
          course_program: string | null
          created_at: string
          id: string
          is_demo: boolean
          message_to_owner: string | null
          monthly_rent: number
          owner_id: string
          preferred_move_in: string | null
          property_area: string | null
          property_id: string
          property_name: string
          room_tier_id: string | null
          room_tier_name: string
          status: string
          student_email: string
          student_id: string
          student_name: string
          submitted_at: string
          timeline: NonNullable<Json>
          university: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year?: string | null
          application_code: string
          course_program?: string | null
          created_at?: string
          id?: string
          is_demo?: boolean
          message_to_owner?: string | null
          monthly_rent?: number
          owner_id: string
          preferred_move_in?: string | null
          property_area?: string | null
          property_id: string
          property_name: string
          room_tier_id?: string | null
          room_tier_name: string
          status: string
          student_email: string
          student_id: string
          student_name: string
          submitted_at?: string
          timeline?: NonNullable<Json>
          university: string
          updated_at?: string
        }
        Update: {
          academic_year?: string | null
          application_code?: string
          course_program?: string | null
          created_at?: string
          id?: string
          is_demo?: boolean
          message_to_owner?: string | null
          monthly_rent?: number
          owner_id?: string
          preferred_move_in?: string | null
          property_area?: string | null
          property_id?: string
          property_name?: string
          room_tier_id?: string | null
          room_tier_name?: string
          status?: string
          student_email?: string
          student_id?: string
          student_name?: string
          submitted_at?: string
          timeline?: NonNullable<Json>
          university?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_student_apps_property_owner"
            columns: ["property_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "student_applications_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_applications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_identity_qr_tokens: {
        Row: {
          created_at: string
          id: string
          issued_at: string
          last_validated_at: string | null
          revoked_at: string | null
          revoked_reason: string | null
          status: string
          student_id: string
          token_hash: string
          token_last4: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          issued_at?: string
          last_validated_at?: string | null
          revoked_at?: string | null
          revoked_reason?: string | null
          status?: string
          student_id: string
          token_hash: string
          token_last4: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          issued_at?: string
          last_validated_at?: string | null
          revoked_at?: string | null
          revoked_reason?: string | null
          status?: string
          student_id?: string
          token_hash?: string
          token_last4?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_identity_qr_tokens_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          avatar_color: string
          avatar_type: string
          created_at: string
          current_hostel_name: string | null
          current_property_id: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          id: string
          member_since: string
          onboarding_category: string | null
          onboarding_completed: boolean
          role_guard: string | null
          student_code: string
          university: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_color?: string
          avatar_type?: string
          created_at?: string
          current_hostel_name?: string | null
          current_property_id?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          id?: string
          member_since?: string
          onboarding_category?: string | null
          onboarding_completed?: boolean
          role_guard?: never
          student_code: string
          university?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_color?: string
          avatar_type?: string
          created_at?: string
          current_hostel_name?: string | null
          current_property_id?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          id?: string
          member_since?: string
          onboarding_category?: string | null
          onboarding_completed?: boolean
          role_guard?: never
          student_code?: string
          university?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_students_profile_role"
            columns: ["user_id", "role_guard"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "role"]
          },
          {
            foreignKeyName: "students_current_property_id_fkey"
            columns: ["current_property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_current_property_id_fkey"
            columns: ["current_property_id"]
            isOneToOne: false
            referencedRelation: "public_discoverable_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_current_property_id_fkey"
            columns: ["current_property_id"]
            isOneToOne: false
            referencedRelation: "public_property_room_tiers"
            referencedColumns: ["property_id"]
          },
        ]
      }
    }
    Views: {
      admin_platform_report_details: {
        Row: {
          action_taken: string | null
          admin_notes: string | null
          category: string | null
          created_at: string | null
          description: string | null
          id: string | null
          property_id: string | null
          property_name_snapshot: string | null
          reporter_contact: string | null
          reporter_name: string | null
          reporter_user_id: string | null
          resolved_at: string | null
          reviewed_by: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          admin_notes?: string | null
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string | null
          property_id?: string | null
          property_name_snapshot?: string | null
          reporter_contact?: string | null
          reporter_name?: string | null
          reporter_user_id?: string | null
          resolved_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          action_taken?: string | null
          admin_notes?: string | null
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string | null
          property_id?: string | null
          property_name_snapshot?: string | null
          reporter_contact?: string | null
          reporter_name?: string | null
          reporter_user_id?: string | null
          resolved_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_reports_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_reports_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "public_discoverable_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_reports_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "public_property_room_tiers"
            referencedColumns: ["property_id"]
          },
          {
            foreignKeyName: "platform_reports_reporter_user_id_fkey"
            columns: ["reporter_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_reports_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_admission_proposal_details: {
        Row: {
          bed_id: string | null
          bed_number: string | null
          cancelled_at: string | null
          check_in_date: string | null
          created_at: string | null
          expected_check_out_date: string | null
          expires_at: string | null
          finalized_at: string | null
          id: string | null
          initial_payment_status: string | null
          monthly_rent: number | null
          owner_id: string | null
          owner_initiated_at: string | null
          owner_notes: string | null
          payment_frequency: string | null
          property_id: string | null
          property_name: string | null
          reference_code: string | null
          room_category: string | null
          room_id: string | null
          room_number: string | null
          security_deposit: number | null
          status: string | null
          student_decline_reason: string | null
          student_id: string | null
          student_name: string | null
          student_responded_at: string | null
          student_university: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          bed_id?: string | null
          bed_number?: string | null
          cancelled_at?: string | null
          check_in_date?: string | null
          created_at?: string | null
          expected_check_out_date?: string | null
          expires_at?: string | null
          finalized_at?: string | null
          id?: string | null
          initial_payment_status?: string | null
          monthly_rent?: number | null
          owner_id?: string | null
          owner_initiated_at?: string | null
          owner_notes?: string | null
          payment_frequency?: string | null
          property_id?: string | null
          property_name?: string | null
          reference_code?: string | null
          room_category?: string | null
          room_id?: string | null
          room_number?: string | null
          security_deposit?: number | null
          status?: string | null
          student_decline_reason?: string | null
          student_id?: string | null
          student_name?: string | null
          student_responded_at?: string | null
          student_university?: string | null
          updated_at?: string | null
        }
        Update: {
          bed_id?: string | null
          bed_number?: string | null
          cancelled_at?: string | null
          check_in_date?: string | null
          created_at?: string | null
          expected_check_out_date?: string | null
          expires_at?: string | null
          finalized_at?: string | null
          id?: string | null
          initial_payment_status?: string | null
          monthly_rent?: number | null
          owner_id?: string | null
          owner_initiated_at?: string | null
          owner_notes?: string | null
          payment_frequency?: string | null
          property_id?: string | null
          property_name?: string | null
          reference_code?: string | null
          room_category?: string | null
          room_id?: string | null
          room_number?: string | null
          security_deposit?: number | null
          status?: string | null
          student_decline_reason?: string | null
          student_id?: string | null
          student_name?: string | null
          student_responded_at?: string | null
          student_university?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admission_onboarding_proposals_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_onboarding_proposals_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_proposals_bed_scope"
            columns: ["bed_id", "room_id", "property_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beds"
            referencedColumns: ["id", "room_id", "property_id", "owner_id"]
          },
        ]
      }
      owner_enquiry_details: {
        Row: {
          closed_at: string | null
          converted_at: string | null
          created_at: string | null
          enquiry_code: string | null
          id: string | null
          internal_owner_notes: string | null
          message: string | null
          owner_id: string | null
          phone_consent: boolean | null
          preferred_move_in_date: string | null
          preferred_room_type: string | null
          property_id: string | null
          status: string | null
          student_id: string | null
          student_phone: string | null
          timeline: Json | null
          updated_at: string | null
          visit_date: string | null
          visit_outcome: string | null
          visit_time_slot: string | null
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          converted_at?: string | null
          created_at?: string | null
          enquiry_code?: string | null
          id?: string | null
          internal_owner_notes?: string | null
          message?: string | null
          owner_id?: string | null
          phone_consent?: boolean | null
          preferred_move_in_date?: string | null
          preferred_room_type?: string | null
          property_id?: string | null
          status?: string | null
          student_id?: string | null
          student_phone?: string | null
          timeline?: Json | null
          updated_at?: string | null
          visit_date?: string | null
          visit_outcome?: string | null
          visit_time_slot?: string | null
        }
        Update: {
          closed_at?: string | null
          converted_at?: string | null
          created_at?: string | null
          enquiry_code?: string | null
          id?: string | null
          internal_owner_notes?: string | null
          message?: string | null
          owner_id?: string | null
          phone_consent?: boolean | null
          preferred_move_in_date?: string | null
          preferred_room_type?: string | null
          property_id?: string | null
          status?: string | null
          student_id?: string | null
          student_phone?: string | null
          timeline?: Json | null
          updated_at?: string | null
          visit_date?: string | null
          visit_outcome?: string | null
          visit_time_slot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enquiries_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enquiries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_enquiries_property_owner"
            columns: ["property_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      public_discoverable_properties: {
        Row: {
          address_line1: string | null
          address_line2: string | null
          amenities: Json | null
          available_beds: number | null
          city: string | null
          commute_info: Json | null
          country: string | null
          description: string | null
          dining_info: Json | null
          facilities: Json | null
          gender_policy: string | null
          has_vacancies: boolean | null
          hostel_code: string | null
          house_rules: Json | null
          id: string | null
          images: Json | null
          landmark: string | null
          latitude: number | null
          locality: string | null
          longitude: number | null
          max_monthly_rent: number | null
          min_monthly_rent: number | null
          min_security_deposit: number | null
          name: string | null
          postal_code: string | null
          property_type: string | null
          published_at: string | null
          room_tiers: Json | null
          security_facilities: Json | null
          slug: string | null
          state: string | null
          total_active_beds: number | null
          verified_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_property_room_tiers: {
        Row: {
          available_beds: number | null
          has_vacancies: boolean | null
          hostel_code: string | null
          max_monthly_rent: number | null
          min_monthly_rent: number | null
          min_security_deposit: number | null
          occupancy_type: string | null
          property_id: string | null
          room_type: string | null
          total_active_beds: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_list_platform_reports: {
        Args: {
          p_category?: string
          p_limit?: number
          p_offset?: number
          p_status?: string
        }
        Returns: {
          action_taken: string | null
          admin_notes: string | null
          category: string | null
          created_at: string | null
          description: string | null
          id: string | null
          property_id: string | null
          property_name_snapshot: string | null
          reporter_contact: string | null
          reporter_name: string | null
          reporter_user_id: string | null
          resolved_at: string | null
          reviewed_by: string | null
          status: string | null
          updated_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "admin_platform_report_details"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_review_owner_verification: {
        Args: {
          p_decision: string
          p_explanation?: string
          p_rejection_reason?: string
          p_reviewer_notes?: string
          p_submission_id: string
        }
        Returns: {
          business_name: string | null
          created_at: string
          evidence_metadata: NonNullable<Json>
          id: string
          id_document_last4: string | null
          id_document_type: string | null
          legal_name: string | null
          owner_id: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          status: string
          submission_notes: string | null
          submitted_at: string | null
          updated_at: string
          verification_code: string
        }
        SetofOptions: {
          from: "*"
          to: "owner_verification_submissions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_review_platform_report: {
        Args: {
          p_action_taken?: string
          p_admin_notes?: string
          p_report_id: string
          p_status: string
          p_unpublish_property?: boolean
        }
        Returns: Json
      }
      admin_review_property_verification: {
        Args: {
          p_decision: string
          p_explanation?: string
          p_rejection_reason?: string
          p_reviewer_notes?: string
          p_submission_id: string
        }
        Returns: {
          created_at: string
          evidence_metadata: NonNullable<Json>
          id: string
          owner_id: string
          property_id: string
          property_snapshot: NonNullable<Json>
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          status: string
          submission_notes: string | null
          submitted_at: string | null
          updated_at: string
          verification_code: string
        }
        SetofOptions: {
          from: "*"
          to: "property_verification_submissions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_property_publication_status: {
        Args: {
          p_property_id: string
          p_publication_status: string
          p_reason: string
        }
        Returns: Json
      }
      admin_upsert_preferences: {
        Args: {
          p_admin_name?: string
          p_alert_on_new_reports?: boolean
          p_auto_open_previews?: boolean
          p_campus_radius_threshold_km?: number
          p_compact_view?: boolean
          p_contact_email?: string
          p_high_contrast_badges?: boolean
          p_role_title?: string
          p_theme_accent?: string
        }
        Returns: {
          admin_name: string
          alert_on_new_reports: boolean
          auto_open_previews: boolean
          campus_radius_threshold_km: number
          compact_view: boolean
          contact_email: string | null
          created_at: string
          high_contrast_badges: boolean
          role_title: string
          theme_accent: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "admin_preferences"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      assign_oauth_initial_role: {
        Args: { p_intent_token: string }
        Returns: Json
      }
      auth_role: { Args: Record<PropertyKey, never>; Returns: string }
      cancel_admission_proposal: {
        Args: { p_proposal_id: string }
        Returns: Json
      }
      claim_notification_email_delivery: {
        Args: { p_notification_id: string }
        Returns: Json
      }
      complete_or_cancel_admission: {
        Args: { p_action: string; p_admission_id: string; p_reason?: string }
        Returns: Json
      }
      create_oauth_registration_intent: {
        Args: { p_intended_role: string }
        Returns: Json
      }
      create_admission_proposal: {
        Args: {
          p_bed_id: string
          p_check_in_date: string
          p_expected_check_out_date?: string
          p_initial_payment_status?: string
          p_monthly_rent: number
          p_owner_notes?: string
          p_payment_frequency?: string
          p_property_id: string
          p_room_id: string
          p_security_deposit?: number
          p_student_id: string
        }
        Returns: Json
      }
      enqueue_notification: {
        Args: {
          p_action_url?: string
          p_entity_id?: string
          p_entity_type?: string
          p_message: string
          p_notification_type: string
          p_title: string
          p_user_id: string
        }
        Returns: undefined
      }
      finalize_admission: { Args: { p_proposal_id: string }; Returns: Json }
      generate_pgs_code: {
        Args: { p_column_name: string; p_prefix: string; p_table_name: string }
        Returns: string
      }
      generate_qr_secret: { Args: Record<PropertyKey, never>; Returns: string }
      get_my_notifications: {
        Args: { p_limit?: number; p_offset?: number; p_unread_only?: boolean }
        Returns: {
          action_url: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          is_read: boolean
          message: string
          notification_type: string
          read_at: string | null
          title: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notifications"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_my_unread_notification_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_owner_enquiries: {
        Args: Record<PropertyKey, never>
        Returns: {
          closed_at: string
          converted_at: string
          created_at: string
          enquiry_code: string
          hostel_code: string
          id: string
          internal_owner_notes: string
          message: string
          owner_id: string
          phone_consent: boolean
          preferred_move_in_date: string
          preferred_room_type: string
          property_id: string
          property_name: string
          requested_visit_date: string
          requested_visit_time_slot: string
          status: string
          student_code: string
          student_email: string
          student_id: string
          student_name: string
          student_phone: string
          timeline: Json
          updated_at: string
          visit_date: string
          visit_outcome: string
          visit_time_slot: string
        }[]
      }
      get_public_property_detail: {
        Args: { p_property_id?: string; p_slug?: string }
        Returns: {
          address_line1: string | null
          address_line2: string | null
          amenities: Json | null
          available_beds: number | null
          city: string | null
          commute_info: Json | null
          country: string | null
          description: string | null
          dining_info: Json | null
          facilities: Json | null
          gender_policy: string | null
          has_vacancies: boolean | null
          hostel_code: string | null
          house_rules: Json | null
          id: string | null
          images: Json | null
          landmark: string | null
          latitude: number | null
          locality: string | null
          longitude: number | null
          max_monthly_rent: number | null
          min_monthly_rent: number | null
          min_security_deposit: number | null
          name: string | null
          postal_code: string | null
          property_type: string | null
          published_at: string | null
          room_tiers: Json | null
          security_facilities: Json | null
          slug: string | null
          state: string | null
          total_active_beds: number | null
          verified_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "public_discoverable_properties"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_public_property_discovery: {
        Args: {
          p_city?: string
          p_gender_policy?: string
          p_locality?: string
          p_only_with_vacancies?: boolean
          p_property_type?: string
        }
        Returns: {
          address_line1: string | null
          address_line2: string | null
          amenities: Json | null
          available_beds: number | null
          city: string | null
          commute_info: Json | null
          country: string | null
          description: string | null
          dining_info: Json | null
          facilities: Json | null
          gender_policy: string | null
          has_vacancies: boolean | null
          hostel_code: string | null
          house_rules: Json | null
          id: string | null
          images: Json | null
          landmark: string | null
          latitude: number | null
          locality: string | null
          longitude: number | null
          max_monthly_rent: number | null
          min_monthly_rent: number | null
          min_security_deposit: number | null
          name: string | null
          postal_code: string | null
          property_type: string | null
          published_at: string | null
          room_tiers: Json | null
          security_facilities: Json | null
          slug: string | null
          state: string | null
          total_active_beds: number | null
          verified_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "public_discoverable_properties"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      is_property_discoverable_for_owner: {
        Args: { p_owner_id: string; p_property_id: string }
        Returns: boolean
      }
      issue_or_rotate_admission_qr: {
        Args: { p_admission_id: string; p_rotate?: boolean }
        Returns: Json
      }
      issue_or_rotate_student_identity_qr: {
        Args: { p_rotate?: boolean }
        Returns: Json
      }
      list_pending_notification_emails: {
        Args: { p_limit?: number }
        Returns: {
          created_at: string
          email_attempts: number
          email_status: string
          id: string
          notification_type: string
        }[]
      }
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      mark_notification_read: {
        Args: { p_notification_id: string }
        Returns: Json
      }
      record_admission_attendance: {
        Args: {
          p_admission_id?: string
          p_event_type: string
          p_notes?: string
          p_raw_admission_qr?: string
        }
        Returns: Json
      }
      record_admission_payment: {
        Args: {
          p_admission_id: string
          p_amount: number
          p_category?: string
          p_notes?: string
          p_payment_date?: string
          p_payment_method?: string
          p_period_label?: string
          p_reference_number?: string
          p_status?: string
        }
        Returns: Json
      }
      record_notification_email_result: {
        Args: {
          p_error?: string
          p_notification_id: string
          p_resend_email_id?: string
          p_status: string
        }
        Returns: Json
      }
      respond_to_admission_proposal: {
        Args: {
          p_decision: string
          p_decline_reason?: string
          p_proposal_id: string
        }
        Returns: Json
      }
      revoke_student_identity_qr: { Args: { p_reason?: string }; Returns: Json }
      save_student_onboarding: {
        Args: {
          p_complete?: boolean
          p_current_hostel_name?: string
          p_current_property_id?: string
          p_emergency_contact_name?: string
          p_emergency_contact_phone?: string
          p_full_name?: string
          p_onboarding_category?: string
          p_phone?: string
          p_university?: string
        }
        Returns: Json
      }
      sha256_hex: { Args: { p_raw: string }; Returns: string }
      submit_platform_report: {
        Args: {
          p_category: string
          p_description: string
          p_property_id?: string
          p_reporter_contact?: string
        }
        Returns: Json
      }
      submit_student_enquiry: {
        Args: {
          p_message?: string
          p_phone_consent?: boolean
          p_preferred_move_in_date: string
          p_preferred_room_type: string
          p_property_id: string
          p_requested_visit_date?: string
          p_requested_visit_time_slot?: string
          p_student_phone?: string
        }
        Returns: Json
      }
      validate_student_identity_qr: {
        Args: { p_raw_qr_payload: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
