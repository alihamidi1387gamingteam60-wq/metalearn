import Image from 'next/image';
import { Icon } from '@/components/ui/icon/Icon';

export function AccountAvatar({
  avatarId,
  avatarPhotoKey = null,
}: {
  avatarId: number | null;
  avatarPhotoKey?: string | null;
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
        className="account-avatar-image"
      />
    );
  }
  return avatarId &&
    Number.isInteger(avatarId) &&
    avatarId >= 1 &&
    avatarId <= 8 ? (
    <Image
      src={`/avatars/${avatarId}.png?v=nft1`}
      alt=""
      width={96}
      height={96}
      className="account-avatar-image"
    />
  ) : (
    <Icon name="user" />
  );
}
