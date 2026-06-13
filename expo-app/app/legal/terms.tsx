import { LegalDocumentScreen } from "../../src/components/legal/LegalDocumentScreen";
import { TERMS_SECTIONS } from "../../../shared/legal/content";

export default function TermsScreen() {
  return <LegalDocumentScreen title="Terms of Service" sections={TERMS_SECTIONS} />;
}
