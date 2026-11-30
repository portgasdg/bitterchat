import React from 'react';
import { KeySigil } from './KeySigil';

interface UserAvatarProps {
  fingerprint: string;
  avatarUrl?: string;
  alias?: string;
  size?: number;
  className?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  fingerprint,
  avatarUrl,
  alias = 'User',
  size = 40,
  className = '',
}) => {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={alias}
        referrerPolicy="no-referrer"
        style={{ width: size, height: size }}
        className={`rounded-full object-cover border border-[#243448] shrink-0 bg-[#0D1420] ${className}`}
      />
    );
  }
  return (
    <KeySigil
      fingerprint={fingerprint}
      size={size}
      className={`rounded-full ${className}`}
    />
  );
};
