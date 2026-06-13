import { HTTPException } from "hono/http-exception";

/** Block HTML/script injection and other dangerous patterns in stored plain text. */
const UNSAFE_HTML_TAG =
  /<\s*\/?\s*(script|iframe|object|embed|link|meta|style|svg|form|base|html|body|head)[\s>/]/i;
const UNSAFE_PROTOCOL = /(?:javascript|vbscript|data\s*:\s*text\/html)/i;
const UNSAFE_EVENT_HANDLER = /\bon[a-z]+\s*=/i;
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

const BINARY_FIELD_KEY = /(?:^|_)(photo|logo|avatar|image|dataurl|thumbnail)(?:_|$)/i;

export type PlainTextOptions = {
  maxLength: number;
  allowEmpty?: boolean;
  fieldName?: string;
};

function fieldLabel(fieldName?: string): string {
  return fieldName ?? "Text";
}

export function containsDangerousMarkup(text: string): boolean {
  return (
    UNSAFE_HTML_TAG.test(text) ||
    UNSAFE_PROTOCOL.test(text) ||
    UNSAFE_EVENT_HANDLER.test(text)
  );
}

export function stripControlCharacters(text: string): string {
  return text.replace(CONTROL_CHARS, "");
}

/** Validate user-facing plain text before storing or echoing. */
export function assertSafePlainText(raw: string, opts: PlainTextOptions): string {
  const text = stripControlCharacters(String(raw ?? "")).trim();
  if (!text) {
    if (opts.allowEmpty) return "";
    throw new Error(`${fieldLabel(opts.fieldName)} is required.`);
  }
  if (text.length > opts.maxLength) {
    throw new Error(
      `${fieldLabel(opts.fieldName)} must be at most ${opts.maxLength} characters.`
    );
  }
  if (containsDangerousMarkup(text)) {
    throw new Error(`${fieldLabel(opts.fieldName)} contains disallowed content.`);
  }
  return text;
}

export function validateDisplayName(raw: string): string {
  return assertSafePlainText(raw, { maxLength: 120, fieldName: "Display name" });
}

export function validateMessageBody(raw: string): string {
  return assertSafePlainText(raw, { maxLength: 4000, fieldName: "Message" });
}

export function validateNotificationTitle(raw: string): string {
  return assertSafePlainText(raw, { maxLength: 200, fieldName: "Title" });
}

export function validateNotificationBody(raw: string | null | undefined): string | null {
  if (raw == null || raw === "") return null;
  return assertSafePlainText(raw, { maxLength: 500, fieldName: "Notification body" });
}

export function validateNotesText(raw: string, maxLength = 2000): string {
  return assertSafePlainText(raw, { maxLength, allowEmpty: true, fieldName: "Notes" });
}

/** Relative in-app paths only — blocks open redirects and path traversal. */
export function validateRelativeAppPath(raw: string | undefined, fallback: string): string {
  const path = (raw ?? fallback).trim();
  if (!path.startsWith("/")) {
    throw new Error("Return path must start with /.");
  }
  if (path.includes("..") || path.includes("\\") || /^https?:\/\//i.test(path)) {
    throw new Error("Invalid return path.");
  }
  if (path.length > 256) {
    throw new Error("Return path is too long.");
  }
  if (containsDangerousMarkup(path)) {
    throw new Error("Return path contains disallowed content.");
  }
  return path;
}

function shouldSkipStringSecurityScan(key: string, value: string): boolean {
  if (BINARY_FIELD_KEY.test(key)) return true;
  if (value.startsWith("data:image/")) return true;
  return false;
}

const MAX_JSON_DEPTH = 14;
const MAX_JSON_STRING_SCAN = 12_000;
const MAX_JSON_KEYS = 500;
let keyCount = 0;

function scanJsonValue(value: unknown, depth: number, key = ""): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new HTTPException(400, { message: "Request JSON is too deeply nested." });
  }
  if (typeof value === "string") {
    if (shouldSkipStringSecurityScan(key, value)) return;
    if (value.length > MAX_JSON_STRING_SCAN) {
      throw new HTTPException(400, {
        message: `Field "${key || "value"}" exceeds the maximum allowed length.`,
      });
    }
    if (containsDangerousMarkup(value) || CONTROL_CHARS.test(value)) {
      throw new HTTPException(400, {
        message: `Field "${key || "value"}" contains disallowed content.`,
      });
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > 500) {
      throw new HTTPException(400, { message: "Request JSON array is too large." });
    }
    for (let i = 0; i < value.length; i++) {
      scanJsonValue(value[i], depth + 1, `${key}[${i}]`);
    }
    return;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") {
        throw new HTTPException(400, { message: "Invalid JSON property name." });
      }
      keyCount++;
      if (keyCount > MAX_JSON_KEYS) {
        throw new HTTPException(400, { message: "Request JSON has too many properties." });
      }
      scanJsonValue(v, depth + 1, k);
    }
  }
}

/** Scan parsed JSON for prototype pollution and dangerous string content. */
export function assertSafeJsonPayload(value: unknown): void {
  keyCount = 0;
  scanJsonValue(value, 0);
}
