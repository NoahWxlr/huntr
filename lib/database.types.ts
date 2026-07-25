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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      api_keys: {
        Row: {
          created_at: string
          id: string
          key_ciphertext: string
          key_last4: string
          provider: Database["public"]["Enums"]["key_provider"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          key_ciphertext: string
          key_last4: string
          provider: Database["public"]["Enums"]["key_provider"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_ciphertext?: string
          key_last4?: string
          provider?: Database["public"]["Enums"]["key_provider"]
          user_id?: string
        }
        Relationships: []
      }
      application_answers: {
        Row: {
          answer: string
          created_at: string
          id: string
          is_template: boolean
          job_id: string | null
          question: string
          updated_at: string
          user_id: string
        }
        Insert: {
          answer?: string
          created_at?: string
          id?: string
          is_template?: boolean
          job_id?: string | null
          question: string
          updated_at?: string
          user_id: string
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          is_template?: boolean
          job_id?: string | null
          question?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_answers_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          ats_slug: string
          ats_type: Database["public"]["Enums"]["ats_type"]
          careers_url: string | null
          created_at: string
          discovered_via: Database["public"]["Enums"]["job_source"] | null
          id: string
          name: string
          verified_at: string | null
        }
        Insert: {
          ats_slug: string
          ats_type: Database["public"]["Enums"]["ats_type"]
          careers_url?: string | null
          created_at?: string
          discovered_via?: Database["public"]["Enums"]["job_source"] | null
          id?: string
          name: string
          verified_at?: string | null
        }
        Update: {
          ats_slug?: string
          ats_type?: Database["public"]["Enums"]["ats_type"]
          careers_url?: string | null
          created_at?: string
          discovered_via?: Database["public"]["Enums"]["job_source"] | null
          id?: string
          name?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      company_watchlist: {
        Row: {
          company_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_watchlist_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      job_user_state: {
        Row: {
          created_at: string
          date_applied: string | null
          job_id: string
          match_reason: Json | null
          matched_config_id: string | null
          notes: string | null
          resume_id: string | null
          status: Database["public"]["Enums"]["user_job_status"]
          status_changed_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date_applied?: string | null
          job_id: string
          match_reason?: Json | null
          matched_config_id?: string | null
          notes?: string | null
          resume_id?: string | null
          status?: Database["public"]["Enums"]["user_job_status"]
          status_changed_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date_applied?: string | null
          job_id?: string
          match_reason?: Json | null
          matched_config_id?: string | null
          notes?: string | null
          resume_id?: string | null
          status?: Database["public"]["Enums"]["user_job_status"]
          status_changed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_user_state_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_user_state_matched_config_id_fkey"
            columns: ["matched_config_id"]
            isOneToOne: false
            referencedRelation: "search_configs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_user_state_resume_id_fkey"
            columns: ["resume_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          company_id: string | null
          company_name: string
          company_title_hash: string
          created_at: string
          description_md: string | null
          external_id: string | null
          first_seen_at: string
          id: string
          last_checked_at: string | null
          last_seen_at: string
          liveness: Database["public"]["Enums"]["job_liveness"]
          location_raw: string | null
          posted_at: string | null
          raw: Json | null
          salary_currency: string | null
          salary_max: number | null
          salary_min: number | null
          source: Database["public"]["Enums"]["job_source"]
          title: string
          url: string
          url_hash: string
          work_type: Database["public"]["Enums"]["work_type"]
        }
        Insert: {
          company_id?: string | null
          company_name: string
          company_title_hash: string
          created_at?: string
          description_md?: string | null
          external_id?: string | null
          first_seen_at?: string
          id?: string
          last_checked_at?: string | null
          last_seen_at?: string
          liveness?: Database["public"]["Enums"]["job_liveness"]
          location_raw?: string | null
          posted_at?: string | null
          raw?: Json | null
          salary_currency?: string | null
          salary_max?: number | null
          salary_min?: number | null
          source: Database["public"]["Enums"]["job_source"]
          title: string
          url: string
          url_hash: string
          work_type?: Database["public"]["Enums"]["work_type"]
        }
        Update: {
          company_id?: string | null
          company_name?: string
          company_title_hash?: string
          created_at?: string
          description_md?: string | null
          external_id?: string | null
          first_seen_at?: string
          id?: string
          last_checked_at?: string | null
          last_seen_at?: string
          liveness?: Database["public"]["Enums"]["job_liveness"]
          location_raw?: string | null
          posted_at?: string | null
          raw?: Json | null
          salary_currency?: string | null
          salary_max?: number | null
          salary_min?: number | null
          source?: Database["public"]["Enums"]["job_source"]
          title?: string
          url?: string
          url_hash?: string
          work_type?: Database["public"]["Enums"]["work_type"]
        }
        Relationships: [
          {
            foreignKeyName: "jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          default_model: string
          email: string | null
          full_name: string | null
          id: string
          linkedin_url: string | null
          location: string | null
          phone: string | null
          portfolio_url: string | null
          updated_at: string
          website_url: string | null
          work_authorization: string | null
        }
        Insert: {
          created_at?: string
          default_model?: string
          email?: string | null
          full_name?: string | null
          id: string
          linkedin_url?: string | null
          location?: string | null
          phone?: string | null
          portfolio_url?: string | null
          updated_at?: string
          website_url?: string | null
          work_authorization?: string | null
        }
        Update: {
          created_at?: string
          default_model?: string
          email?: string | null
          full_name?: string | null
          id?: string
          linkedin_url?: string | null
          location?: string | null
          phone?: string | null
          portfolio_url?: string | null
          updated_at?: string
          website_url?: string | null
          work_authorization?: string | null
        }
        Relationships: []
      }
      resumes: {
        Row: {
          base_resume_id: string | null
          created_at: string
          id: string
          job_id: string | null
          kind: Database["public"]["Enums"]["resume_kind"]
          markdown: string
          model_used: string | null
          pdf_path: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          base_resume_id?: string | null
          created_at?: string
          id?: string
          job_id?: string | null
          kind: Database["public"]["Enums"]["resume_kind"]
          markdown?: string
          model_used?: string | null
          pdf_path?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          base_resume_id?: string | null
          created_at?: string
          id?: string
          job_id?: string | null
          kind?: Database["public"]["Enums"]["resume_kind"]
          markdown?: string
          model_used?: string | null
          pdf_path?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resumes_base_resume_id_fkey"
            columns: ["base_resume_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumes_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      scrape_runs: {
        Row: {
          finished_at: string | null
          id: string
          started_at: string
          stats: Json | null
          trigger: string
          user_id: string | null
        }
        Insert: {
          finished_at?: string | null
          id?: string
          started_at?: string
          stats?: Json | null
          trigger: string
          user_id?: string | null
        }
        Update: {
          finished_at?: string | null
          id?: string
          started_at?: string
          stats?: Json | null
          trigger?: string
          user_id?: string | null
        }
        Relationships: []
      }
      scrape_tasks: {
        Row: {
          attempts: number
          claimed_at: string | null
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          payload: Json
          run_id: string | null
          source: Database["public"]["Enums"]["job_source"]
          status: string
        }
        Insert: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          payload: Json
          run_id?: string | null
          source: Database["public"]["Enums"]["job_source"]
          status?: string
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          payload?: Json
          run_id?: string | null
          source?: Database["public"]["Enums"]["job_source"]
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "scrape_tasks_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "scrape_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      search_configs: {
        Row: {
          created_at: string
          exclude_keywords: string[]
          id: string
          include_no_salary: boolean
          is_active: boolean
          locations: Json
          name: string
          role_keywords: string[]
          salary_floor: number | null
          sources_enabled: Database["public"]["Enums"]["job_source"][]
          updated_at: string
          user_id: string
          work_types: Database["public"]["Enums"]["work_type"][]
        }
        Insert: {
          created_at?: string
          exclude_keywords?: string[]
          id?: string
          include_no_salary?: boolean
          is_active?: boolean
          locations?: Json
          name?: string
          role_keywords?: string[]
          salary_floor?: number | null
          sources_enabled?: Database["public"]["Enums"]["job_source"][]
          updated_at?: string
          user_id: string
          work_types?: Database["public"]["Enums"]["work_type"][]
        }
        Update: {
          created_at?: string
          exclude_keywords?: string[]
          id?: string
          include_no_salary?: boolean
          is_active?: boolean
          locations?: Json
          name?: string
          role_keywords?: string[]
          salary_floor?: number | null
          sources_enabled?: Database["public"]["Enums"]["job_source"][]
          updated_at?: string
          user_id?: string
          work_types?: Database["public"]["Enums"]["work_type"][]
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_company: {
        Args: {
          p_ats_slug: string
          p_ats_type: Database["public"]["Enums"]["ats_type"]
          p_careers_url?: string
          p_name: string
        }
        Returns: {
          ats_slug: string
          ats_type: Database["public"]["Enums"]["ats_type"]
          careers_url: string | null
          created_at: string
          discovered_via: Database["public"]["Enums"]["job_source"] | null
          id: string
          name: string
          verified_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "companies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_scrape_tasks: {
        Args: { p_limit: number }
        Returns: {
          attempts: number
          claimed_at: string | null
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          payload: Json
          run_id: string | null
          source: Database["public"]["Enums"]["job_source"]
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "scrape_tasks"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      enqueue_scrape_tasks: { Args: { p_user_id?: string }; Returns: number }
      request_scrape: { Args: never; Returns: number }
      upsert_jobs: {
        Args: { p_rows: Json }
        Returns: {
          id: string
          title: string
          location_raw: string | null
          work_type: Database["public"]["Enums"]["work_type"]
          salary_max: number | null
        }[]
      }
    }
    Enums: {
      ats_type:
        | "greenhouse"
        | "lever"
        | "ashby"
        | "smartrecruiters"
        | "workable"
      job_liveness: "live" | "dead" | "unknown"
      job_source:
        | "greenhouse"
        | "lever"
        | "ashby"
        | "smartrecruiters"
        | "workable"
        | "adzuna"
        | "jsearch"
        | "jobspy"
        | "manual"
      key_provider: "anthropic" | "adzuna" | "jsearch"
      resume_kind: "base" | "tailored"
      user_job_status: "new" | "saved" | "applied" | "dismissed"
      work_type: "remote" | "hybrid" | "onsite" | "unknown"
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
      ats_type: ["greenhouse", "lever", "ashby", "smartrecruiters", "workable"],
      job_liveness: ["live", "dead", "unknown"],
      job_source: [
        "greenhouse",
        "lever",
        "ashby",
        "smartrecruiters",
        "workable",
        "adzuna",
        "jsearch",
        "jobspy",
        "manual",
      ],
      key_provider: ["anthropic", "adzuna", "jsearch"],
      resume_kind: ["base", "tailored"],
      user_job_status: ["new", "saved", "applied", "dismissed"],
      work_type: ["remote", "hybrid", "onsite", "unknown"],
    },
  },
} as const
