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
import styles from "./writing-surface.module.css"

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
    <section className={`studio-writing-surface ${styles.editorSurface} mx-auto w-full min-w-0 max-w-[47.5rem] pb-5 max-md:pb-4`} aria-label="Draft editor">
      <div className={`studio-editor-composition ${styles.composition} block min-w-0 md:grid md:h-full md:w-full md:grid-cols-[minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]${desktopDiscussOpen ? ` has-discuss ${styles.compositionWithDiscuss}` : ""}`}>
        <div className="studio-editor-main flex min-w-0 flex-col md:h-full md:min-h-0 md:px-4 md:py-5">
        <header className="studio-editor-toolbar flex min-w-0 flex-col justify-between gap-3 md:flex-none min-[1180px]:flex-row min-[1180px]:items-center min-[1180px]:gap-4">
        {description && <span className="sr-only" id={descriptionId}>{description}</span>}
        <div className="studio-editor-identity flex w-full min-w-0 flex-1 items-center gap-2 min-[1180px]:gap-3">
          <Link className="studio-editor-back hidden size-11 shrink-0 place-items-center rounded-[var(--radius-row)] text-2xl text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:grid" href={backHref} aria-label={backLabel}>
            <span aria-hidden="true">←</span>
          </Link>
          <div className={`studio-editor-heading flex min-w-0 flex-1 items-center ${styles.editorHeading}`}>
            <label className="sr-only" htmlFor={titleId}>Draft title</label>
            <Breadcrumb
              items={[
                { label: parentLabel, href: backHref },
                {
                  label: title || titlePlaceholder || "Untitled draft",
                  content: (
                    <Input
                      id={titleId}
                      className="studio-editor-title w-auto min-w-0 max-w-[min(32rem,40vw)] rounded-[var(--radius-row)] border-0 bg-transparent px-1 text-[13px]! leading-[18px] font-medium [field-sizing:content] placeholder:text-foreground hover:border-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:h-8 max-md:max-w-[56vw] max-md:text-lg md:h-7"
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

        <div className="studio-editor-actions flex w-full min-w-0 items-center gap-2 min-[768px]:max-[1179px]:flex-wrap min-[768px]:max-[1179px]:gap-2 min-[1180px]:w-auto min-[1180px]:gap-3">
          <SaveStatus status={saveStatus} error={saveError} className="studio-editor-save-status min-w-0 flex-1 text-left whitespace-normal min-[768px]:max-[1179px]:mr-auto min-[1180px]:flex-none min-[1180px]:text-right min-[1180px]:whitespace-nowrap" />
          <CopyButton
            value={body}
            disabled={!body.trim()}
            className="studio-editor-copy min-h-10 flex-none max-md:size-11 max-md:justify-center max-md:p-0 max-md:[&_.morrow-copy-button__label]:hidden"
          />
          <Button type="button" onClick={onSave} disabled={saveDisabled} aria-label={saveLabel}>
            <span className="studio-save-label-full hidden min-[1351px]:inline">{saveLabel}</span>
            <span className="studio-save-label-compact inline min-[1351px]:hidden">{compactSaveLabel}</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="studio-discuss-toggle hidden flex-none gap-2 motion-reduce:transform-none motion-reduce:transition-none motion-reduce:active:transform-none md:inline-flex"
            aria-expanded={desktopDiscussOpen}
            aria-controls={discussId}
            onClick={() => setDesktopDiscussOpen((open) => !open)}
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            Discuss
            <span className="studio-discuss-status-dot size-[0.45rem] flex-none rounded-full bg-muted-foreground" aria-hidden="true" />
          </Button>
        </div>
        </header>

        <Tabs value={activeView} onValueChange={setActiveView} className="studio-editor-views flex min-w-0 min-h-0 flex-1 flex-col">
          <TabsList className="studio-editor-view-tabs my-3 grid grid-cols-2 gap-1 rounded-[var(--radius-control)] border border-border bg-muted p-1 md:hidden" aria-label="Editor view">
            <TabsTrigger value="write" className="studio-editor-view-tab inline-flex min-h-11 items-center justify-center gap-2 rounded-[calc(var(--radius-control)-3px)] bg-transparent text-sm text-muted-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-[0_1px_2px_rgb(18_19_22/8%)]">Write</TabsTrigger>
            <TabsTrigger value="discuss" className="studio-editor-view-tab inline-flex min-h-11 items-center justify-center gap-2 rounded-[calc(var(--radius-control)-3px)] bg-transparent text-sm text-muted-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-[0_1px_2px_rgb(18_19_22/8%)]">
              Discuss <span className="studio-discuss-status-dot size-[0.45rem] flex-none rounded-full bg-muted-foreground" aria-hidden="true" />
            </TabsTrigger>
          </TabsList>
          <TabsContent value="write" className="studio-editor-view-panel min-h-0 flex-1 flex-col data-[state=active]:block data-[state=inactive]:hidden md:data-[state=active]:flex">
      <div className="studio-platform-row mt-3 mb-[1.375rem] flex justify-center md:mt-4 md:mb-5 max-md:mb-2">
        <SegmentedControl
          className="studio-platform-control-desktop min-w-0 max-md:hidden!"
          label="Platform"
          value={platform ?? "__none"}
          onValueChange={(value) => onPlatformChange(value === "__none" ? "" : value)}
          options={platformOptions.map((option) => ({
            value: option.value || "__none",
            label: option.label,
          }))}
        />
        <div className="studio-platform-control-mobile hidden w-full max-w-[10rem] max-md:block">
          <ArcSelect
            id={platformId}
            label="Platform"
            className="studio-platform-select-trigger w-full max-w-[13rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            value={platform || "__none"}
            onValueChange={(value) => onPlatformChange(value === "__none" ? "" : value)}
            options={platformOptions.map((option) => ({
              value: option.value || "__none",
              label: option.label,
            }))}
          />
        </div>
      </div>

      <section className="studio-writing-card flex min-w-0 min-h-[23rem] flex-col rounded-[var(--radius-dialog)] border border-border bg-card px-6 pt-5 pb-4 md:flex-[0_1_23rem] max-md:min-h-[17rem] max-md:rounded-[var(--radius-panel)] max-md:p-4" aria-label="Draft content">
        {notice}
        {sourceUnavailable}
        {sourcePanel}
        <label className="sr-only" htmlFor={bodyId}>Draft content</label>
        <Textarea
          id={bodyId}
          className="studio-writing-body min-w-0 min-h-32 flex-1 resize-none rounded-none border-0 border-transparent bg-transparent px-1 py-3 text-lg leading-[1.65] shadow-none placeholder:text-muted-foreground focus:border-transparent focus:outline-none focus:ring-0 focus-visible:border-transparent focus-visible:outline-none focus-visible:ring-0 max-md:px-0 max-md:text-base"
          value={body}
          onChange={(event) => onBodyChange(event.target.value)}
          placeholder="Start writing..."
          spellCheck
        />
        <footer className="studio-writing-footer flex justify-between gap-3 border-t border-border pt-3 text-xs leading-5 text-muted-foreground max-md:text-xs">
          <span>Draft</span>
          <span aria-label={`${body.length} characters`}>{body.length} characters</span>
        </footer>
      </section>
          </TabsContent>
          <TabsContent value="discuss" className={`studio-editor-view-panel ${styles.discussViewPanel} min-h-0 flex-1 flex-col data-[state=active]:block data-[state=inactive]:hidden md:data-[state=active]:flex`}>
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
    <section className="studio-writing-surface mx-auto w-full min-w-0 max-w-[47.5rem] pb-5 max-md:pb-4" aria-busy="true" aria-label={label}>
      <span className="sr-only" role="status">{label}</span>
      <div className="studio-editor-toolbar flex min-w-0 flex-col justify-between gap-3 md:flex-none min-[1180px]:flex-row min-[1180px]:items-center min-[1180px]:gap-4" aria-hidden="true">
        <div className="studio-editor-skeleton studio-editor-skeleton-title h-8 w-[min(24rem,40vw)] rounded-[var(--radius-row)] bg-[color-mix(in_srgb,var(--muted)_82%,var(--card))] max-md:w-[55%]" />
        <div className="studio-editor-skeleton studio-editor-skeleton-actions h-10 w-64 rounded-[var(--radius-row)] bg-[color-mix(in_srgb,var(--muted)_82%,var(--card))] max-md:w-full" />
      </div>
      <div className="studio-platform-row mt-3 mb-[1.375rem] flex justify-center md:mt-4 md:mb-5 max-md:mb-2" aria-hidden="true">
        <div className="studio-editor-skeleton studio-editor-skeleton-platform h-10 w-44 rounded-[var(--radius-row)] bg-[color-mix(in_srgb,var(--muted)_82%,var(--card))]" />
      </div>
      <div className="studio-editor-skeleton studio-editor-skeleton-paper flex min-h-[23rem] flex-col gap-3 rounded-[var(--radius-dialog)] border border-border bg-card p-6 max-md:min-h-[17rem] max-md:p-4" aria-hidden="true">
        <div className="studio-editor-skeleton studio-editor-skeleton-line h-4 w-[74%] rounded-[var(--radius-row)] bg-[color-mix(in_srgb,var(--muted)_82%,var(--card))]" />
        <div className="studio-editor-skeleton studio-editor-skeleton-line short h-4 w-[42%] rounded-[var(--radius-row)] bg-[color-mix(in_srgb,var(--muted)_82%,var(--card))]" />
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
    <section className={`studio-writing-surface ${styles.stateSurface} mx-auto w-full min-w-0 max-w-[47.5rem] pb-5 max-md:pb-4`}>
      <header className="studio-editor-toolbar flex min-w-0 flex-col justify-between gap-3 md:flex-none min-[1180px]:flex-row min-[1180px]:items-center min-[1180px]:gap-4">
        <div className="studio-editor-identity flex w-full min-w-0 flex-1 items-center gap-2 min-[1180px]:gap-3">
          <Link className="studio-editor-back hidden size-11 shrink-0 place-items-center rounded-[var(--radius-row)] text-2xl text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:grid" href={backHref} aria-label={backLabel}>
            <span aria-hidden="true">←</span>
          </Link>
          <div className={`studio-editor-heading flex min-w-0 flex-1 items-center ${styles.editorHeading}`}>
            <Breadcrumb items={[{ label: parentLabel, href: backHref }]} ariaLabel="Draft location" />
            <h1 className="studio-editor-state-heading min-w-0 text-lg font-medium">{title}</h1>
          </div>
        </div>
      </header>
      <div className="studio-editor-state mt-5 flex min-h-56 flex-col justify-center rounded-[var(--radius-dialog)] border border-border bg-card p-6">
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
