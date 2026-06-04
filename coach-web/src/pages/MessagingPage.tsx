import { useState } from "react";
import { Avatar } from "../components/Avatar";
import { PlaceholderBanner } from "../components/PlaceholderBanner";
import { CONVERSATIONS } from "../mock/data";

export function MessagingPage() {
  const [activeId, setActiveId] = useState(CONVERSATIONS[0]?.id ?? "");
  const active = CONVERSATIONS.find((c) => c.id === activeId);

  return (
    <>
      <PlaceholderBanner>
        <span>In-app messaging only (no email/push) for this phase.</span>
      </PlaceholderBanner>

      <div className="panel two-col" style={{ padding: 0, minHeight: 520 }}>
        <div style={{ borderRight: "1px solid var(--border)" }}>
          <div className="panel-header">
            <h2>Conversations</h2>
          </div>
          {CONVERSATIONS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`message-list-item${c.id === activeId ? " active" : ""}${c.unread ? " unread" : ""}`}
              style={{ width: "100%", border: "none", cursor: "pointer" }}
              onClick={() => setActiveId(c.id)}
            >
              <Avatar name={c.clientName} hue={c.avatarHue} size="sm" />
              <div className="message-preview">
                <strong>{c.clientName}</strong>
                <p>{c.preview}</p>
              </div>
              <span className="muted" style={{ fontSize: "0.75rem", flexShrink: 0 }}>
                {c.time}
              </span>
            </button>
          ))}
        </div>

        <div className="chat-pane">
          {active ? (
            <>
              <div className="chat-header">
                <Avatar name={active.clientName} hue={active.avatarHue} size="sm" />
                <strong>{active.clientName}</strong>
              </div>
              <div className="chat-messages">
                <div className="chat-bubble them">
                  {active.preview}
                </div>
                <div className="chat-bubble me">
                  Thanks for sending that over — I&apos;ll review your check-in today.
                </div>
                <div className="chat-bubble them">
                  Sounds good. Should I deload lower body this week?
                </div>
              </div>
              <div className="chat-input-row">
                <input type="text" placeholder="Type a message…" aria-label="Message" />
                <button type="button" className="btn">
                  Send
                </button>
              </div>
            </>
          ) : (
            <div className="empty-state">Select a conversation</div>
          )}
        </div>
      </div>
    </>
  );
}
