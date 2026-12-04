import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  EWalletProvider,
  LeaderboardEntry,
  PlayerProfile,
  RedemptionRecord,
  RedeemTierId,
} from '../types/game';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function getCurrentLeaderboardCycle(now: Date = new Date()): {
  cycleId: string;
  label: string;
  nextResetDateLabel: string;
  daysRemaining: number;
} {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  let startYear = year;
  let startMonth = month;
  if (day < 10) {
    startMonth -= 1;
    if (startMonth < 0) {
      startMonth = 11;
      startYear -= 1;
    }
  }

  let endYear = startYear;
  let endMonth = startMonth + 1;
  if (endMonth > 11) {
    endMonth = 0;
    endYear += 1;
  }

  const startDate = new Date(startYear, startMonth, 10, 0, 0, 0);
  const nextReset = new Date(endYear, endMonth, 10, 0, 0, 0);
  const diffMs = Math.max(0, nextReset.getTime() - now.getTime());
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  const fmt = (d: Date) =>
    d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

  const cycleId = `${startYear}_${String(startMonth + 1).padStart(2, '0')}`;
  return {
    cycleId,
    label: `${fmt(startDate)} – ${fmt(new Date(nextReset.getTime() - 1000))}`,
    nextResetDateLabel: fmt(nextReset),
    daysRemaining,
  };
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutPlayer(): Promise<void> {
  await signOut(auth);
}

function generateReferralCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
  return `PN-${clean || 'NU01'}`;
}

export async function ensureDeviceLockAndProfile(
  user: User,
  deviceHash: string
): Promise<{ profile: PlayerProfile | null; deviceLockedToOther: boolean }> {
  const lockPath = `device_locks/${deviceHash}`;
  const lockRef = doc(db, 'device_locks', deviceHash);

  try {
    const lockSnap = await getDoc(lockRef);
    if (!lockSnap.exists()) {
      await setDoc(lockRef, {
        deviceHash,
        boundUid: user.uid,
        status: 'active',
        createdAt: serverTimestamp(),
      });
    } else {
      const data = lockSnap.data();
      if (data.boundUid !== user.uid) {
        return { profile: null, deviceLockedToOther: true };
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      return { profile: null, deviceLockedToOther: true };
    }
    handleFirestoreError(err, OperationType.WRITE, lockPath);
  }

  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const existing = userSnap.data() as PlayerProfile;
      return { profile: existing, deviceLockedToOther: false };
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Sopir Nusantara').slice(0, 64);
    const newProfile: PlayerProfile = {
      uid: user.uid,
      displayName,
      coins: 0,
      highestLevel: 1,
      totalCleared: 0,
      referralCode: generateReferralCode(user.uid),
      deviceHash,
    };

    await setDoc(userRef, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { profile: newProfile, deviceLockedToOther: false };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }
}

export function subscribePlayerProfile(
  uid: string,
  onData: (profile: PlayerProfile | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as PlayerProfile) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (e) {
        if (onError) onError(e as Error);
      }
    }
  );
}

export async function recordMilestoneCoinsInFirestore(
  uid: string,
  coinsAwarded: number
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) throw new Error('Profil pemain tidak ditemukan.');
      const data = snap.data() as PlayerProfile;
      tx.update(userRef, {
        coins: data.coins + coinsAwarded,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function recordLevelClearInFirestore(params: {
  uid: string;
  displayName: string;
  clearedLevel: number;
  vehiclesCleared: number;
  elapsedMs: number;
  coordinatorCode?: string;
}): Promise<void> {
  const userRef = doc(db, 'users', params.uid);
  const { cycleId } = getCurrentLeaderboardCycle();
  const entryId = `${cycleId}_${params.uid}`;
  const lbRef = doc(db, 'leaderboard_entries', entryId);

  try {
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      const lbSnap = await tx.get(lbRef);

      if (!userSnap.exists()) throw new Error('Profil pemain tidak ditemukan.');
      const userData = userSnap.data() as PlayerProfile;
      const nextHighest = Math.min(30, Math.max(userData.highestLevel, params.clearedLevel + 1));

      tx.update(userRef, {
        highestLevel: nextHighest,
        totalCleared: userData.totalCleared + params.vehiclesCleared,
        updatedAt: serverTimestamp(),
      });

      const prevBestTime = lbSnap.exists()
        ? (lbSnap.data().bestTimeMs as number)
        : 86400000;
      const prevHighest = lbSnap.exists()
        ? (lbSnap.data().highestLevel as number)
        : 1;
      const prevCleared = lbSnap.exists()
        ? (lbSnap.data().totalCleared as number)
        : 0;

      const payload: Record<string, unknown> = {
        uid: params.uid,
        cycleId,
        displayName: params.displayName.slice(0, 64),
        highestLevel: Math.max(prevHighest, params.clearedLevel),
        totalCleared: prevCleared + params.vehiclesCleared,
        bestTimeMs: Math.min(prevBestTime, Math.max(15000, Math.round(params.elapsedMs))),
        updatedAt: serverTimestamp(),
      };
      if (params.coordinatorCode || userData.referredBy) {
        payload.coordinatorCode = params.coordinatorCode || userData.referredBy;
      }

      if (lbSnap.exists()) {
        tx.update(lbRef, payload);
      } else {
        tx.set(lbRef, payload);
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `leaderboard_entries/${entryId}`);
  }
}

export async function bindCoordinatorReferralInFirestore(
  uid: string,
  code: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      referredBy: code.toUpperCase().trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitRedemptionInFirestore(params: {
  uid: string;
  ewallet: EWalletProvider;
  phoneNumber: string;
  tierId: RedeemTierId;
  amountIdr: number;
  coinsSpent: number;
}): Promise<string> {
  const redemptionId = `rdm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const userRef = doc(db, 'users', params.uid);
  const rdmRef = doc(db, 'redemptions', redemptionId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) throw new Error('Profil pemain tidak ditemukan.');
      const data = snap.data() as PlayerProfile;
      if (data.coins < params.coinsSpent) {
        throw new Error('Koin tidak mencukupi untuk penukaran ini.');
      }

      tx.update(userRef, {
        coins: data.coins - params.coinsSpent,
        updatedAt: serverTimestamp(),
      });

      tx.set(rdmRef, {
        uid: params.uid,
        ewallet: params.ewallet,
        phoneNumber: params.phoneNumber,
        tierId: params.tierId,
        amountIdr: params.amountIdr,
        coinsSpent: params.coinsSpent,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
    });
    return redemptionId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `redemptions/${redemptionId}`);
  }
}

export async function fetchSeasonalLeaderboard(
  cycleId: string
): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard_entries';
  try {
    const q = query(
      collection(db, path),
      where('cycleId', '==', cycleId),
      orderBy('highestLevel', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    const list: LeaderboardEntry[] = [];
    snap.forEach((d) => {
      const val = d.data();
      list.push({
        id: d.id,
        uid: String(val.uid),
        cycleId: String(val.cycleId),
        displayName: String(val.displayName),
        highestLevel: Number(val.highestLevel),
        totalCleared: Number(val.totalCleared),
        bestTimeMs: Number(val.bestTimeMs),
        coordinatorCode: val.coordinatorCode ? String(val.coordinatorCode) : undefined,
      });
    });
    list.sort(
      (a, b) =>
        b.highestLevel - a.highestLevel ||
        b.totalCleared - a.totalCleared ||
        a.bestTimeMs - b.bestTimeMs
    );
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPlayerRedemptions(uid: string): Promise<RedemptionRecord[]> {
  const path = 'redemptions';
  try {
    const q = query(
      collection(db, path),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    const rows: RedemptionRecord[] = [];
    snap.forEach((d) => {
      const v = d.data();
      const ts = v.createdAt?.toDate ? v.createdAt.toDate() : new Date();
      rows.push({
        id: d.id,
        uid: String(v.uid),
        ewallet: v.ewallet as EWalletProvider,
        phoneNumber: String(v.phoneNumber),
        tierId: v.tierId as RedeemTierId,
        amountIdr: Number(v.amountIdr),
        coinsSpent: Number(v.coinsSpent),
        status: v.status as 'pending' | 'processing' | 'completed',
        createdAtLabel: ts.toLocaleString('id-ID'),
      });
    });
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
