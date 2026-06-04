import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { PlaceholderBanner } from "../components/PlaceholderBanner";
import { CLIENTS } from "../mock/data";

export function NutritionPage() {
  return (
    <>
      <PlaceholderBanner />

      <div className="page-header">
        <div>
          <h1>Nutrition</h1>
          <p>Training day meals, rest day meals, and coaching roadmaps</p>
        </div>
        <button type="button" className="btn btn-secondary">
          Open food database
        </button>
      </div>

      <div className="dashboard-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <section className="panel">
          <div className="panel-header">
            <h2>Coaching roadmaps</h2>
          </div>
          <div className="panel-body">
            <p className="muted" style={{ marginTop: 0 }}>
              Multi-week macro phases synced with member app roadmaps.
            </p>
            <ul style={{ paddingLeft: "1.25rem", margin: "0.75rem 0" }}>
              <li>Cut phase — 8 clients</li>
              <li>Maintenance — 22 clients</li>
              <li>Bulk — 12 clients</li>
            </ul>
            <button type="button" className="btn btn-secondary btn-sm">
              View roadmap templates
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>Meal plan overview</h2>
          </div>
          <div className="panel-body">
            <div className="metrics-mini-grid">
              <div className="metric-mini">
                <div className="label">Avg. daily calories</div>
                <div className="value">2,340</div>
              </div>
              <div className="metric-mini">
                <div className="label">Nutrition adherence</div>
                <div className="value">78%</div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="panel" style={{ marginTop: "1.25rem" }}>
        <div className="panel-header">
          <h2>Clients — nutrition</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Training day meals</th>
                <th>Rest day meals</th>
                <th>Roadmap week</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {CLIENTS.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="client-cell">
                      <Avatar name={c.name} hue={c.avatarHue} size="sm" />
                      <strong>{c.name}</strong>
                    </div>
                  </td>
                  <td>4 meals configured</td>
                  <td>3 meals configured</td>
                  <td>Week 12</td>
                  <td>
                    <Link to={`/clients/${c.id}`} className="btn btn-ghost btn-sm">
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
