import { LegalDocumentPage } from "../components/legal/LegalDocumentPage";
import { PRIVACY_SECTIONS } from "../../../shared/legal/content";

export function PrivacyPage() {
  return <LegalDocumentPage title="Privacy Policy" sections={PRIVACY_SECTIONS} />;
}
