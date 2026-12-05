export type Track = {
  id: string;
  name: string;
  uri: string;
  extension: string;
};

export type Playlist = {
  id: string;
  name: string;
  tracks: Track[];
  createdAt: number;
};
