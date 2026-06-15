import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../auth";
import { Avatar } from "../components/Avatar";
import { avatarHueFromId } from "../lib/avatarHue";
import {
  fetchClientMessages,
  fetchMessageConversations,
  sendClientMessage,
  type CoachConversation,
  type CoachMessage,
} from "../api";

const POLL_MS = 3_000;

function notifyMessagesRefresh() {
  window.dispatchEvent(new CustomEvent("coach-messages-refresh"));
}

export function MessagingPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const clientFromQuery = searchParams.get("client") ?? "";
  const [conversations, setConversations] = useState<CoachConversation[]>([]);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [activeName, setActiveName] = useState("");
  const [coachAvatarUrl, setCoachAvatarUrl] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  const loadConversations = useCallback(async (silent = false) => {
    if (!silent) setLoadingList(true);
    try {
      const data = await fetchMessageConversations();
      setConversations(data.conversations);
      if (!activeIdRef.current && data.conversations.length > 0) {
        const preferred = clientFromQuery
          ? data.conversations.find((c) => c.clientId === clientFromQuery)?.clientId
          : data.conversations[0]?.clientId;
        if (preferred) setActiveId(preferred);
      }
      notifyMessagesRefresh();
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : "Could not load conversations.");
      }
    } finally {
      if (!silent) setLoadingList(false);
    }
  }, [clientFromQuery]);

  const loadThread = useCallback(async (clientId: string, silent = false) => {
    if (!clientId) {
      setMessages([]);
      setActiveName("");
      setCoachAvatarUrl(null);
      return;
    }
    if (!silent) setLoadingThread(true);
    try {
      const data = await fetchClientMessages(clientId);
      setMessages(data.messages);
      setActiveName(data.clientName);
      setCoachAvatarUrl(data.coachAvatarUrl ?? null);
      if (silent) {
        await loadConversations(true);
      } else {
        await loadConversations(false);
      }
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : "Could not load messages.");
        setMessages([]);
      }
    } finally {
      if (!silent) setLoadingThread(false);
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

  useEffect(() => {
    if (!activeId) return;
    const timer = window.setInterval(() => {
      void loadThread(activeId, true);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [activeId, loadThread]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadConversations(true);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [loadConversations]);

  async function onSend(e: FormEvent) {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    setSending(true);
    setError("");
    try {
      const { message } = await sendClientMessage(activeId, draft.trim());
      setMessages((prev) => [...prev, message]);
      setDraft("");
      await loadConversations(true);
      notifyMessagesRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }

  const active = conversations.find((c) => c.clientId === activeId);
  const coachName = user?.displayName ?? "Coach";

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
                <div className="message-list-meta">
                  {c.unreadCount > 0 ? (
                    <span className="message-unread-badge">{c.unreadCount}</span>
                  ) : null}
                  <span className="muted" style={{ fontSize: "0.75rem", flexShrink: 0 }}>
                    {c.timeLabel}
                  </span>
                </div>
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
                    <div
                      key={m.id}
                      className={`chat-message-row ${m.isMine ? "me" : "them"}`}
                    >
                      {!m.isMine ? (
                        <Avatar
                          name={m.senderName ?? active.clientName}
                          hue={avatarHueFromId(active.clientId)}
                          photoUrl={m.senderAvatarUrl ?? active.avatarDataUrl}
                          size="sm"
                        />
                      ) : null}
                      <div className={`chat-bubble ${m.isMine ? "me" : "them"}`}>{m.body}</div>
                      {m.isMine ? (
                        <Avatar
                          name={coachName}
                          hue={265}
                          photoUrl={coachAvatarUrl}
                          size="sm"
                        />
                      ) : null}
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
