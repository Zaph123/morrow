"use client"

import { ArrowUp, MessageCircle, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

import styles from "./discuss-panel.module.css"

export type DiscussMessage = {
  id: string
  role: "user" | "assistant"
  text: string
  proposal?: string
}

type DiscussContentProps = {
  id: string
  isBlankDraft: boolean
  prompt: string
  onPromptChange: (value: string) => void
  messages?: DiscussMessage[]
}

export function DiscussContent({
  id,
  isBlankDraft,
  prompt,
  onPromptChange,
  messages = [],
}: DiscussContentProps) {
  const availabilityId = `${id}-availability`
  const suggestions = isBlankDraft
    ? ["Explore an idea", "Find an opening", "Outline a post"]
    : ["Strengthen the opening", "Make this clearer", "Explore another angle"]
  const isNewConversation = messages.length === 0

  const composer = (
    <div className={cn(
      "studio-discuss-composer flex-none rounded-xl border border-border bg-card p-3 has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-ring has-[textarea:focus-visible]:outline-offset-2",
      !isNewConversation && "md:m-3",
    )}>
      <label className="sr-only" htmlFor={`${id}-prompt`}>Message</label>
      <Textarea
        id={`${id}-prompt`}
        className="studio-discuss-prompt block min-h-[4.5rem] max-h-48 w-full resize-y rounded-none border-0 bg-transparent p-2 text-sm leading-[1.5] shadow-none outline-none placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
        value={prompt}
        onChange={(event) => onPromptChange(event.target.value)}
        placeholder="Write a question or thought..."
        rows={3}
        aria-describedby={availabilityId}
      />
      <div className="studio-discuss-composer-footer flex items-center justify-between gap-2 border-t border-border px-1 pt-2">
        <p className="m-0 min-w-0 text-xs leading-[1.45] text-muted-foreground" id={availabilityId}>AI isn’t configured, so messages can’t be sent.</p>
        <Button
          type="button"
          variant="secondary"
          size="icon"
          className="flex-none"
          disabled
          aria-label="Send message. AI discussion is unavailable."
          title="AI discussion is unavailable"
        >
          <ArrowUp aria-hidden="true" />
        </Button>
      </div>
    </div>
  )

  if (isNewConversation) {
    return (
      <div className={cn("studio-discuss-content flex min-w-0 min-h-0 flex-1 flex-col overflow-hidden max-[767px]:rounded-xl max-[767px]:border max-[767px]:border-border max-[767px]:bg-card", styles.content)} data-conversation-state="new">
        <div className="studio-discuss-thread studio-discuss-thread--new flex min-w-0 min-h-0 flex-1 items-center justify-center overflow-y-auto overscroll-contain p-6 max-[767px]:p-5 md:px-5 md:py-6" aria-label="New conversation">
          <div className="studio-discuss-invitation my-auto flex w-full max-w-[26rem] flex-col items-stretch gap-4 max-[767px]:gap-3 md:max-h-full">
            <span className="studio-discuss-mark grid size-10 place-items-center rounded-full bg-muted text-foreground" aria-hidden="true"><MessageCircle className="size-5" /></span>
            <h3 className="m-0 text-xl leading-[1.5] font-medium">What would you like to work on?</h3>
            {composer}
            <div className="studio-discuss-suggestions grid gap-0.5" aria-label="Suggested prompts">
              {suggestions.map((suggestion) => (
                <button
                  className="studio-discuss-suggestion min-h-11 cursor-pointer border-0 border-b border-border bg-transparent px-1 py-2 text-left text-sm text-foreground last:border-b-0 hover:text-muted-foreground focus-visible:relative focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1"
                  type="button"
                  key={suggestion}
                  onClick={() => onPromptChange(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={cn("studio-discuss-content flex min-w-0 min-h-0 flex-1 flex-col overflow-hidden max-[767px]:rounded-xl max-[767px]:border max-[767px]:border-border max-[767px]:bg-card", styles.content)} data-conversation-state="populated">
      <div className="studio-discuss-thread min-w-0 min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label="Conversation">
        <div className="studio-discuss-messages grid content-start gap-5 p-5">
          {messages.map((message) => (
            <article className={`studio-discuss-message studio-discuss-message--${message.role}`} key={message.id}>
              <p>{message.text}</p>
              {message.proposal && (
                <section className="studio-discuss-proposal" aria-label="Suggested edit, not in your draft">
                  <p className="studio-discuss-proposal-label">Suggested edit · Not in your draft</p>
                  <p>{message.proposal}</p>
                </section>
              )}
            </article>
          ))}
        </div>
      </div>
      {composer}
    </div>
  )
}

export function DiscussDock({
  id,
  hidden,
  isBlankDraft,
  prompt,
  onPromptChange,
  onClose,
  messages,
}: DiscussContentProps & { hidden: boolean; onClose: () => void }) {
  return (
    <aside className={cn("studio-discuss-dock hidden min-w-0 min-h-0 flex-col overflow-hidden bg-card md:flex md:border-0 md:border-l md:border-border md:rounded-none", styles.dock)} id={id} hidden={hidden} aria-labelledby={`${id}-title`}>
      <header className="studio-discuss-dock-header flex min-h-14 flex-none items-center justify-between gap-3 border-b border-border py-2 pr-3 pl-4">
        <h2 className="m-0 text-base font-medium" id={`${id}-title`}>Discuss</h2>
        <Button type="button" variant="ghost" size="icon" aria-label="Close Discuss panel" onClick={onClose}>
          <X aria-hidden="true" />
        </Button>
      </header>
      <DiscussContent
        id={`${id}-desktop`}
        isBlankDraft={isBlankDraft}
        prompt={prompt}
        onPromptChange={onPromptChange}
        messages={messages}
      />
    </aside>
  )
}
