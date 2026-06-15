import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { router } from "expo-router";
import { buildOnboardingSteps, type OnboardingTourStep } from "../lib/buildOnboardingSteps";
import {
  hasCompletedOnboarding,
  markOnboardingComplete,
} from "../lib/onboardingStorage";
import { useAuth } from "./AuthContext";
import { useClientApp } from "./ClientAppContext";

interface OnboardingContextValue {
  ready: boolean;
  active: boolean;
  stepIndex: number;
  steps: OnboardingTourStep[];
  currentStep: OnboardingTourStep | null;
  isLastStep: boolean;
  complete: () => Promise<void>;
  skip: () => Promise<void>;
  next: () => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { config } = useClientApp();
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [finishing, setFinishing] = useState(false);

  const steps = useMemo(
    () => buildOnboardingSteps(config, Boolean(user?.coaching?.isCoached)),
    [config, user?.coaching?.isCoached]
  );

  const currentStep = steps[stepIndex] ?? null;
  const isLastStep = stepIndex >= steps.length - 1;

  useEffect(() => {
    if (!user) {
      setReady(true);
      setActive(false);
      setStepIndex(0);
      return;
    }

    if (user.mustResetPassword) {
      setActive(false);
      setReady(true);
      return;
    }

    let cancelled = false;
    void hasCompletedOnboarding(user.id).then((done) => {
      if (cancelled) return;
      setActive(!done);
      setStepIndex(0);
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.mustResetPassword]);

  const navigateToStep = useCallback((step: OnboardingTourStep) => {
    router.replace(step.navigateTo as never);
  }, []);

  useEffect(() => {
    if (!active || !currentStep || finishing) return;
    navigateToStep(currentStep);
  }, [active, currentStep?.id, finishing, navigateToStep]);

  const complete = useCallback(async () => {
    if (finishing || !user?.id) return;
    setFinishing(true);
    try {
      await markOnboardingComplete(user.id);
      setActive(false);
      setStepIndex(0);
      router.replace("/(tabs)");
    } finally {
      setFinishing(false);
    }
  }, [finishing, user?.id]);

  const skip = useCallback(async () => {
    await complete();
  }, [complete]);

  const next = useCallback(() => {
    if (finishing) return;
    if (isLastStep) {
      void complete();
      return;
    }
    setStepIndex((i) => Math.min(i + 1, steps.length - 1));
  }, [complete, finishing, isLastStep, steps.length]);

  const value = useMemo(
    () => ({
      ready,
      active,
      stepIndex,
      steps,
      currentStep,
      isLastStep,
      complete,
      skip,
      next,
    }),
    [ready, active, stepIndex, steps, currentStep, isLastStep, complete, skip, next]
  );

  return (
    <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>
  );
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error("useOnboarding must be used within OnboardingProvider");
  }
  return ctx;
}
