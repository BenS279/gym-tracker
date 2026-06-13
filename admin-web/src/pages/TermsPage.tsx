import { LegalDocumentPage } from "../components/legal/LegalDocumentPage";
import { TERMS_SECTIONS } from "../../../shared/legal/content";

export function TermsPage() {
  return <LegalDocumentPage title="Terms of Service" sections={TERMS_SECTIONS} />;
}
