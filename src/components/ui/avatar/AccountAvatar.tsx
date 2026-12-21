import Image from 'next/image';
import { Icon } from '@/components/ui/icon/Icon';

export function AccountAvatar({
  avatarId,
  avatarPhotoKey = null,
  loading = 'lazy',
}: {
  avatarId: number | null;
  avatarPhotoKey?: string | null;
  loading?: 'eager' | 'lazy';
}) {
  if (
    avatarPhotoKey &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      avatarPhotoKey,
    )
  ) {
    return (
      <Image
        src={`/api/v1/auth/profile/photo?v=${avatarPhotoKey}`}
        alt=""
        width={96}
        height={96}
        unoptimized
        loading={loading}
        className="account-avatar-image"
      />
    );
  }
  return avatarId &&
    Number.isInteger(avatarId) &&
    avatarId >= 1 &&
    avatarId <= 8 ? (
    <Image
      src={`/avatars/avatar-${avatarId}.png`}
      alt=""
      width={96}
      height={96}
      loading={loading}
      className="account-avatar-image"
    />
  ) : (
    <Icon name="user" />
  );
}
