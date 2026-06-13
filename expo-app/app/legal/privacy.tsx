import { LegalDocumentScreen } from "../../src/components/legal/LegalDocumentScreen";
import { PRIVACY_SECTIONS } from "../../../shared/legal/content";

export default function PrivacyPolicyScreen() {
  return <LegalDocumentScreen title="Privacy Policy" sections={PRIVACY_SECTIONS} />;
}
