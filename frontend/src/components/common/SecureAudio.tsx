import React, { useEffect, useState } from 'react';

interface SecureAudioProps extends React.AudioHTMLAttributes<HTMLAudioElement> {
  src?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const SecureAudio: React.FC<SecureAudioProps> = ({
  src,
  className,
  style,
  ...restProps
}) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!src) {
      setBlobUrl(null);
      setError(null);
      return;
    }

    // Nếu đã là blob URL hoặc data URL thì dùng trực tiếp
    if (src.startsWith('blob:') || src.startsWith('data:')) {
      setBlobUrl(src);
      setError(null);
      return;
    }

    // Nếu là đường dẫn server cần xác thực (/uploads/recordings hoặc /uploads/...)
    let isCancelled = false;
    let createdObjectUrl: string | null = null;

    const fetchAudio = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        const headers: Record<string, string> = {
          'X-Protected-Audio': '1',
        };
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }

        const res = await fetch(src, { headers, cache: 'no-store' });
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            throw new Error('Không có quyền nghe bản ghi âm này');
          }
          if (res.status === 404) {
            throw new Error('File ghi âm không tồn tại');
          }
          throw new Error(`Lỗi tải audio (${res.status})`);
        }

        const mimeType = res.headers.get('X-Audio-Mime') || res.headers.get('Content-Type') || 'audio/mpeg';
        const buf = await res.arrayBuffer();
        if (isCancelled) return;

        const blob = new Blob([buf], { type: mimeType });
        createdObjectUrl = URL.createObjectURL(blob);
        setBlobUrl(createdObjectUrl);
      } catch (err: any) {
        if (!isCancelled) {
          setError(err?.message || 'Không thể tải âm thanh');
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    fetchAudio();

    return () => {
      isCancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [src]);

  if (!src) return null;

  if (loading) {
    return (
      <div style={{ fontSize: 13, color: 'var(--gray-500)', padding: '6px 0', ...style }}>
        <span>Đang tải âm thanh...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ fontSize: 13, color: 'var(--red-600, #dc2626)', padding: '6px 0', ...style }}>
        <span>⚠️ {error}</span>
      </div>
    );
  }

  if (!blobUrl) return null;

  return (
    <audio
      controls
      controlsList="nodownload noplaybackrate"
      onContextMenu={(e) => e.preventDefault()}
      src={blobUrl}
      className={className}
      style={style}
      {...restProps}
    />
  );
};

export default SecureAudio;
