import { Link } from "react-router-dom";

export function ClientAppPage() {
  return (
    <>
      <div className="page-header">
        <div>
          <h1>Client app</h1>
          <p>Customise what all clients see in the member app</p>
        </div>
      </div>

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
            <Link to="/forms" className="btn btn-sm">
              Edit forms
            </Link>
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
    </>
  );
}
