import { createContext, useContext, useState, ReactNode } from 'react';

import type { UserConcern, UserGoal } from '@/types/firebase';

export type Gender = 'homme' | 'femme' | null;
export type Goal = UserGoal | null;
export type Concern = UserConcern;

interface OnboardingData {
  gender: Gender;
  age: number | null;
  goal: Goal;
  concerns: Concern[];
}

interface OnboardingContextType {
  data: OnboardingData;
  setGender: (gender: Gender) => void;
  setAge: (age: number) => void;
  setGoal: (goal: Goal) => void;
  setConcerns: (concerns: Concern[]) => void;
  reset: () => void;
}

const defaultData: OnboardingData = {
  gender: null,
  age: null,
  goal: null,
  concerns: [],
};

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<OnboardingData>(defaultData);

  const setGender = (gender: Gender) => setData((prev) => ({ ...prev, gender }));
  const setAge = (age: number) => setData((prev) => ({ ...prev, age }));
  const setGoal = (goal: Goal) => setData((prev) => ({ ...prev, goal }));
  const setConcerns = (concerns: Concern[]) => setData((prev) => ({ ...prev, concerns }));
  const reset = () => setData(defaultData);

  return (
    <OnboardingContext.Provider value={{ data, setGender, setAge, setGoal, setConcerns, reset }}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (context === undefined) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
}
