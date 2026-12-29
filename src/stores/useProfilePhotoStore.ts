import { create } from 'zustand';
import { fetchProfilePhotoBlob } from '../services/api';

interface CachedPhotoEntry {
  objectUrl: string;
  version: string;
}

interface ProfilePhotoState {
  photosByUserId: Record<string, CachedPhotoEntry>;
  loadingByUserId: Record<string, boolean>;
  failedVersionByUserId: Record<string, string>;
  loadUserPhoto: (token: string, userId: string, version?: string | null, isCurrentUser?: boolean) => Promise<void>;
  setUserPhotoBlob: (userId: string, blob: Blob, version?: string | null) => void;
  removeUserPhoto: (userId: string) => void;
  clearAllPhotos: () => void;
}

function revokeSafely(url?: string) {
  if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }
}

export const useProfilePhotoStore = create<ProfilePhotoState>((set, get) => ({
  photosByUserId: {},
  loadingByUserId: {},
  failedVersionByUserId: {},

  loadUserPhoto: async (token, userId, version, isCurrentUser = false) => {
    if (!token || !userId) return;

    const versionKey = version || 'default';
    const state = get();
    const existing = state.photosByUserId[userId];

    if (existing && existing.version === versionKey) {
      return;
    }

    if (state.loadingByUserId[userId] || state.failedVersionByUserId[userId] === versionKey) {
      return;
    }

    set((s) => ({
      loadingByUserId: { ...s.loadingByUserId, [userId]: true },
    }));

    try {
      const blob = await fetchProfilePhotoBlob(token, isCurrentUser ? undefined : userId);
      if (!blob) {
        const current = get().photosByUserId[userId];
        revokeSafely(current?.objectUrl);
        set((s) => {
          const nextPhotos = { ...s.photosByUserId };
          delete nextPhotos[userId];
          return {
            photosByUserId: nextPhotos,
            loadingByUserId: { ...s.loadingByUserId, [userId]: false },
            failedVersionByUserId: { ...s.failedVersionByUserId, [userId]: versionKey },
          };
        });
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      const prev = get().photosByUserId[userId];
      if (prev && prev.objectUrl !== objectUrl) {
        revokeSafely(prev.objectUrl);
      }

      set((s) => {
        const nextFailed = { ...s.failedVersionByUserId };
        delete nextFailed[userId];
        return {
          photosByUserId: {
            ...s.photosByUserId,
            [userId]: { objectUrl, version: versionKey },
          },
          loadingByUserId: { ...s.loadingByUserId, [userId]: false },
          failedVersionByUserId: nextFailed,
        };
      });
    } catch {
      set((s) => ({
        loadingByUserId: { ...s.loadingByUserId, [userId]: false },
        failedVersionByUserId: { ...s.failedVersionByUserId, [userId]: versionKey },
      }));
    }
  },

  setUserPhotoBlob: (userId, blob, version) => {
    const objectUrl = URL.createObjectURL(blob);
    const prev = get().photosByUserId[userId];
    if (prev && prev.objectUrl !== objectUrl) {
      revokeSafely(prev.objectUrl);
    }

    set((s) => {
      const nextFailed = { ...s.failedVersionByUserId };
      delete nextFailed[userId];
      return {
        photosByUserId: {
          ...s.photosByUserId,
          [userId]: { objectUrl, version: version || String(Date.now()) },
        },
        failedVersionByUserId: nextFailed,
      };
    });
  },

  removeUserPhoto: (userId) => {
    const prev = get().photosByUserId[userId];
    revokeSafely(prev?.objectUrl);

    set((s) => {
      const nextPhotos = { ...s.photosByUserId };
      delete nextPhotos[userId];
      const nextFailed = { ...s.failedVersionByUserId };
      delete nextFailed[userId];
      return {
        photosByUserId: nextPhotos,
        failedVersionByUserId: nextFailed,
      };
    });
  },

  clearAllPhotos: () => {
    const all = get().photosByUserId;
    for (const entry of Object.values(all)) {
      revokeSafely(entry.objectUrl);
    }
    set({
      photosByUserId: {},
      loadingByUserId: {},
      failedVersionByUserId: {},
    });
  },
}));
