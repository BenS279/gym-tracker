import { Link, useSearchParams } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { PlaceholderBanner } from "../components/PlaceholderBanner";
import { CLIENTS } from "../mock/data";

export function ClientsPage() {
  const [params] = useSearchParams();
  const filter = params.get("filter");
  const list =
    filter === "attention"
      ? CLIENTS.filter((c) => c.adherence < 70)
      : CLIENTS;

  return (
    <>
      <PlaceholderBanner />

      <div className="page-header">
        <div>
          <h1>Clients</h1>
          <p>{list.length} clients {filter === "attention" ? "needing attention" : "on your roster"}</p>
        </div>
        <button type="button" className="btn">
          Add client
        </button>
      </div>

      <div className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Status</th>
                <th>Last check-in</th>
                <th>Adherence</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="client-cell">
                      <Avatar name={c.name} hue={c.avatarHue} size="sm" />
                      <div>
                        <strong>{c.name}</strong>
                        <div className="muted" style={{ fontSize: "0.8125rem" }}>
                          {c.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${c.status === "active" ? "success" : "muted"}`}>
                      {c.status}
                    </span>
                  </td>
                  <td>{c.lastCheckIn}</td>
                  <td>
                    <div className="progress-bar" style={{ maxWidth: 100 }}>
                      <span style={{ width: `${c.adherence}%` }} />
                    </div>
                    <span className="muted" style={{ fontSize: "0.75rem" }}>
                      {c.adherence}%
                    </span>
                  </td>
                  <td>
                    <Link to={`/clients/${c.id}`} className="btn btn-secondary btn-sm">
                      Open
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
