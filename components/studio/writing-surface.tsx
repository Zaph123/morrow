"use client"

import { useEffect, useId, useState, type ReactNode } from "react"
import Link from "next/link"
import { MessageCircle } from "lucide-react"

import { Breadcrumb } from "@/components/arc/breadcrumb/breadcrumb"
import { CopyButton } from "@/components/arc/copy-button/copy-button"
import { Select as ArcSelect } from "@/components/arc/select/select"
import SegmentedControl from "@/components/arc/segmented-control/segmented-control"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/arc/tabs/tabs"
import { DiscussContent, DiscussDock } from "@/components/studio/discuss-panel"
import { SaveStatus, type SaveStatusKind } from "@/components/workspace/save-status"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

export type WritingPlatformOption = { value: string; label: string }

type WritingSurfaceProps = {
  parentLabel: string
  backHref: string
  backLabel: string
  description?: string
  titlePlaceholder?: string
  title: string
  body: string
  platform: string | null
  platformOptions: WritingPlatformOption[]
  onTitleChange: (value: string) => void
  onBodyChange: (value: string) => void
  onPlatformChange: (value: string) => void
  sourcePanel?: ReactNode
  sourceUnavailable?: ReactNode
  notice?: ReactNode
  saveLabel: string
  saveDisabled: boolean
  onSave: () => void
  saveStatus: SaveStatusKind
  saveError: string | null
}

export function WritingSurface({
  parentLabel,
  backHref,
  backLabel,
  description,
  titlePlaceholder,
  title,
  body,
  platform,
  platformOptions,
  onTitleChange,
  onBodyChange,
  onPlatformChange,
  sourcePanel,
  sourceUnavailable,
  notice,
  saveLabel,
  saveDisabled,
  onSave,
  saveStatus,
  saveError,
}: WritingSurfaceProps) {
  const titleId = useId()
  const platformId = useId()
  const bodyId = useId()
  const descriptionId = useId()
  const discussId = useId()
  const [desktopDiscussOpen, setDesktopDiscussOpen] = useState(true)
  const [discussPrompt, setDiscussPrompt] = useState("")
  const [activeView, setActiveView] = useState("write")
  const isBlankDraft = !title.trim() && !body.trim()
  const compactSaveLabel = saveLabel === "Save changes" || saveLabel === "Save draft" ? "Save" : saveLabel

  useEffect(() => {
    const desktopViewport = window.matchMedia("(min-width: 768px)")
    const showWritingView = () => {
      if (desktopViewport.matches) setActiveView("write")
    }
    showWritingView()
    desktopViewport.addEventListener("change", showWritingView)
    return () => desktopViewport.removeEventListener("change", showWritingView)
  }, [])

  return (
    <section className="studio-writing-surface" aria-label="Draft editor">
      <div className={`studio-editor-composition${desktopDiscussOpen ? " has-discuss" : ""}`}>
        <div className="studio-editor-main">
        <header className="studio-editor-toolbar">
        {description && <span className="sr-only" id={descriptionId}>{description}</span>}
        <div className="studio-editor-identity">
          <Link className="studio-editor-back" href={backHref} aria-label={backLabel}>
            <span aria-hidden="true">←</span>
          </Link>
          <div className="studio-editor-heading">
            <label className="sr-only" htmlFor={titleId}>Draft title</label>
            <Breadcrumb
              items={[
                { label: parentLabel, href: backHref },
                {
                  label: title || titlePlaceholder || "Untitled draft",
                  content: (
                    <Input
                      id={titleId}
                      className="studio-editor-title"
                      value={title}
                      onChange={(event) => onTitleChange(event.target.value)}
                      size={Math.max(8, Math.min((title || titlePlaceholder || "Untitled draft").length, 40))}
                      placeholder={titlePlaceholder || "Untitled draft"}
                      aria-describedby={description ? descriptionId : undefined}
                      autoComplete="off"
                    />
                  ),
                },
              ]}
              ariaLabel="Draft location"
            />
          </div>
        </div>

        <div className="studio-editor-actions">
          <SaveStatus status={saveStatus} error={saveError} className="studio-editor-save-status" />
          <CopyButton
            value={body}
            disabled={!body.trim()}
            className="studio-editor-copy"
          />
          <Button type="button" onClick={onSave} disabled={saveDisabled} aria-label={saveLabel}>
            <span className="studio-save-label-full">{saveLabel}</span>
            <span className="studio-save-label-compact">{compactSaveLabel}</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="studio-discuss-toggle"
            aria-expanded={desktopDiscussOpen}
            aria-controls={discussId}
            onClick={() => setDesktopDiscussOpen((open) => !open)}
          >
            <MessageCircle aria-hidden="true" />
            Discuss
            <span className="studio-discuss-status-dot" aria-hidden="true" />
          </Button>
        </div>
        </header>

        <Tabs value={activeView} onValueChange={setActiveView} className="studio-editor-views">
          <TabsList className="studio-editor-view-tabs" aria-label="Editor view">
            <TabsTrigger value="write" className="studio-editor-view-tab">Write</TabsTrigger>
            <TabsTrigger value="discuss" className="studio-editor-view-tab">
              Discuss <span className="studio-discuss-status-dot" aria-hidden="true" />
            </TabsTrigger>
          </TabsList>
          <TabsContent value="write" className="studio-editor-view-panel">
      <div className="studio-platform-row">
        <SegmentedControl
          className="studio-platform-control-desktop"
          label="Platform"
          value={platform ?? "__none"}
          onValueChange={(value) => onPlatformChange(value === "__none" ? "" : value)}
          options={platformOptions.map((option) => ({
            value: option.value || "__none",
            label: option.label,
          }))}
        />
        <div className="studio-platform-control-mobile">
          <ArcSelect
            id={platformId}
            label="Platform"
            className="studio-platform-select-trigger"
            value={platform || "__none"}
            onValueChange={(value) => onPlatformChange(value === "__none" ? "" : value)}
            options={platformOptions.map((option) => ({
              value: option.value || "__none",
              label: option.label,
            }))}
          />
        </div>
      </div>

      <section className="studio-writing-card" aria-label="Draft content">
        {notice}
        {sourceUnavailable}
        {sourcePanel}
        <label className="sr-only" htmlFor={bodyId}>Draft content</label>
        <Textarea
          id={bodyId}
          className="studio-writing-body"
          value={body}
          onChange={(event) => onBodyChange(event.target.value)}
          placeholder="Start writing..."
          spellCheck
        />
        <footer className="studio-writing-footer">
          <span>Draft</span>
          <span aria-label={`${body.length} characters`}>{body.length} characters</span>
        </footer>
      </section>
          </TabsContent>
          <TabsContent value="discuss" className="studio-editor-view-panel">
            <DiscussContent
              id={`${discussId}-mobile`}
              isBlankDraft={isBlankDraft}
              prompt={discussPrompt}
              onPromptChange={setDiscussPrompt}
            />
          </TabsContent>
        </Tabs>
        </div>
        <DiscussDock
          id={discussId}
          hidden={!desktopDiscussOpen}
          isBlankDraft={isBlankDraft}
          prompt={discussPrompt}
          onPromptChange={setDiscussPrompt}
          onClose={() => setDesktopDiscussOpen(false)}
        />
      </div>
    </section>
  )
}

export function StudioEditorSkeleton({ label = "Loading draft editor" }: { label?: string }) {
  return (
    <section className="studio-writing-surface" aria-busy="true" aria-label={label}>
      <span className="sr-only" role="status">{label}</span>
      <div className="studio-editor-toolbar" aria-hidden="true">
        <div className="studio-editor-skeleton studio-editor-skeleton-title" />
        <div className="studio-editor-skeleton studio-editor-skeleton-actions" />
      </div>
      <div className="studio-platform-row" aria-hidden="true">
        <div className="studio-editor-skeleton studio-editor-skeleton-platform" />
      </div>
      <div className="studio-editor-skeleton studio-editor-skeleton-paper" aria-hidden="true">
        <div className="studio-editor-skeleton studio-editor-skeleton-line" />
        <div className="studio-editor-skeleton studio-editor-skeleton-line short" />
      </div>
    </section>
  )
}

type WritingStateProps = {
  parentLabel: string
  backHref: string
  backLabel: string
  title: string
  message: string
  actionLabel?: string
  onAction?: () => void
  actionHref?: string
}

export function WritingSurfaceState({
  parentLabel,
  backHref,
  backLabel,
  title,
  message,
  actionLabel,
  onAction,
  actionHref,
}: WritingStateProps) {
  return (
    <section className="studio-writing-surface">
      <header className="studio-editor-toolbar">
        <div className="studio-editor-identity">
          <Link className="studio-editor-back" href={backHref} aria-label={backLabel}>
            <span aria-hidden="true">←</span>
          </Link>
          <div className="studio-editor-heading">
            <Breadcrumb items={[{ label: parentLabel, href: backHref }]} ariaLabel="Draft location" />
            <h1 className="studio-editor-state-heading">{title}</h1>
          </div>
        </div>
      </header>
      <div className="studio-editor-state">
        <p role="alert">{message}</p>
        {actionLabel && actionHref && (
          <Link className={buttonVariants({ className: "mt-5" })} href={actionHref}>{actionLabel}</Link>
        )}
        {actionLabel && onAction && (
          <Button type="button" variant="secondary" className="mt-5" onClick={onAction}>{actionLabel}</Button>
        )}
      </div>
    </section>
  )
}
