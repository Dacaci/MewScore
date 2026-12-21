import { doc, getDoc, setDoc, updateDoc, Timestamp } from 'firebase/firestore';
import { DESIGN_PREVIEW } from '@/config/design-preview';
import { db } from '@/config/firebase';

export interface ProgrammeProgress {
  startedAt: Timestamp;
  checkedTasks: string[];
}

export async function getProgrammeProgress(
  userId: string,
  programmeId: string
): Promise<ProgrammeProgress | null> {
  // Mode apercu : un seul programme commence, pour voir les deux etats.
  if (DESIGN_PREVIEW) {
    return programmeId === 'yeux'
      ? { startedAt: Timestamp.now(), checkedTasks: ['yeux_w1_t1', 'yeux_w1_t2', 'yeux_w1_t3', 'yeux_w2_t1'] }
      : null;
  }
  try {
    const ref = doc(db, 'users', userId, 'programmeProgress', programmeId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return snap.data() as ProgrammeProgress;
  } catch {
    return null;
  }
}

export async function startProgramme(
  userId: string,
  programmeId: string
): Promise<void> {
  const ref = doc(db, 'users', userId, 'programmeProgress', programmeId);
  await setDoc(ref, {
    startedAt: Timestamp.now(),
    checkedTasks: [],
  });
}

export async function toggleTask(
  userId: string,
  programmeId: string,
  taskId: string,
  currentChecked: string[]
): Promise<string[]> {
  const ref = doc(db, 'users', userId, 'programmeProgress', programmeId);
  const isChecked = currentChecked.includes(taskId);
  const updated = isChecked
    ? currentChecked.filter((id) => id !== taskId)
    : [...currentChecked, taskId];

  await updateDoc(ref, { checkedTasks: updated });
  return updated;
}

export async function resetProgramme(
  userId: string,
  programmeId: string
): Promise<void> {
  const ref = doc(db, 'users', userId, 'programmeProgress', programmeId);
  await setDoc(ref, {
    startedAt: Timestamp.now(),
    checkedTasks: [],
  });
}
