/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_COACH_API_BASE?: string;
  readonly VITE_MEMBER_APP_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
