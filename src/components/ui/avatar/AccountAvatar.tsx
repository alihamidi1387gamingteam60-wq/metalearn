import Image from 'next/image';
import { Icon } from '@/components/ui/icon/Icon';

export function AccountAvatar({ avatarId }: { avatarId: number | null }) {
  return avatarId && Number.isInteger(avatarId) && avatarId >= 1 && avatarId <= 8
    ? <Image src={`/avatars/${avatarId}.png`} alt="" width={96} height={96} className="account-avatar-image" />
    : <Icon name="user" />;
}
