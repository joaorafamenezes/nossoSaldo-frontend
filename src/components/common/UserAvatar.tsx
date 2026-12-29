import * as React from 'react';
import { DEFAULT_USER_AVATAR } from '../../lib/profilePhoto';
import { useAuthStore } from '../../stores/useAuthStore';
import { useProfilePhotoStore } from '../../stores/useProfilePhotoStore';

interface UserAvatarProps {
  userId?: string;
  nome?: string;
  hasPhoto?: boolean;
  photoVersion?: string | null;
  className?: string;
  isCurrentUser?: boolean;
}

export function UserAvatar({
  userId,
  nome,
  hasPhoto,
  photoVersion,
  className = 'h-8 w-8 rounded-xl object-cover',
  isCurrentUser = false,
}: UserAvatarProps) {
  const token = useAuthStore((s) => s.token);
  const cachedEntry = useProfilePhotoStore((s) => (userId ? s.photosByUserId[userId] : undefined));
  const loadUserPhoto = useProfilePhotoStore((s) => s.loadUserPhoto);
  const [hasLoadError, setHasLoadError] = React.useState(false);

  React.useEffect(() => {
    setHasLoadError(false);
  }, [cachedEntry?.objectUrl, photoVersion, userId]);

  React.useEffect(() => {
    if (token && userId && hasPhoto) {
      void loadUserPhoto(token, userId, photoVersion, isCurrentUser);
    }
  }, [token, userId, hasPhoto, photoVersion, isCurrentUser, loadUserPhoto]);

  const src =
    hasPhoto && cachedEntry?.objectUrl && !hasLoadError
      ? cachedEntry.objectUrl
      : DEFAULT_USER_AVATAR;

  return (
    <img
      src={src}
      alt={`Foto de perfil de ${nome || 'Usuário'}`}
      className={className}
      onError={() => {
        if (src !== DEFAULT_USER_AVATAR) {
          setHasLoadError(true);
        }
      }}
    />
  );
}
