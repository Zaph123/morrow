"use client"

import { ArrowUp, MessageCircle, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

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
    <div className="studio-discuss-composer">
      <label className="sr-only" htmlFor={`${id}-prompt`}>Message</label>
      <Textarea
        id={`${id}-prompt`}
        className="studio-discuss-prompt"
        value={prompt}
        onChange={(event) => onPromptChange(event.target.value)}
        placeholder="Write a question or thought..."
        rows={3}
        aria-describedby={availabilityId}
      />
      <div className="studio-discuss-composer-footer">
        <p id={availabilityId}>AI isn’t configured, so messages can’t be sent.</p>
        <Button
          type="button"
          variant="secondary"
          size="icon"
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
      <div className="studio-discuss-content" data-conversation-state="new">
        <div className="studio-discuss-thread studio-discuss-thread--new" aria-label="New conversation">
          <div className="studio-discuss-invitation">
            <span className="studio-discuss-mark" aria-hidden="true"><MessageCircle /></span>
            <h3>What would you like to work on?</h3>
            {composer}
            <div className="studio-discuss-suggestions" aria-label="Suggested prompts">
              {suggestions.map((suggestion) => (
                <button
                  className="studio-discuss-suggestion"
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
    <div className="studio-discuss-content" data-conversation-state="populated">
      <div className="studio-discuss-thread" aria-label="Conversation">
        <div className="studio-discuss-messages">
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
    <aside className="studio-discuss-dock" id={id} hidden={hidden} aria-labelledby={`${id}-title`}>
      <header className="studio-discuss-dock-header">
        <h2 id={`${id}-title`}>Discuss</h2>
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
