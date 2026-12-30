import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { fashionAPI } from '../api/fashion';
import { studioMediaAPI, type StudioMediaItem } from '../api/studioMedia';
import { TryOnSandbox } from '@/components/try-on-sandbox';
import AdminStudioPublisher from './AdminStudioPublisher';
import StudioFeed from './StudioFeed';
import './studio.css';
import './studioFeed.css';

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
  const [feedPhoto, setFeedPhoto] = useState<string | null>(null);
  const [canPublish, setCanPublish] = useState(false);
  const [items, setItems] = useState<StudioMediaItem[]>([]);
  const [adminItems, setAdminItems] = useState<StudioMediaItem[]>([]);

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

  const refreshFeed = async () => {
    try {
      const publisher = await studioMediaAPI.publisher();
      setCanPublish(publisher.canPublish);
      const live = await studioMediaAPI.feed(false);
      setItems(live.items);
      if (publisher.canPublish) {
        const all = await studioMediaAPI.feed(true);
        setAdminItems(all.items);
      } else {
        setAdminItems([]);
      }
    } catch {
      /* Studio try-on still works if the feed is briefly unavailable. */
    }
  };

  useEffect(() => {
    void refreshFeed();
    const timer = window.setInterval(() => {
      void refreshFeed();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [user?.id]);

  return (
    <div className={onClose ? 'studio-host studio-host-overlay' : 'studio-host'}>
      {onClose ? (
        <button type="button" className="studio-host-close" onClick={onClose}>
          Close
        </button>
      ) : null}
      <div className="studio-live">
        {canPublish ? <AdminStudioPublisher items={adminItems} onChanged={refreshFeed} /> : null}
        <StudioFeed
          items={items}
          onChanged={() => {
            void refreshFeed();
          }}
          onUseProfile={(item) => {
            if (item.mediaType === 'IMAGE') setFeedPhoto(item.mediaUrl);
            else if (item.caption) {
              void navigator.clipboard.writeText(item.caption).catch(() => undefined);
            }
          }}
        />
      </div>
      <div className="studio-tryon-wrap">
        <TryOnSandbox initialPhotoUrl={feedPhoto || photo} seedGarmentUrls={garments} />
      </div>
    </div>
  );
}
