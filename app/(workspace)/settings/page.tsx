import type { Metadata } from "next"

import { PageHeader } from "@/components/layout/page-header"
import { PlaceholderState } from "@/components/layout/placeholder-state"
import { getSupabaseConfigStatus } from "@/lib/supabase/config"

export const metadata: Metadata = {
  title: "You",
}

export default function SettingsPage() {
  const supabaseStatus = getSupabaseConfigStatus()
  const integrationBody = supabaseStatus.configured
    ? "Supabase client settings are present. This build does not use them for authentication or cloud saving; your existing manual workflows still save on this device."
    : "Supabase client settings are missing or invalid. Authentication and cloud saving are unavailable; your existing manual workflows still save on this device."

  return (
    <div>
      <PageHeader
        title="You"
        description="Account controls, provider configuration, and export options will live here when those integrations exist."
      />

      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Appearance: Light.</p>
        <PlaceholderState
          title={supabaseStatus.configured ? "Supabase client settings present" : "Supabase not configured"}
          body={integrationBody}
          note="AI provider setup is also unavailable. No client setup creates a session or sends workspace data."
        />

        <PlaceholderState
          title="Data ownership"
          body="Export and backup will be added so your ideas, content, and Brand Brain stay portable. Reliable saving comes before sophisticated recovery tools."
        />
      </div>
    </div>
  )
}
