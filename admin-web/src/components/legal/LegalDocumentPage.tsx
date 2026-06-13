import { Link } from "react-router-dom";
import type { LegalSection } from "../../../../shared/legal/content";
import { LEGAL } from "../../../../shared/legal/content";

interface LegalDocumentPageProps {
  title: string;
  sections: LegalSection[];
  backTo?: string;
}

export function LegalDocumentPage({ title, sections, backTo = "/login" }: LegalDocumentPageProps) {
  return (
    <div className="legal-page">
      <div className="legal-inner">
        <p className="legal-meta">
          <Link to={backTo} className="legal-back">
            ← Back
          </Link>
          <span>Last updated: {LEGAL.lastUpdated}</span>
        </p>
        <h1 className="legal-title">{title}</h1>
        {sections.map((section) => (
          <section key={section.title} className="legal-section">
            <h2>{section.title}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 40)}>{paragraph}</p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

export function LegalFooterLinks() {
  return (
    <p className="legal-footer-links">
      <Link to="/legal/privacy">Privacy</Link>
      <span aria-hidden> · </span>
      <Link to="/legal/terms">Terms</Link>
    </p>
  );
}
