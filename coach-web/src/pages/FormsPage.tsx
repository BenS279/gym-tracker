import { useState } from "react";
import { fetchCoachForms, saveCoachDailyForm, saveCoachWeeklyForm } from "../api";
import { CheckInFormEditor } from "../components/forms/CheckInFormEditor";

export function FormsPage() {
  const [formType, setFormType] = useState<"daily" | "weekly">("daily");

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Check-in forms</h1>
          <p>Shared daily and weekly forms for all clients on your roster</p>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: "1.25rem" }}>
        <div className="panel-body">
          <div className="tabs" role="tablist">
            <button
              type="button"
              role="tab"
              className={`tab${formType === "daily" ? " active" : ""}`}
              onClick={() => setFormType("daily")}
            >
              Daily check-in
            </button>
            <button
              type="button"
              role="tab"
              className={`tab${formType === "weekly" ? " active" : ""}`}
              onClick={() => setFormType("weekly")}
            >
              Weekly check-in
            </button>
          </div>
        </div>
      </div>

      {formType === "daily" ? (
        <CheckInFormEditor
          formKind="daily"
          title="Daily check-in form"
          previewSubtitle="What clients see on the Daily Check in screen."
          loadFields={async () => {
            const res = await fetchCoachForms();
            return { fields: res.daily.fields };
          }}
          saveFields={saveCoachDailyForm}
        />
      ) : (
        <CheckInFormEditor
          formKind="weekly"
          title="Weekly check-in form"
          previewSubtitle="What clients see on the Weekly Check in screen."
          loadFields={async () => {
            const res = await fetchCoachForms();
            return { fields: res.weekly.fields };
          }}
          saveFields={saveCoachWeeklyForm}
        />
      )}
    </>
  );
}
