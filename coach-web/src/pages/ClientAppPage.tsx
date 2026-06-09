import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fetchCoachForms, saveCoachDailyForm, saveCoachWeeklyForm } from "../api";
import { CheckInFormEditor } from "../components/forms/CheckInFormEditor";

type Section = "overview" | "forms";
type FormType = "daily" | "weekly";

export function ClientAppPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const sectionParam = searchParams.get("section");
  const formParam = searchParams.get("form");
  const [section, setSection] = useState<Section>(
    sectionParam === "forms" ? "forms" : "overview"
  );
  const [formType, setFormType] = useState<FormType>(formParam === "weekly" ? "weekly" : "daily");

  useEffect(() => {
    if (sectionParam === "forms") setSection("forms");
    if (formParam === "weekly") setFormType("weekly");
    if (formParam === "daily") setFormType("daily");
  }, [sectionParam, formParam]);

  function selectSection(next: Section) {
    setSection(next);
    const params: Record<string, string> = {};
    if (next === "forms") {
      params.section = "forms";
      params.form = formType;
    }
    setSearchParams(params);
  }

  function selectFormType(next: FormType) {
    setFormType(next);
    setSearchParams({ section: "forms", form: next });
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Client app</h1>
          <p>Customise what all clients see in the member app</p>
        </div>
      </div>

      <div className="tabs" role="tablist" style={{ marginBottom: "1.25rem" }}>
        <button
          type="button"
          role="tab"
          className={`tab${section === "overview" ? " active" : ""}`}
          onClick={() => selectSection("overview")}
        >
          Overview
        </button>
        <button
          type="button"
          role="tab"
          className={`tab${section === "forms" ? " active" : ""}`}
          onClick={() => selectSection("forms")}
        >
          Check-in forms
        </button>
      </div>

      {section === "overview" ? (
        <div className="dashboard-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
          <section className="panel">
            <div className="panel-header">
              <h2>Check-in forms</h2>
            </div>
            <div className="panel-body">
              <p className="muted" style={{ marginTop: 0 }}>
                Edit the daily and weekly check-in fields every coached client sees. Coached members
                cannot change these in their own settings.
              </p>
              <button type="button" className="btn btn-sm" onClick={() => selectSection("forms")}>
                Edit forms
              </button>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>Home layout &amp; navigation</h2>
            </div>
            <div className="panel-body">
              <p className="muted" style={{ marginTop: 0 }}>
                Reorder homepage modules, hide tabs, and rename labels for your roster — coming in a
                later update.
              </p>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>Theme &amp; branding</h2>
            </div>
            <div className="panel-body">
              <p className="muted" style={{ marginTop: 0 }}>
                Accent colour, dark/light mode defaults, and coach logo — coming in a later update.
              </p>
            </div>
          </section>
        </div>
      ) : (
        <>
          <div className="panel" style={{ marginBottom: "1.25rem" }}>
            <div className="panel-body">
              <div className="tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  className={`tab${formType === "daily" ? " active" : ""}`}
                  onClick={() => selectFormType("daily")}
                >
                  Daily check-in
                </button>
                <button
                  type="button"
                  role="tab"
                  className={`tab${formType === "weekly" ? " active" : ""}`}
                  onClick={() => selectFormType("weekly")}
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
      )}
    </>
  );
}
