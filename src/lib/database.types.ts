export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          changed_fields: string[]
          created_at: string
          entity: string
          entity_id: string | null
          id: number
          org_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          changed_fields?: string[]
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: never
          org_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          changed_fields?: string[]
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: never
          org_id?: string | null
        }
        Relationships: []
      }
      backup_runs: {
        Row: {
          error: string | null
          file_name: string | null
          finished_at: string | null
          id: string
          kind: string
          org_id: string | null
          row_count: number | null
          size_bytes: number | null
          started_at: string
          started_by: string | null
          status: string
          target: string
        }
        Insert: {
          error?: string | null
          file_name?: string | null
          finished_at?: string | null
          id?: string
          kind: string
          org_id?: string | null
          row_count?: number | null
          size_bytes?: number | null
          started_at?: string
          started_by?: string | null
          status?: string
          target: string
        }
        Update: {
          error?: string | null
          file_name?: string | null
          finished_at?: string | null
          id?: string
          kind?: string
          org_id?: string | null
          row_count?: number | null
          size_bytes?: number | null
          started_at?: string
          started_by?: string | null
          status?: string
          target?: string
        }
        Relationships: [
          {
            foreignKeyName: "backup_runs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_settings: {
        Row: {
          drive_account_email: string | null
          drive_connected: boolean
          drive_folder_id: string | null
          folder_name: string
          frequency: string
          google_client_id: string | null
          id: boolean
          keep_count: number
          per_company_files: boolean
          run_url: string | null
          schedule_enabled: boolean
          scope_org_id: string | null
          time_of_day: string
          timezone: string
          updated_at: string
          weekday: number
        }
        Insert: {
          drive_account_email?: string | null
          drive_connected?: boolean
          drive_folder_id?: string | null
          folder_name?: string
          frequency?: string
          google_client_id?: string | null
          id?: boolean
          keep_count?: number
          per_company_files?: boolean
          run_url?: string | null
          schedule_enabled?: boolean
          scope_org_id?: string | null
          time_of_day?: string
          timezone?: string
          updated_at?: string
          weekday?: number
        }
        Update: {
          drive_account_email?: string | null
          drive_connected?: boolean
          drive_folder_id?: string | null
          folder_name?: string
          frequency?: string
          google_client_id?: string | null
          id?: boolean
          keep_count?: number
          per_company_files?: boolean
          run_url?: string | null
          schedule_enabled?: boolean
          scope_org_id?: string | null
          time_of_day?: string
          timezone?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "backup_settings_scope_org_id_fkey"
            columns: ["scope_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_groups: {
        Row: {
          created_at: string
          created_by: string
          currency: string
          guest_name: string | null
          id: string
          org_id: string
          payment_group_id: string
          total: number
          user_id: string | null
        }
        Insert: {
          created_at?: string
          created_by: string
          currency: string
          guest_name?: string | null
          id?: string
          org_id: string
          payment_group_id: string
          total: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          currency?: string
          guest_name?: string | null
          id?: string
          org_id?: string
          payment_group_id?: string
          total?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_groups_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_groups_payment_group_fk"
            columns: ["payment_group_id", "org_id"]
            isOneToOne: false
            referencedRelation: "booking_groups"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      bookings: {
        Row: {
          booking_group_id: string
          cancelled_at: string | null
          cancelled_by: string | null
          coach_id: string | null
          created_at: string
          created_by: string
          currency: string
          during: unknown
          hold_expires_at: string | null
          id: string
          lesson_type_id: string | null
          org_id: string
          price: number
          resource_id: string
          status: Database["public"]["Enums"]["booking_status"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          booking_group_id: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          coach_id?: string | null
          created_at?: string
          created_by: string
          currency: string
          during: unknown
          hold_expires_at?: string | null
          id?: string
          lesson_type_id?: string | null
          org_id: string
          price: number
          resource_id: string
          status: Database["public"]["Enums"]["booking_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          booking_group_id?: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          coach_id?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          during?: unknown
          hold_expires_at?: string | null
          id?: string
          lesson_type_id?: string | null
          org_id?: string
          price?: number
          resource_id?: string
          status?: Database["public"]["Enums"]["booking_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_booking_group_id_org_id_fkey"
            columns: ["booking_group_id", "org_id"]
            isOneToOne: false
            referencedRelation: "booking_groups"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "bookings_coach_fk"
            columns: ["coach_id", "org_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "bookings_lesson_type_fk"
            columns: ["lesson_type_id", "org_id"]
            isOneToOne: false
            referencedRelation: "lesson_types"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "bookings_resource_id_org_id_fkey"
            columns: ["resource_id", "org_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      check_ins: {
        Row: {
          check_in_date: string
          checked_in_at: string
          checked_in_by: string
          id: string
          membership_id: string
          org_id: string
          user_id: string
        }
        Insert: {
          check_in_date: string
          checked_in_at?: string
          checked_in_by: string
          id?: string
          membership_id: string
          org_id: string
          user_id: string
        }
        Update: {
          check_in_date?: string
          checked_in_at?: string
          checked_in_by?: string
          id?: string
          membership_id?: string
          org_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "check_ins_membership_id_org_id_fkey"
            columns: ["membership_id", "org_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "check_ins_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "check_ins_org_id_user_id_fkey"
            columns: ["org_id", "user_id"]
            isOneToOne: false
            referencedRelation: "org_members"
            referencedColumns: ["org_id", "user_id"]
          },
        ]
      }
      club_sessions: {
        Row: {
          cancelled_at: string | null
          capacity: number
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          during: unknown
          facility_id: string
          id: string
          kind: Database["public"]["Enums"]["club_session_kind"]
          org_id: string
          price: number
          resource_id: string | null
          series_id: string | null
          title: string
        }
        Insert: {
          cancelled_at?: string | null
          capacity: number
          created_at?: string
          created_by?: string | null
          currency: string
          description?: string | null
          during: unknown
          facility_id: string
          id?: string
          kind: Database["public"]["Enums"]["club_session_kind"]
          org_id: string
          price: number
          resource_id?: string | null
          series_id?: string | null
          title: string
        }
        Update: {
          cancelled_at?: string | null
          capacity?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          during?: unknown
          facility_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["club_session_kind"]
          org_id?: string
          price?: number
          resource_id?: string | null
          series_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_sessions_facility_id_org_id_fkey"
            columns: ["facility_id", "org_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "club_sessions_resource_id_org_id_fkey"
            columns: ["resource_id", "org_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      coach_availability: {
        Row: {
          coach_id: string
          end_time: string
          id: string
          org_id: string
          start_time: string
          weekday: number
        }
        Insert: {
          coach_id: string
          end_time: string
          id?: string
          org_id: string
          start_time: string
          weekday: number
        }
        Update: {
          coach_id?: string
          end_time?: string
          id?: string
          org_id?: string
          start_time?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "coach_availability_coach_id_org_id_fkey"
            columns: ["coach_id", "org_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      coaches: {
        Row: {
          active: boolean
          bio: string | null
          created_at: string
          display_name: string
          facility_types: string[]
          id: string
          org_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          bio?: string | null
          created_at?: string
          display_name: string
          facility_types: string[]
          id?: string
          org_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          bio?: string | null
          created_at?: string
          display_name?: string
          facility_types?: string[]
          id?: string
          org_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coaches_org_id_user_id_fkey"
            columns: ["org_id", "user_id"]
            isOneToOne: true
            referencedRelation: "org_members"
            referencedColumns: ["org_id", "user_id"]
          },
        ]
      }
      entitlement_usage: {
        Row: {
          booking_group_id: string
          booking_id: string | null
          created_at: string
          facility_type: string
          id: string
          kind: Database["public"]["Enums"]["entitlement_kind"]
          membership_id: string
          minutes: number
          org_id: string
          period_start: string
          released_at: string | null
          user_id: string
        }
        Insert: {
          booking_group_id: string
          booking_id?: string | null
          created_at?: string
          facility_type: string
          id?: string
          kind: Database["public"]["Enums"]["entitlement_kind"]
          membership_id: string
          minutes: number
          org_id: string
          period_start: string
          released_at?: string | null
          user_id: string
        }
        Update: {
          booking_group_id?: string
          booking_id?: string | null
          created_at?: string
          facility_type?: string
          id?: string
          kind?: Database["public"]["Enums"]["entitlement_kind"]
          membership_id?: string
          minutes?: number
          org_id?: string
          period_start?: string
          released_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entitlement_usage_booking_group_id_org_id_fkey"
            columns: ["booking_group_id", "org_id"]
            isOneToOne: false
            referencedRelation: "booking_groups"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "entitlement_usage_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entitlement_usage_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entitlement_usage_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      facilities: {
        Row: {
          active: boolean
          created_at: string
          facility_type: string
          id: string
          location: string | null
          name: string
          org_id: string
          slot_minutes: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          facility_type: string
          id?: string
          location?: string | null
          name: string
          org_id: string
          slot_minutes?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          facility_type?: string
          id?: string
          location?: string | null
          name?: string
          org_id?: string
          slot_minutes?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "facilities_org_id_facility_type_fkey"
            columns: ["org_id", "facility_type"]
            isOneToOne: false
            referencedRelation: "org_features"
            referencedColumns: ["org_id", "facility_type"]
          },
          {
            foreignKeyName: "facilities_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      facility_types: {
        Row: {
          active: boolean
          config: Json
          created_at: string
          key: string
          name: string
          sort_order: number
        }
        Insert: {
          active?: boolean
          config?: Json
          created_at?: string
          key: string
          name: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          config?: Json
          created_at?: string
          key?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      feed_posts: {
        Row: {
          archived_at: string | null
          author_id: string | null
          body: string
          created_at: string
          id: string
          image_alt: string | null
          image_path: string | null
          org_id: string
          pinned: boolean
          title: string | null
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          image_alt?: string | null
          image_path?: string | null
          org_id: string
          pinned?: boolean
          title?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          image_alt?: string | null
          image_path?: string | null
          org_id?: string
          pinned?: boolean
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_posts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_types: {
        Row: {
          active: boolean
          created_at: string
          currency: string
          facility_type: string
          id: string
          minutes: number
          name: string
          org_id: string
          price: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          currency: string
          facility_type: string
          id?: string
          minutes: number
          name: string
          org_id: string
          price: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          currency?: string
          facility_type?: string
          id?: string
          minutes?: number
          name?: string
          org_id?: string
          price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_types_org_id_facility_type_fkey"
            columns: ["org_id", "facility_type"]
            isOneToOne: false
            referencedRelation: "org_features"
            referencedColumns: ["org_id", "facility_type"]
          },
        ]
      }
      membership_plan_features: {
        Row: {
          facility_type: string
          free_hours: number
          org_id: string
          plan_id: string
        }
        Insert: {
          facility_type: string
          free_hours?: number
          org_id: string
          plan_id: string
        }
        Update: {
          facility_type?: string
          free_hours?: number
          org_id?: string
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_plan_features_org_id_facility_type_fkey"
            columns: ["org_id", "facility_type"]
            isOneToOne: false
            referencedRelation: "org_features"
            referencedColumns: ["org_id", "facility_type"]
          },
          {
            foreignKeyName: "membership_plan_features_plan_id_org_id_fkey"
            columns: ["plan_id", "org_id"]
            isOneToOne: false
            referencedRelation: "membership_plans"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      membership_plans: {
        Row: {
          active: boolean
          created_at: string
          currency: string
          description: string | null
          id: string
          kind: Database["public"]["Enums"]["membership_plan_kind"]
          name: string
          org_id: string
          price: number
          updated_at: string
          valid_days: number | null
          visits: number | null
        }
        Insert: {
          active?: boolean
          created_at?: string
          currency: string
          description?: string | null
          id?: string
          kind: Database["public"]["Enums"]["membership_plan_kind"]
          name: string
          org_id: string
          price: number
          updated_at?: string
          valid_days?: number | null
          visits?: number | null
        }
        Update: {
          active?: boolean
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["membership_plan_kind"]
          name?: string
          org_id?: string
          price?: number
          updated_at?: string
          valid_days?: number | null
          visits?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "membership_plans_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          currency: string
          ends_on: string
          frozen_on: string | null
          id: string
          org_id: string
          plan_id: string
          price: number
          starts_on: string
          status: Database["public"]["Enums"]["membership_status"]
          updated_at: string
          user_id: string
          visits_left: number | null
        }
        Insert: {
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          currency: string
          ends_on: string
          frozen_on?: string | null
          id?: string
          org_id: string
          plan_id: string
          price: number
          starts_on: string
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id: string
          visits_left?: number | null
        }
        Update: {
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          ends_on?: string
          frozen_on?: string | null
          id?: string
          org_id?: string
          plan_id?: string
          price?: number
          starts_on?: string
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id?: string
          visits_left?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "memberships_org_id_user_id_fkey"
            columns: ["org_id", "user_id"]
            isOneToOne: false
            referencedRelation: "org_members"
            referencedColumns: ["org_id", "user_id"]
          },
          {
            foreignKeyName: "memberships_plan_id_org_id_fkey"
            columns: ["plan_id", "org_id"]
            isOneToOne: false
            referencedRelation: "membership_plans"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      notifications: {
        Row: {
          booking_group_id: string | null
          booking_id: string | null
          club_session_id: string | null
          created_at: string
          days_left: number | null
          due_on: string | null
          id: string
          kind: Database["public"]["Enums"]["notification_kind"]
          membership_id: string | null
          org_id: string
          read_at: string | null
          user_id: string
        }
        Insert: {
          booking_group_id?: string | null
          booking_id?: string | null
          club_session_id?: string | null
          created_at?: string
          days_left?: number | null
          due_on?: string | null
          id?: string
          kind: Database["public"]["Enums"]["notification_kind"]
          membership_id?: string | null
          org_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          booking_group_id?: string | null
          booking_id?: string | null
          club_session_id?: string | null
          created_at?: string
          days_left?: number | null
          due_on?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["notification_kind"]
          membership_id?: string | null
          org_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_booking_group_id_org_id_fkey"
            columns: ["booking_group_id", "org_id"]
            isOneToOne: false
            referencedRelation: "booking_groups"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "notifications_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_club_session_id_fkey"
            columns: ["club_session_id"]
            isOneToOne: false
            referencedRelation: "club_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      operating_hours: {
        Row: {
          close_time: string
          created_at: string
          facility_id: string
          id: string
          open_time: string
          org_id: string
          updated_at: string
          weekday: number
        }
        Insert: {
          close_time: string
          created_at?: string
          facility_id: string
          id?: string
          open_time: string
          org_id: string
          updated_at?: string
          weekday: number
        }
        Update: {
          close_time?: string
          created_at?: string
          facility_id?: string
          id?: string
          open_time?: string
          org_id?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "operating_hours_facility_id_org_id_fkey"
            columns: ["facility_id", "org_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      org_features: {
        Row: {
          created_at: string
          enabled: boolean
          facility_type: string
          org_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          facility_type: string
          org_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          facility_type?: string
          org_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_features_facility_type_fkey"
            columns: ["facility_type"]
            isOneToOne: false
            referencedRelation: "facility_types"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "org_features_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_members: {
        Row: {
          created_at: string
          org_id: string
          role: Database["public"]["Enums"]["org_role"]
          status: Database["public"]["Enums"]["org_member_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          org_id: string
          role: Database["public"]["Enums"]["org_role"]
          status?: Database["public"]["Enums"]["org_member_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          org_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          status?: Database["public"]["Enums"]["org_member_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_settings: {
        Row: {
          advance_days: number
          brand_color: string | null
          cancel_cutoff_hours: number
          created_at: string
          logo_path: string | null
          max_hours_per_day: number
          multi_day_enabled: boolean
          org_id: string
          pending_hold_minutes: number
          updated_at: string
        }
        Insert: {
          advance_days?: number
          brand_color?: string | null
          cancel_cutoff_hours?: number
          created_at?: string
          logo_path?: string | null
          max_hours_per_day?: number
          multi_day_enabled?: boolean
          org_id: string
          pending_hold_minutes?: number
          updated_at?: string
        }
        Update: {
          advance_days?: number
          brand_color?: string | null
          cancel_cutoff_hours?: number
          created_at?: string
          logo_path?: string | null
          max_hours_per_day?: number
          multi_day_enabled?: boolean
          org_id?: string
          pending_hold_minutes?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_settings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          currency: string
          id: string
          max_coaches: number | null
          max_courts: number | null
          max_lesson_types: number | null
          max_users: number | null
          name: string
          paid_until: string | null
          platform_plan_id: string | null
          seat_version: number
          slug: string
          status: Database["public"]["Enums"]["org_status"]
          timezone: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          max_coaches?: number | null
          max_courts?: number | null
          max_lesson_types?: number | null
          max_users?: number | null
          name: string
          paid_until?: string | null
          platform_plan_id?: string | null
          seat_version?: number
          slug: string
          status?: Database["public"]["Enums"]["org_status"]
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          max_coaches?: number | null
          max_courts?: number | null
          max_lesson_types?: number | null
          max_users?: number | null
          name?: string
          paid_until?: string | null
          platform_plan_id?: string | null
          seat_version?: number
          slug?: string
          status?: Database["public"]["Enums"]["org_status"]
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizations_platform_plan_id_fkey"
            columns: ["platform_plan_id"]
            isOneToOne: false
            referencedRelation: "platform_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          booking_group_id: string | null
          created_at: string
          currency: string
          id: string
          membership_id: string | null
          method: Database["public"]["Enums"]["payment_method"]
          org_id: string
          recorded_by: string
          reference: string | null
          user_id: string | null
        }
        Insert: {
          amount: number
          booking_group_id?: string | null
          created_at?: string
          currency: string
          id?: string
          membership_id?: string | null
          method: Database["public"]["Enums"]["payment_method"]
          org_id: string
          recorded_by: string
          reference?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number
          booking_group_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          membership_id?: string | null
          method?: Database["public"]["Enums"]["payment_method"]
          org_id?: string
          recorded_by?: string
          reference?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_booking_group_id_org_id_fkey"
            columns: ["booking_group_id", "org_id"]
            isOneToOne: false
            referencedRelation: "booking_groups"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "payments_membership_id_org_id_fkey"
            columns: ["membership_id", "org_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "payments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_billing_settings: {
        Row: {
          auto_suspend: boolean
          grace_days: number
          id: boolean
          updated_at: string
        }
        Insert: {
          auto_suspend?: boolean
          grace_days?: number
          id?: boolean
          updated_at?: string
        }
        Update: {
          auto_suspend?: boolean
          grace_days?: number
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      platform_payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          method: Database["public"]["Enums"]["platform_payment_method"]
          org_id: string
          paid_on: string
          period_from: string
          period_to: string
          plan_id: string
          recorded_by: string
          reference: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          currency: string
          id?: string
          method: Database["public"]["Enums"]["platform_payment_method"]
          org_id: string
          paid_on: string
          period_from: string
          period_to: string
          plan_id: string
          recorded_by: string
          reference?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          method?: Database["public"]["Enums"]["platform_payment_method"]
          org_id?: string
          paid_on?: string
          period_from?: string
          period_to?: string
          plan_id?: string
          recorded_by?: string
          reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_payments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "platform_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_plans: {
        Row: {
          active: boolean
          billing_cycle: Database["public"]["Enums"]["billing_cycle"]
          created_at: string
          currency: string
          description: string | null
          id: string
          name: string
          price: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"]
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          name: string
          price: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"]
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: []
      }
      price_rules: {
        Row: {
          audience: Database["public"]["Enums"]["price_audience"]
          created_at: string
          end_time: string
          facility_id: string
          id: string
          label: string | null
          org_id: string
          price_per_hour: number
          resource_id: string | null
          start_time: string
          updated_at: string
          weekdays: number[]
        }
        Insert: {
          audience: Database["public"]["Enums"]["price_audience"]
          created_at?: string
          end_time: string
          facility_id: string
          id?: string
          label?: string | null
          org_id: string
          price_per_hour: number
          resource_id?: string | null
          start_time: string
          updated_at?: string
          weekdays: number[]
        }
        Update: {
          audience?: Database["public"]["Enums"]["price_audience"]
          created_at?: string
          end_time?: string
          facility_id?: string
          id?: string
          label?: string | null
          org_id?: string
          price_per_hour?: number
          resource_id?: string | null
          start_time?: string
          updated_at?: string
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "price_rules_facility_id_org_id_fkey"
            columns: ["facility_id", "org_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "price_rules_resource_id_org_id_fkey"
            columns: ["resource_id", "org_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      refunds: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          org_id: string
          payment_id: string
          reason: string
          recorded_by: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency: string
          id?: string
          org_id: string
          payment_id: string
          reason: string
          recorded_by: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          org_id?: string
          payment_id?: string
          reason?: string
          recorded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_payment_id_org_id_fkey"
            columns: ["payment_id", "org_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      resource_blocks: {
        Row: {
          club_session_id: string | null
          created_at: string
          created_by: string | null
          during: unknown
          id: string
          org_id: string
          reason: string
          resource_id: string
        }
        Insert: {
          club_session_id?: string | null
          created_at?: string
          created_by?: string | null
          during: unknown
          id?: string
          org_id: string
          reason: string
          resource_id: string
        }
        Update: {
          club_session_id?: string | null
          created_at?: string
          created_by?: string | null
          during?: unknown
          id?: string
          org_id?: string
          reason?: string
          resource_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_blocks_club_session_id_fkey"
            columns: ["club_session_id"]
            isOneToOne: false
            referencedRelation: "club_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_blocks_resource_id_org_id_fkey"
            columns: ["resource_id", "org_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      resources: {
        Row: {
          active: boolean
          attributes: Json
          created_at: string
          facility_id: string
          id: string
          name: string
          org_id: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          attributes?: Json
          created_at?: string
          facility_id: string
          id?: string
          name: string
          org_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          attributes?: Json
          created_at?: string
          facility_id?: string
          id?: string
          name?: string
          org_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resources_facility_id_org_id_fkey"
            columns: ["facility_id", "org_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      session_attendees: {
        Row: {
          cancelled_at: string | null
          id: string
          joined_at: string
          org_id: string
          promoted_at: string | null
          session_id: string
          status: Database["public"]["Enums"]["attendee_status"]
          user_id: string
        }
        Insert: {
          cancelled_at?: string | null
          id?: string
          joined_at?: string
          org_id: string
          promoted_at?: string | null
          session_id: string
          status: Database["public"]["Enums"]["attendee_status"]
          user_id: string
        }
        Update: {
          cancelled_at?: string | null
          id?: string
          joined_at?: string
          org_id?: string
          promoted_at?: string | null
          session_id?: string
          status?: Database["public"]["Enums"]["attendee_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_attendees_org_id_user_id_fkey"
            columns: ["org_id", "user_id"]
            isOneToOne: false
            referencedRelation: "org_members"
            referencedColumns: ["org_id", "user_id"]
          },
          {
            foreignKeyName: "session_attendees_session_id_org_id_fkey"
            columns: ["session_id", "org_id"]
            isOneToOne: false
            referencedRelation: "club_sessions"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_add_org_member: {
        Args: {
          p_full_name?: string
          p_org_id: string
          p_role: Database["public"]["Enums"]["org_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      admin_backup_check: { Args: never; Returns: undefined }
      admin_billing_overview: {
        Args: never
        Returns: {
          billing_cycle: Database["public"]["Enums"]["billing_cycle"]
          currency: string
          days_left: number
          last_paid_on: string
          name: string
          org_id: string
          paid_until: string
          plan_id: string
          plan_name: string
          price: number
          slug: string
          status: Database["public"]["Enums"]["org_status"]
        }[]
      }
      admin_check_can_add_org_member: {
        Args: {
          p_org_id: string
          p_role?: Database["public"]["Enums"]["org_role"]
        }
        Returns: undefined
      }
      admin_disconnect_drive: { Args: never; Returns: undefined }
      admin_get_backup_settings: {
        Args: never
        Returns: {
          drive_account_email: string
          drive_connected: boolean
          drive_folder_id: string
          folder_name: string
          frequency: string
          google_client_id: string
          has_client_secret: boolean
          has_passphrase: boolean
          keep_count: number
          per_company_files: boolean
          run_url: string
          schedule_enabled: boolean
          scope_org_id: string
          time_of_day: string
          timezone: string
          weekday: number
        }[]
      }
      admin_list_companies: {
        Args: never
        Returns: {
          coaches_used: number
          courts_used: number
          created_at: string
          currency: string
          enabled_features: string[]
          id: string
          lesson_types_used: number
          max_coaches: number
          max_courts: number
          max_lesson_types: number
          max_users: number
          name: string
          paid_until: string
          slug: string
          status: Database["public"]["Enums"]["org_status"]
          timezone: string
          users_used: number
          version: string
        }[]
      }
      admin_list_timezones: { Args: never; Returns: string[] }
      admin_record_platform_payment: {
        Args: {
          p_method: Database["public"]["Enums"]["platform_payment_method"]
          p_org_id: string
          p_paid_on: string
          p_reference: string
        }
        Returns: string
      }
      admin_save_backup_schedule: {
        Args: {
          p_enabled: boolean
          p_frequency: string
          p_keep: number
          p_run_url: string
          p_scope_org_id?: string
          p_time: string
          p_timezone: string
          p_weekday: number
        }
        Returns: undefined
      }
      admin_save_billing_settings: {
        Args: { p_auto_suspend: boolean; p_grace_days: number }
        Returns: undefined
      }
      admin_save_drive_settings: {
        Args: {
          p_client_id: string
          p_folder_name: string
          p_per_company: boolean
        }
        Returns: undefined
      }
      admin_set_backup_secret: {
        Args: { p_name: string; p_value: string }
        Returns: undefined
      }
      admin_set_company_plan: {
        Args: { p_org_id: string; p_plan_id?: string }
        Returns: undefined
      }
      admin_set_max_users: {
        Args: { p_max_users: number; p_org_id: string }
        Returns: undefined
      }
      admin_set_org_features: {
        Args: { p_features: string[]; p_org_id: string }
        Returns: undefined
      }
      admin_set_org_member_role: {
        Args: {
          p_org_id: string
          p_role: Database["public"]["Enums"]["org_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      admin_set_org_member_status: {
        Args: {
          p_org_id: string
          p_status: Database["public"]["Enums"]["org_member_status"]
          p_user_id: string
        }
        Returns: undefined
      }
      admin_set_org_status: {
        Args: {
          p_org_id: string
          p_status: Database["public"]["Enums"]["org_status"]
        }
        Returns: undefined
      }
      admin_upsert_company: {
        Args: {
          p_currency: string
          p_expected_version?: string
          p_features: string[]
          p_max_coaches?: number
          p_max_courts?: number
          p_max_lesson_types?: number
          p_max_users: number
          p_name: string
          p_org_id: string
          p_slug: string
          p_timezone: string
        }
        Returns: string
      }
      admin_upsert_platform_plan: {
        Args: {
          p_active: boolean
          p_billing_cycle: Database["public"]["Enums"]["billing_cycle"]
          p_currency: string
          p_description: string
          p_id?: string
          p_name: string
          p_price: number
        }
        Returns: string
      }
      assign_membership: {
        Args: {
          p_org_id: string
          p_plan_id: string
          p_starts_on: string
          p_user_id: string
        }
        Returns: string
      }
      book_lesson: {
        Args: {
          p_coach_id: string
          p_lesson_type_id: string
          p_org_id: string
          p_resource_id: string
          p_start: string
          p_user_id?: string
        }
        Returns: string
      }
      can_manage_branding_object: { Args: { p_name: string }; Returns: boolean }
      can_read_availability_topic: {
        Args: { p_topic: string }
        Returns: boolean
      }
      can_write_feed_object: { Args: { p_name: string }; Returns: boolean }
      cancel_booking: { Args: { p_booking_id: string }; Returns: undefined }
      cancel_membership: {
        Args: { p_membership_id: string }
        Returns: undefined
      }
      check_in: {
        Args: { p_org_id: string; p_user_id: string }
        Returns: string
      }
      coach_my_lessons: {
        Args: { p_days?: number; p_from: string; p_org_id: string }
        Returns: {
          booking_id: string
          ends_at: string
          lesson_name: string
          resource_name: string
          starts_at: string
          status: Database["public"]["Enums"]["booking_status"]
          student_name: string
        }[]
      }
      create_booking_group: {
        Args: {
          p_guest_name?: string
          p_items: Json
          p_org_id: string
          p_user_id?: string
        }
        Returns: string
      }
      facility_manageable: {
        Args: { p_facility_type: string; p_org_id: string }
        Returns: boolean
      }
      facility_manageable_by_id: {
        Args: { p_facility_id: string }
        Returns: boolean
      }
      facility_readable: { Args: { p_facility_id: string }; Returns: boolean }
      facility_type_config_valid: { Args: { p_config: Json }; Returns: boolean }
      freeze_membership: {
        Args: { p_membership_id: string }
        Returns: undefined
      }
      get_audit_log: {
        Args: {
          p_action?: string
          p_before_id?: number
          p_entity?: string
          p_limit?: number
          p_org_id?: string
          p_since?: string
          p_until?: string
        }
        Returns: {
          action: string
          actor_id: string
          actor_name: string
          after: Json
          before: Json
          changed_fields: string[]
          created_at: string
          entity: string
          entity_id: string
          id: number
          org_id: string
          org_name: string
        }[]
      }
      get_availability: {
        Args: { p_date: string; p_facility_type: string; p_org_id: string }
        Returns: {
          during: unknown
          resource_id: string
          status: string
        }[]
      }
      get_booking_day: {
        Args: { p_date: string; p_facility_type: string; p_org_id: string }
        Returns: {
          ends_at: string
          facility_id: string
          facility_name: string
          price: number
          resource_id: string
          resource_name: string
          starts_at: string
          state: string
        }[]
      }
      get_facility_from_price: {
        Args: { p_facility_type: string; p_org_id: string }
        Returns: number
      }
      get_feed: {
        Args: {
          p_include_archived?: boolean
          p_limit?: number
          p_org_id: string
        }
        Returns: {
          archived: boolean
          author_id: string
          author_name: string
          body: string
          created_at: string
          id: string
          image_alt: string
          image_path: string
          pinned: boolean
          title: string
          updated_at: string
        }[]
      }
      get_lesson_times: {
        Args: {
          p_coach_id: string
          p_date: string
          p_lesson_type_id: string
          p_org_id: string
        }
        Returns: {
          ends_at: string
          resource_id: string
          resource_name: string
          starts_at: string
        }[]
      }
      get_member_memberships: {
        Args: { p_org_id: string; p_user_id: string }
        Returns: {
          currency: string
          ends_on: string
          frozen_on: string
          id: string
          plan_id: string
          plan_kind: Database["public"]["Enums"]["membership_plan_kind"]
          plan_name: string
          price: number
          starts_on: string
          status: Database["public"]["Enums"]["membership_status"]
          visits_left: number
        }[]
      }
      get_my_bookings: {
        Args: { p_org_id: string }
        Returns: {
          booking_group_id: string
          can_cancel: boolean
          currency: string
          ends_at: string
          facility_name: string
          facility_type: string
          id: string
          price: number
          resource_name: string
          starts_at: string
          status: Database["public"]["Enums"]["booking_status"]
        }[]
      }
      get_my_entitlements: {
        Args: { p_org_id: string }
        Returns: {
          ends_on: string
          facility_type: string
          free_minutes: number
          membership_id: string
          plan_kind: Database["public"]["Enums"]["membership_plan_kind"]
          plan_name: string
          starts_on: string
          status: Database["public"]["Enums"]["membership_status"]
          used_minutes: number
          visits_left: number
          visits_total: number
        }[]
      }
      get_my_notifications: {
        Args: { p_limit?: number; p_org_id?: string }
        Returns: {
          by_staff: boolean
          created_at: string
          days_left: number
          due_on: string
          ends_at: string
          ends_on: string
          id: string
          kind: Database["public"]["Enums"]["notification_kind"]
          org_id: string
          plan_name: string
          read_at: string
          resource_name: string
          slot_count: number
          starts_at: string
        }[]
      }
      get_my_subscription: {
        Args: { p_org_id: string }
        Returns: {
          billing_cycle: Database["public"]["Enums"]["billing_cycle"]
          currency: string
          days_left: number
          paid_until: string
          plan_name: string
          price: number
        }[]
      }
      get_payment_history: {
        Args: { p_booking_id?: string; p_membership_id?: string }
        Returns: {
          amount: number
          created_at: string
          currency: string
          entry_id: string
          entry_kind: string
          method: Database["public"]["Enums"]["payment_method"]
          payment_id: string
          reason: string
          recorded_by_name: string
          reference: string
          refundable: number
        }[]
      }
      get_payment_states: {
        Args: {
          p_booking_ids?: string[]
          p_membership_ids?: string[]
          p_org_id: string
        }
        Returns: {
          amount_due: number
          currency: string
          kind: string
          paid: number
          refunded: number
          state: string
          subject_id: string
        }[]
      }
      get_sessions: {
        Args: { p_days?: number; p_from: string; p_org_id: string }
        Returns: {
          cancelled: boolean
          capacity: number
          currency: string
          description: string
          ends_at: string
          facility_name: string
          facility_type: string
          id: string
          joined: number
          kind: Database["public"]["Enums"]["club_session_kind"]
          my_place: number
          my_status: Database["public"]["Enums"]["attendee_status"]
          price: number
          resource_name: string
          starts_at: string
          title: string
          waitlisted: number
        }[]
      }
      has_active_membership: {
        Args: { p_org_id: string; p_user_id: string }
        Returns: boolean
      }
      has_org_role: {
        Args: {
          p_org_id: string
          p_roles: Database["public"]["Enums"]["org_role"][]
        }
        Returns: boolean
      }
      has_support_access: { Args: { p_org_id: string }; Returns: boolean }
      is_org_member: { Args: { p_org_id: string }; Returns: boolean }
      is_super_admin: { Args: never; Returns: boolean }
      join_session: {
        Args: { p_session_id: string }
        Returns: Database["public"]["Enums"]["attendee_status"]
      }
      leave_session: { Args: { p_session_id: string }; Returns: undefined }
      log_support_view: {
        Args: { p_org_id: string; p_reason?: string }
        Returns: undefined
      }
      mark_notifications_read: {
        Args: { p_ids?: string[]; p_org_id: string }
        Returns: number
      }
      my_orgs: {
        Args: never
        Returns: {
          currency: string
          enabled_features: string[]
          name: string
          org_id: string
          role: Database["public"]["Enums"]["org_role"]
          slug: string
          status: Database["public"]["Enums"]["org_status"]
          timezone: string
        }[]
      }
      org_feature_enabled: {
        Args: { p_facility_type: string; p_org_id: string }
        Returns: boolean
      }
      org_is_active: { Args: { p_org_id: string }; Returns: boolean }
      org_limits: {
        Args: { p_org_id: string }
        Returns: {
          kind: string
          max: number
          used: number
        }[]
      }
      org_role: {
        Args: { p_org_id: string }
        Returns: Database["public"]["Enums"]["org_role"]
      }
      org_user_usage: {
        Args: { p_org_id: string }
        Returns: {
          max_users: number
          users_used: number
        }[]
      }
      org_users: {
        Args: { p_org_id: string }
        Returns: {
          created_at: string
          email: string
          full_name: string
          role: Database["public"]["Enums"]["org_role"]
          status: Database["public"]["Enums"]["org_member_status"]
          user_id: string
        }[]
      }
      platform_overview: {
        Args: never
        Returns: {
          bookings_today: number
          enabled_features: string[]
          max_users: number
          name: string
          org_id: string
          paid_until: string
          past_due: boolean
          slug: string
          status: Database["public"]["Enums"]["org_status"]
          users_active: number
        }[]
      }
      quote_price: {
        Args: {
          p_during: unknown
          p_org_id: string
          p_resource_id: string
          p_user_id?: string
        }
        Returns: number
      }
      record_payment: {
        Args: {
          p_amount: number
          p_booking_id?: string
          p_membership_id?: string
          p_method: Database["public"]["Enums"]["payment_method"]
          p_reference?: string
        }
        Returns: string
      }
      record_refund: {
        Args: { p_amount: number; p_payment_id: string; p_reason: string }
        Returns: string
      }
      renew_membership: { Args: { p_membership_id: string }; Returns: string }
      report_courts: {
        Args: { p_from: string; p_org_id: string; p_to: string }
        Returns: {
          booked_value: number
          bookings: number
          facility_name: string
          facility_type: string
          open_hours: number
          resource_id: string
          resource_name: string
          used_hours: number
        }[]
      }
      report_memberships: {
        Args: { p_from: string; p_org_id: string; p_to: string }
        Returns: {
          active: number
          ending_30d: number
          plan_id: string
          plan_name: string
          sold: number
        }[]
      }
      report_revenue: {
        Args: { p_from: string; p_org_id: string; p_to: string }
        Returns: {
          category: string
          day: string
          net: number
          paid: number
          payments: number
          refunded: number
        }[]
      }
      report_today: {
        Args: { p_org_id: string }
        Returns: {
          active_memberships: number
          bookings_today: number
          check_ins_today: number
          currency: string
          expiring_soon: number
          open_hours: number
          owed: number
          revenue_30d: number
          revenue_prev_30d: number
          revenue_today: number
          unpaid_reservations: number
          used_hours: number
        }[]
      }
      resource_manageable: { Args: { p_resource_id: string }; Returns: boolean }
      save_coach: {
        Args: {
          p_active?: boolean
          p_bio?: string
          p_display_name: string
          p_facility_types: string[]
          p_org_id: string
          p_user_id: string
        }
        Returns: string
      }
      save_feed_post: {
        Args: {
          p_body: string
          p_image_alt?: string
          p_image_path?: string
          p_org_id: string
          p_post_id?: string
          p_title?: string
        }
        Returns: string
      }
      save_lesson_type: {
        Args: {
          p_active?: boolean
          p_facility_type: string
          p_lesson_type_id?: string
          p_minutes: number
          p_name: string
          p_org_id: string
          p_price: number
        }
        Returns: string
      }
      save_membership_plan: {
        Args: {
          p_description?: string
          p_features: Json
          p_kind: Database["public"]["Enums"]["membership_plan_kind"]
          p_name: string
          p_org_id: string
          p_plan_id?: string
          p_price: number
          p_valid_days?: number
          p_visits?: number
        }
        Returns: string
      }
      service_backup_run_finish: {
        Args: {
          p_error: string
          p_file_name: string
          p_ok: boolean
          p_rows: number
          p_run_id: string
          p_size: number
        }
        Returns: undefined
      }
      service_backup_run_start: {
        Args: {
          p_by: string
          p_kind: string
          p_org_id: string
          p_target: string
        }
        Returns: string
      }
      service_backup_secret: { Args: { p_name: string }; Returns: string }
      service_backup_settings: {
        Args: never
        Returns: {
          drive_account_email: string | null
          drive_connected: boolean
          drive_folder_id: string | null
          folder_name: string
          frequency: string
          google_client_id: string | null
          id: boolean
          keep_count: number
          per_company_files: boolean
          run_url: string | null
          schedule_enabled: boolean
          scope_org_id: string | null
          time_of_day: string
          timezone: string
          updated_at: string
          weekday: number
        }[]
        SetofOptions: {
          from: "*"
          to: "backup_settings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      service_backup_users: {
        Args: { p_org_id?: string }
        Returns: {
          created_at: string
          email: string
          id: string
        }[]
      }
      service_drive_connected: {
        Args: { p_by: string; p_email?: string; p_refresh_token: string }
        Returns: undefined
      }
      service_drive_folder: {
        Args: { p_folder_id: string }
        Returns: undefined
      }
      service_find_user_id_by_email: {
        Args: { p_email: string }
        Returns: string
      }
      service_oauth_state_save: {
        Args: {
          p_return_to: string
          p_state: string
          p_user: string
          p_verifier: string
        }
        Returns: undefined
      }
      service_oauth_state_take: {
        Args: { p_state: string }
        Returns: {
          code_verifier: string
          created_by: string
          return_to: string
        }[]
      }
      service_rate_limit_hit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number }
        Returns: boolean
      }
      set_coach_availability: {
        Args: { p_coach_id: string; p_windows: Json }
        Returns: undefined
      }
      set_facility_hours: {
        Args: { p_facility_id: string; p_hours: Json; p_slot_minutes: number }
        Returns: undefined
      }
      set_feed_post_state: {
        Args: { p_archived?: boolean; p_pinned?: boolean; p_post_id: string }
        Returns: undefined
      }
      set_membership_plan_active: {
        Args: { p_active: boolean; p_plan_id: string }
        Returns: undefined
      }
      staff_cancel_session: {
        Args: { p_session_id: string }
        Returns: undefined
      }
      staff_check_in_status: {
        Args: { p_org_id: string; p_user_id: string }
        Returns: {
          checked_in_at: string
          ends_on: string
          plan_name: string
          reason: string
          visits_left: number
        }[]
      }
      staff_check_ins_today: {
        Args: { p_org_id: string }
        Returns: {
          check_in_id: string
          checked_in_at: string
          full_name: string
          user_id: string
        }[]
      }
      staff_create_session: {
        Args: {
          p_capacity: number
          p_description?: string
          p_end: string
          p_facility_id: string
          p_kind: Database["public"]["Enums"]["club_session_kind"]
          p_org_id: string
          p_price: number
          p_resource_id?: string
          p_start: string
          p_title: string
          p_weeks?: number
        }
        Returns: string
      }
      staff_find_members: {
        Args: { p_org_id: string; p_query: string }
        Returns: {
          email: string
          full_name: string
          user_id: string
        }[]
      }
      staff_get_booking_day: {
        Args: { p_date: string; p_facility_type: string; p_org_id: string }
        Returns: {
          block_reason: string
          booked_for: string
          booking_id: string
          ends_at: string
          facility_id: string
          facility_name: string
          resource_id: string
          resource_name: string
          starts_at: string
          state: string
          walk_in: boolean
        }[]
      }
      staff_list_members: {
        Args: { p_org_id: string }
        Returns: {
          email: string
          ends_on: string
          full_name: string
          membership_id: string
          plan_kind: Database["public"]["Enums"]["membership_plan_kind"]
          plan_name: string
          role: Database["public"]["Enums"]["org_role"]
          starts_on: string
          state: string
          user_id: string
          visits_left: number
        }[]
      }
      staff_move_booking: {
        Args: {
          p_booking_id: string
          p_end: string
          p_resource_id: string
          p_start: string
        }
        Returns: string
      }
      staff_session_attendees: {
        Args: { p_session_id: string }
        Returns: {
          full_name: string
          joined_at: string
          place: number
          status: Database["public"]["Enums"]["attendee_status"]
          user_id: string
        }[]
      }
      unfreeze_membership: {
        Args: { p_membership_id: string }
        Returns: string
      }
      update_org_booking_rules: {
        Args: {
          p_advance_days: number
          p_cancel_cutoff_hours: number
          p_expected_version: string
          p_max_hours_per_day: number
          p_multi_day_enabled: boolean
          p_org_id: string
          p_pending_hold_minutes: number
        }
        Returns: string
      }
      update_org_branding: {
        Args: {
          p_brand_color: string
          p_expected_version: string
          p_logo_path: string
          p_name: string
          p_org_id: string
        }
        Returns: string
      }
    }
    Enums: {
      attendee_status: "joined" | "waitlisted" | "cancelled"
      billing_cycle: "monthly" | "quarterly" | "annual"
      booking_status: "pending" | "confirmed" | "cancelled" | "expired"
      club_session_kind: "class" | "clinic" | "open_play"
      entitlement_kind: "hours" | "visit"
      membership_plan_kind: "monthly" | "annual" | "day_pass" | "punch_card"
      membership_status: "active" | "frozen" | "cancelled"
      notification_kind:
        | "booking_confirmed"
        | "booking_cancelled"
        | "booking_moved"
        | "booking_reminder"
        | "membership_expiring"
        | "waitlist_promoted"
        | "session_cancelled"
        | "subscription_due"
      org_member_status: "active" | "inactive"
      org_role: "owner" | "admin" | "staff" | "coach" | "member"
      org_status: "active" | "suspended" | "archived"
      payment_method: "cash" | "card" | "ewallet" | "bank_transfer"
      platform_payment_method:
        | "bank_transfer"
        | "cash"
        | "e_wallet"
        | "card"
        | "other"
      price_audience: "member" | "non_member"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      attendee_status: ["joined", "waitlisted", "cancelled"],
      billing_cycle: ["monthly", "quarterly", "annual"],
      booking_status: ["pending", "confirmed", "cancelled", "expired"],
      club_session_kind: ["class", "clinic", "open_play"],
      entitlement_kind: ["hours", "visit"],
      membership_plan_kind: ["monthly", "annual", "day_pass", "punch_card"],
      membership_status: ["active", "frozen", "cancelled"],
      notification_kind: [
        "booking_confirmed",
        "booking_cancelled",
        "booking_moved",
        "booking_reminder",
        "membership_expiring",
        "waitlist_promoted",
        "session_cancelled",
        "subscription_due",
      ],
      org_member_status: ["active", "inactive"],
      org_role: ["owner", "admin", "staff", "coach", "member"],
      org_status: ["active", "suspended", "archived"],
      payment_method: ["cash", "card", "ewallet", "bank_transfer"],
      platform_payment_method: [
        "bank_transfer",
        "cash",
        "e_wallet",
        "card",
        "other",
      ],
      price_audience: ["member", "non_member"],
    },
  },
} as const

