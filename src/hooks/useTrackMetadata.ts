import { useEffect, useState } from 'react';
import { getCachedTrackMetadata, loadTrackMetadata, TrackMetadata } from '../services/trackMetadata';

export function useTrackMetadata(uri?: string) {
  const [entry, setEntry] = useState<{ uri: string; metadata: TrackMetadata }>();
  useEffect(() => {
    if (!uri) return;
    let active = true;
    void loadTrackMetadata(uri).then(metadata => {
      if (active) setEntry({ uri, metadata });
    });
    return () => { active = false; };
  }, [uri]);
  return (entry?.uri === uri ? entry?.metadata : undefined) ?? (uri ? getCachedTrackMetadata(uri) : undefined);
}
