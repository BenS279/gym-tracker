import { useMemo, useState } from "react";
import { formatDateUk, formatRelativeSubmitted } from "../../lib/checkIns";

const PHOTO_SLOTS = [
  { key: "photosFront", label: "Front" },
  { key: "photosSide", label: "Side" },
  { key: "photosBack", label: "Back" },
] as const;

export interface WeeklyCheckInSubmission {
  weekStart: string;
  values: Record<string, unknown>;
  photos: Record<string, string | null>;
  submittedAt: string | null;
  coachReviewedAt?: string | null;
}

interface WeeklyCheckInDetailProps {
  clientName: string;
  submission: WeeklyCheckInSubmission;
  priorSubmissions: WeeklyCheckInSubmission[];
  markingReview: boolean;
  onMarkReviewed: () => void;
  onBack: () => void;
}

function sanitizePhotoSrc(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const trimmed = value.trim();
  if (
    !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(trimmed) ||
    trimmed.length > 700_000
  ) {
    return null;
  }
  return trimmed;
}

function photoUrl(
  submission: WeeklyCheckInSubmission | null,
  key: string
): string | null {
  if (!submission) return null;
  return (
    sanitizePhotoSrc(submission.photos[key]) ??
    sanitizePhotoSrc(submission.values[key])
  );
}

export function WeeklyCheckInDetail({
  clientName,
  submission,
  priorSubmissions,
  markingReview,
  onMarkReviewed,
  onBack,
}: WeeklyCheckInDetailProps) {
  const compareOptions = useMemo(
    () =>
      priorSubmissions.filter(
        (s) => s.weekStart < submission.weekStart && s.submittedAt
      ),
    [priorSubmissions, submission.weekStart]
  );

  const [compareWeek, setCompareWeek] = useState(compareOptions[0]?.weekStart ?? "");

  const compareSubmission = useMemo(
    () => compareOptions.find((s) => s.weekStart === compareWeek) ?? null,
    [compareOptions, compareWeek]
  );

  const reviewed = Boolean(submission.coachReviewedAt);
  const textFields = Object.entries(submission.values).filter(([key, value]) => {
    if (value == null || value === "") return false;
    if (PHOTO_SLOTS.some((p) => p.key === key)) return false;
    if (typeof value === "string" && value.startsWith("data:image")) return false;
    return true;
  });

  const hasPhotos = PHOTO_SLOTS.some((slot) => photoUrl(submission, slot.key));

  return (
    <div className="weekly-checkin-detail">
      <div className="page-header" style={{ marginBottom: "1.25rem" }}>
        <div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBack} style={{ marginBottom: "0.5rem" }}>
            ← Back to list
          </button>
          <h1 style={{ margin: "0.25rem 0" }}>
            {clientName} — week of {formatDateUk(submission.weekStart)}
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            Submitted {formatRelativeSubmitted(submission.submittedAt)}
            {reviewed ? " · Marked complete" : ""}
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start" }}>
          {!reviewed ? (
            <button
              type="button"
              className="btn"
              disabled={markingReview}
              onClick={onMarkReviewed}
            >
              {markingReview ? "Saving…" : "Mark as complete"}
            </button>
          ) : (
            <span className="badge" style={{ alignSelf: "center" }}>
              Complete
            </span>
          )}
        </div>
      </div>

      {textFields.length > 0 ? (
        <section className="panel" style={{ marginBottom: "1.25rem" }}>
          <div className="panel-header">
            <h2>Responses</h2>
          </div>
          <div className="panel-body">
            <dl className="detail-dl">
              {textFields.map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{String(value)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      ) : null}

      {hasPhotos ? (
        <section className="panel">
          <div className="panel-header" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
            <h2>Progress photos</h2>
            {compareOptions.length > 0 ? (
              <div className="field" style={{ margin: 0, minWidth: 220 }}>
                <label htmlFor="compare-week" className="muted" style={{ fontSize: "0.75rem" }}>
                  Compare with
                </label>
                <select
                  id="compare-week"
                  value={compareWeek}
                  onChange={(e) => setCompareWeek(e.target.value)}
                >
                  {compareOptions.map((s) => (
                    <option key={s.weekStart} value={s.weekStart}>
                      Week of {formatDateUk(s.weekStart)}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <span className="muted" style={{ fontSize: "0.8125rem" }}>
                No earlier photos to compare.
              </span>
            )}
          </div>
          <div className="panel-body">
            {PHOTO_SLOTS.map((slot) => {
              const current = photoUrl(submission, slot.key);
              const previous = photoUrl(compareSubmission, slot.key);
              if (!current && !previous) return null;
              return (
                <div key={slot.key} style={{ marginBottom: "1.5rem" }}>
                  <h3 style={{ margin: "0 0 0.75rem", fontSize: "0.95rem" }}>{slot.label}</h3>
                  <div
                    className="photo-compare-grid"
                    style={{
                      display: "grid",
                      gridTemplateColumns: compareSubmission ? "1fr 1fr" : "1fr",
                      gap: "1rem",
                    }}
                  >
                    <div>
                      <p className="muted" style={{ fontSize: "0.75rem", margin: "0 0 0.35rem" }}>
                        This week
                      </p>
                      {current ? (
                        <img
                          src={current}
                          alt={`${slot.label} this week`}
                          style={{ width: "100%", borderRadius: 8, display: "block" }}
                        />
                      ) : (
                        <div className="photo-placeholder">No photo</div>
                      )}
                    </div>
                    {compareSubmission ? (
                      <div>
                        <p className="muted" style={{ fontSize: "0.75rem", margin: "0 0 0.35rem" }}>
                          Week of {formatDateUk(compareSubmission.weekStart)}
                        </p>
                        {previous ? (
                          <img
                            src={previous}
                            alt={`${slot.label} previous`}
                            style={{ width: "100%", borderRadius: 8, display: "block" }}
                          />
                        ) : (
                          <div className="photo-placeholder">No photo that week</div>
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
