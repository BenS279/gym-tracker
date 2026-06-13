import { FormEvent, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { avatarHueFromId } from "../lib/avatarHue";
import {
  fetchClientMessages,
  fetchMessageConversations,
  sendClientMessage,
  type CoachConversation,
  type CoachMessage,
} from "../api";

export function MessagingPage() {
  const [searchParams] = useSearchParams();
  const clientFromQuery = searchParams.get("client") ?? "";
  const [conversations, setConversations] = useState<CoachConversation[]>([]);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [activeName, setActiveName] = useState("");
  const [draft, setDraft] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const loadConversations = useCallback(async () => {
    setLoadingList(true);
    setError("");
    try {
      const data = await fetchMessageConversations();
      setConversations(data.conversations);
      if (!activeId && data.conversations.length > 0) {
        const preferred = clientFromQuery
          ? data.conversations.find((c) => c.clientId === clientFromQuery)?.clientId
          : data.conversations[0]?.clientId;
        if (preferred) setActiveId(preferred);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load conversations.");
    } finally {
      setLoadingList(false);
    }
  }, [activeId, clientFromQuery]);

  const loadThread = useCallback(async (clientId: string) => {
    if (!clientId) {
      setMessages([]);
      setActiveName("");
      return;
    }
    setLoadingThread(true);
    setError("");
    try {
      const data = await fetchClientMessages(clientId);
      setMessages(data.messages);
      setActiveName(data.clientName);
      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load messages.");
      setMessages([]);
    } finally {
      setLoadingThread(false);
    }
  }, [loadConversations]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (clientFromQuery) setActiveId(clientFromQuery);
  }, [clientFromQuery]);

  useEffect(() => {
    void loadThread(activeId);
  }, [activeId, loadThread]);

  async function onSend(e: FormEvent) {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    setSending(true);
    setError("");
    try {
      const { message } = await sendClientMessage(activeId, draft.trim());
      setMessages((prev) => [...prev, message]);
      setDraft("");
      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }

  const active = conversations.find((c) => c.clientId === activeId);

  return (
    <>
      {error ? <p className="error">{error}</p> : null}

      <div className="panel two-col" style={{ padding: 0, minHeight: 520 }}>
        <div style={{ borderRight: "1px solid var(--border)" }}>
          <div className="panel-header">
            <h2>Conversations</h2>
          </div>
          {loadingList ? (
            <p className="muted" style={{ padding: "1rem" }}>
              Loading…
            </p>
          ) : conversations.length === 0 ? (
            <p className="muted" style={{ padding: "1rem" }}>
              No active clients yet. Add clients to start messaging.
            </p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.clientId}
                type="button"
                className={`message-list-item${c.clientId === activeId ? " active" : ""}${c.unreadCount > 0 ? " unread" : ""}`}
                style={{ width: "100%", border: "none", cursor: "pointer" }}
                onClick={() => setActiveId(c.clientId)}
              >
                <Avatar
                  name={c.clientName}
                  hue={avatarHueFromId(c.clientId)}
                  photoUrl={c.avatarDataUrl}
                  size="sm"
                />
                <div className="message-preview">
                  <strong>{c.clientName}</strong>
                  <p>{c.preview ?? "No messages yet"}</p>
                </div>
                <span className="muted" style={{ fontSize: "0.75rem", flexShrink: 0 }}>
                  {c.timeLabel}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="chat-pane">
          {active ? (
            <>
              <div className="chat-header">
                <Avatar
                  name={active.clientName}
                  hue={avatarHueFromId(active.clientId)}
                  photoUrl={active.avatarDataUrl}
                  size="sm"
                />
                <strong>{activeName || active.clientName}</strong>
              </div>
              <div className="chat-messages">
                {loadingThread ? (
                  <p className="muted">Loading messages…</p>
                ) : messages.length === 0 ? (
                  <p className="muted">Start the conversation with {active.clientName}.</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className={`chat-bubble ${m.isMine ? "me" : "them"}`}>
                      {m.body}
                    </div>
                  ))
                )}
              </div>
              <form className="chat-input-row" onSubmit={onSend}>
                <input
                  type="text"
                  placeholder="Type a message…"
                  aria-label="Message"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={sending}
                />
                <button type="submit" className="btn" disabled={sending || !draft.trim()}>
                  {sending ? "Sending…" : "Send"}
                </button>
              </form>
            </>
          ) : (
            <div className="empty-state">Select a conversation</div>
          )}
        </div>
      </div>
    </>
  );
}
