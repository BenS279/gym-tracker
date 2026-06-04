import { Link } from "react-router-dom";
import { IconWarning } from "./icons";

interface StatCardProps {
  label: string;
  value: string;
  delta?: string;
  deltaPositive?: boolean;
  deltaWarning?: boolean;
  link?: { to: string; text: string };
}

export function StatCard({ label, value, delta, deltaPositive, deltaWarning, link }: StatCardProps) {
  let deltaClass = "";
  if (deltaPositive) deltaClass = "positive";
  if (deltaWarning) deltaClass = "warning";

  return (
    <div className="stat-card">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {delta ? (
        <div className={`delta ${deltaClass}`.trim()}>
          {deltaWarning ? (
            <span style={{ verticalAlign: "middle", marginRight: 4 }}>
              <IconWarning size={12} />
            </span>
          ) : null}
          {delta}
        </div>
      ) : null}
      {link?.text ? (
        <Link to={link.to} className="link">
          {link.text}
        </Link>
      ) : null}
    </div>
  );
}
