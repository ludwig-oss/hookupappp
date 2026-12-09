import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { fashionAPI } from '../api/fashion';
import { TryOnSandbox } from '@/components/try-on-sandbox';
import './studio.css';

export default function StudioHost({
  onClose,
  profilePhoto,
}: {
  onClose?: () => void;
  profilePhoto?: string | null;
}) {
  const { user } = useContext(AuthContext);
  const photo = profilePhoto ?? (typeof user?.profilePicture === 'string' ? user.profilePicture : null);
  const [garments, setGarments] = useState<string[]>([]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    let cancel = false;
    fashionAPI
      .wardrobe()
      .then((wardrobe) => {
        if (cancel) return;
        const urls = [...wardrobe.pieces, ...wardrobe.items]
          .map((item) => item.imageUrl)
          .filter((url): url is string => typeof url === 'string' && url.length > 0)
          .slice(0, 6);
        setGarments(urls);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, []);

  return (
    <div className={onClose ? 'studio-host studio-host-overlay' : 'studio-host'}>
      {onClose ? (
        <button type="button" className="studio-host-close" onClick={onClose}>
          Close
        </button>
      ) : null}
      <TryOnSandbox initialPhotoUrl={photo} seedGarmentUrls={garments} />
    </div>
  );
}
