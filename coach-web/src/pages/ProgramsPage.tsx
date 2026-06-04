import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { PlaceholderBanner } from "../components/PlaceholderBanner";
import { CLIENTS } from "../mock/data";

const PROGRAMS = [
  { id: "pr1", name: "Push / Pull / Legs", clients: 18, updated: "2 days ago" },
  { id: "pr2", name: "Upper / Lower Hypertrophy", clients: 12, updated: "1 week ago" },
  { id: "pr3", name: "Strength Block — Week 4", clients: 5, updated: "Yesterday" },
];

export function ProgramsPage() {
  return (
    <>
      <PlaceholderBanner />

      <div className="page-header">
        <div>
          <h1>Workout programs</h1>
          <p>Templates and per-client program assignments</p>
        </div>
        <button type="button" className="btn">
          New program template
        </button>
      </div>

      <div className="stats-row" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
        <div className="stat-card">
          <div className="label">Active programs</div>
          <div className="value">34</div>
        </div>
        <div className="stat-card">
          <div className="label">Templates</div>
          <div className="value">{PROGRAMS.length}</div>
        </div>
        <div className="stat-card">
          <div className="label">Sessions this week</div>
          <div className="value">128</div>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: "1.25rem" }}>
        <div className="panel-header">
          <h2>Program templates</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Program</th>
                <th>Clients assigned</th>
                <th>Updated</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {PROGRAMS.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                  </td>
                  <td>{p.clients}</td>
                  <td className="muted">{p.updated}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm">
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Recent client programs</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Program</th>
                <th>Adherence</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {CLIENTS.slice(0, 4).map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="client-cell">
                      <Avatar name={c.name} hue={c.avatarHue} size="sm" />
                      <strong>{c.name}</strong>
                    </div>
                  </td>
                  <td>Push / Pull / Legs</td>
                  <td>{c.adherence}%</td>
                  <td>
                    <Link to={`/clients/${c.id}`} className="btn btn-ghost btn-sm">
                      Manage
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
