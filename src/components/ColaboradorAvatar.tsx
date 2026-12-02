import React, { useEffect, useState } from 'react';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface ColaboradorAvatarProps {
  nome: string;
  fotoUrl?: string;
  size?: AvatarSize;
  className?: string;
}

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-10 h-10 text-xs',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

export function getIniciaisNome(nome: string): string {
  const parts = (nome || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'HC';
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const ColaboradorAvatar: React.FC<ColaboradorAvatarProps> = ({
  nome,
  fotoUrl,
  size = 'sm',
  className = '',
}) => {
  const [erroImagem, setErroImagem] = useState(false);

  useEffect(() => {
    setErroImagem(false);
  }, [fotoUrl]);

  const iniciais = getIniciaisNome(nome);
  const temFotoValida = Boolean(fotoUrl && fotoUrl.trim().length > 0 && !erroImagem);

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 flex items-center justify-center select-none border border-zinc-300/60 dark:border-zinc-700/80 ${
        temFotoValida
          ? 'bg-zinc-900'
          : 'bg-gradient-to-br from-[#474A51] via-[#2D2F35] to-[#DC2626] text-white font-extrabold tracking-tight'
      } ${SIZE_CLASSES[size]} ${className}`}
      title={nome}
    >
      {temFotoValida ? (
        <img
          src={fotoUrl}
          alt={`Foto de ${nome}`}
          referrerPolicy="no-referrer"
          onError={() => setErroImagem(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{iniciais}</span>
      )}
    </div>
  );
};
