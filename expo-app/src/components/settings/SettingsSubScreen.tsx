import React, { useCallback, useState } from "react";
import { AppHeader } from "../AppHeader";
import { SaveToast } from "../SaveToast";
import { Screen } from "../Screen";

interface SettingsSubScreenProps {
  title: string;
  children: (onSaved: (message: string, toastTitle?: string) => void) => React.ReactNode;
}

export function SettingsSubScreen({ title, children }: SettingsSubScreenProps) {
  const [toast, setToast] = useState<{ title?: string; message: string } | null>(null);

  const onSaved = useCallback((message: string, toastTitle?: string) => {
    setToast({ message, title: toastTitle });
  }, []);

  const hideToast = useCallback(() => setToast(null), []);

  return (
    <Screen>
      <AppHeader subtitle={title} back />
      {children(onSaved)}
      <SaveToast
        visible={toast != null}
        title={toast?.title}
        message={toast?.message ?? ""}
        onHide={hideToast}
      />
    </Screen>
  );
}
