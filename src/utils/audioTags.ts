export type AudioTags = {
  title?: string; artist?: string; album?: string;
  artwork?: Uint8Array;
};
type ReadBytes = (offset: number, length: number) => Promise<Uint8Array>;
const LIMIT = 8 * 1024 * 1024;
const latin = (data: Uint8Array) => Array.from(data, byte => String.fromCharCode(byte)).join('');
const bytes32 = (data: Uint8Array, offset: number, little = false) =>
  new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(offset, little);
const sync = (data: Uint8Array, offset: number) =>
  (data[offset] & 127) * 2097152 + (data[offset + 1] & 127) * 16384 + (data[offset + 2] & 127) * 128 + (data[offset + 3] & 127);

function text(data: Uint8Array, encoding = 3) {
  const chunk = data.subarray(0, 16384);
  let raw = '';
  if (encoding === 1 || encoding === 2) {
    const bom = chunk[0] === 255 && chunk[1] === 254;
    const hasBom = bom || (chunk[0] === 254 && chunk[1] === 255);
    for (let i = hasBom ? 2 : 0; i + 1 < chunk.length; i += 2) {
      raw += String.fromCharCode(bom ? chunk[i] + chunk[i + 1] * 256 : chunk[i] * 256 + chunk[i + 1]);
    }
  } else if (encoding === 3) {
    try {
      raw = decodeURIComponent(Array.from(chunk, byte => '%' + byte.toString(16).padStart(2, '0')).join(''));
    } catch {
      raw = latin(chunk);
    }
  } else raw = latin(chunk);
  return raw.split('\0').map(part => part.trim()).filter(Boolean).join(' / ') || undefined;
}

function addPicture(tags: AudioTags, data: Uint8Array, front = false) {
  const jpeg = data[0] === 255 && data[1] === 216;
  const png = data[0] === 137 && latin(data.subarray(1, 4)) === 'PNG';
  if ((jpeg || png) && data.length <= LIMIT / 2 && (!tags.artwork || front)) tags.artwork = data;
}

function id3(header: Uint8Array, body: Uint8Array): AudioTags {
  const tags: AudioTags = {};
  const version = header[3];
  if (version < 2 || version > 4) return tags;
  const names = { TIT2: 'title', TPE1: 'artist', TALB: 'album', TT2: 'title', TP1: 'artist', TAL: 'album' } as const;
  const frameHeader = version === 2 ? 6 : 10;
  let cursor = 0;
  if (version > 2 && header[5] & 64 && body.length >= 4) {
    cursor = version === 3 ? 4 + bytes32(body, 0) : sync(body, 0);
  }
  while (cursor + frameHeader <= body.length) {
    const key = latin(body.subarray(cursor, cursor + (version === 2 ? 3 : 4)));
    if (!/^[A-Z0-9]+$/.test(key)) break;
    const length = version === 2 ? body[cursor + 3] * 65536 + body[cursor + 4] * 256 + body[cursor + 5]
      : version === 4 ? sync(body, cursor + 4) : bytes32(body, cursor + 4);
    const start = cursor + frameHeader;
    if (!length || start + length > body.length) break;
    let data = body.subarray(start, start + length);
    const flags = version > 2 ? body[cursor + 9] : 0;
    cursor = start + length;
    if ((version === 3 && flags & 224) || (version === 4 && flags & 77)) continue;
    if ((header[5] & 128) || (version === 4 && flags & 2)) {
      data = data.filter((byte, index) => byte !== 0 || data[index - 1] !== 255);
    }
    const field = names[key as keyof typeof names];
    if (field) tags[field] ??= text(data.subarray(1), data[0]);
    if (key !== 'APIC' && key !== 'PIC') continue;
    const formatEnd = key === 'PIC' ? 3 : data.indexOf(0, 1);
    if (formatEnd < 0 || formatEnd + 2 >= data.length) continue;
    const step = data[0] === 1 || data[0] === 2 ? 2 : 1;
    for (let i = formatEnd + 2; i + step <= data.length; i += step) {
      if (data[i] === 0 && (step === 1 || data[i + 1] === 0)) {
        addPicture(tags, data.subarray(i + step), data[formatEnd + 1] === 3);
        break;
      }
    }
  }
  return tags;
}

function pictureBlock(tags: AudioTags, data: Uint8Array) {
  if (data.length < 8) return;
  let pos = 8 + bytes32(data, 4);
  if (pos + 4 > data.length) return;
  pos += 4 + bytes32(data, pos);
  if (pos + 20 > data.length) return;
  const size = bytes32(data, pos + 16);
  if (pos + 20 + size <= data.length) {
    addPicture(tags, data.subarray(pos + 20, pos + 20 + size), bytes32(data, 0) === 3);
  }
}

function decodePicture(data: Uint8Array) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const output = new Uint8Array(Math.floor(data.length * 3 / 4));
  let buffer = 0;
  let bits = 0;
  let used = 0;
  for (const byte of data) {
    if (byte === 61) break;
    const value = alphabet.indexOf(String.fromCharCode(byte));
    if (value < 0) {
      if (byte <= 32) continue;
      return undefined;
    }
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output[used++] = (buffer >> bits) & 255;
    }
  }
  return output.subarray(0, used);
}

function comments(tags: AudioTags, data: Uint8Array) {
  if (data.length < 8) return;
  let pos = 4 + bytes32(data, 0, true);
  if (pos + 4 > data.length) return;
  const count = bytes32(data, pos, true);
  pos += 4;
  for (let i = 0; i < count && pos + 4 <= data.length; i++) {
    const size = bytes32(data, pos, true);
    pos += 4;
    if (pos + size > data.length) break;
    const comment = data.subarray(pos, pos + size);
    pos += size;
    const split = comment.indexOf(61);
    if (split < 1 || split > 32) continue;
    const key = latin(comment.subarray(0, split)).toLowerCase();
    const value = comment.subarray(split + 1);
    if (key === 'title' || key === 'artist' || key === 'album') tags[key] ??= text(value);
    if (key === 'metadata_block_picture') {
      const picture = decodePicture(value);
      if (picture) pictureBlock(tags, picture);
    }
  }
}

async function flac(read: ReadBytes): Promise<AudioTags> {
  const tags: AudioTags = {};
  let offset = 4;
  for (let block = 0; block < 128; block++) {
    const head = await read(offset, 4);
    if (head.length < 4) break;
    const type = head[0] & 127;
    const length = head[1] * 65536 + head[2] * 256 + head[3];
    if ((type === 4 || type === 6) && length >= 8 && length <= LIMIT) {
      const data = await read(offset + 4, length);
      if (data.length !== length) break;
      if (type === 4) comments(tags, data);
      else pictureBlock(tags, data);
    }
    if (head[0] & 128) break;
    offset += 4 + length;
  }
  return tags;
}

async function ogg(read: ReadBytes): Promise<AudioTags> {
  const tags: AudioTags = {};
  let offset = 0;
  let parts: Uint8Array[] = [];
  let length = 0;
  let stream: number | undefined;
  for (let page = 0; page < 256 && offset < LIMIT; page++) {
    const head = await read(offset, 27);
    if (head.length !== 27 || latin(head.subarray(0, 4)) !== 'OggS') break;
    const segments = await read(offset + 27, head[26]);
    if (segments.length !== head[26]) break;
    const bytes = segments.reduce((sum, part) => sum + part, 0);
    const start = offset + 27 + segments.length;
    offset = start + bytes;
    const serial = bytes32(head, 14, true);
    if (stream !== undefined && serial !== stream) continue;
    const data = await read(start, bytes);
    if (data.length !== bytes) break;
    let cursor = 0;
    for (const part of segments) {
      parts.push(data.subarray(cursor, cursor + part));
      cursor += part;
      length += part;
      if (length > LIMIT) return tags;
      if (part === 255) continue;
      const packet = new Uint8Array(length);
      let at = 0;
      for (const chunk of parts) {
        packet.set(chunk, at);
        at += chunk.length;
      }
      parts = [];
      length = 0;
      const signature = latin(packet.subarray(0, 8));
      const vorbis = latin(packet.subarray(1, 7)) === 'vorbis';
      if (signature === 'OpusHead' || (vorbis && packet[0] === 1)) stream = serial;
      if (signature === 'OpusTags' || (vorbis && packet[0] === 3)) {
        comments(tags, packet.subarray(signature === 'OpusTags' ? 8 : 7));
        return tags;
      }
    }
  }
  return tags;
}

async function mp4(read: ReadBytes, size: number): Promise<AudioTags> {
  const tags: AudioTags = {};
  let remaining = 2048;
  async function scan(start: number, end: number, depth: number, field?: keyof AudioTags) {
    for (let pos = start; pos + 8 <= end && remaining-- > 0;) {
      const head = await read(pos, 16);
      if (head.length < 8) break;
      const atom = latin(head.subarray(4, 8));
      const short = bytes32(head, 0);
      const headerLength = short === 1 ? 16 : 8;
      if (head.length < headerLength) break;
      const length = short === 1 ? bytes32(head, 8) * 4294967296 + bytes32(head, 12) : short || end - pos;
      const boundary = pos + length;
      if (length < headerLength || boundary > end) break;
      const payload = pos + headerLength;
      if (depth < 6 && ['moov', 'udta', 'meta', 'ilst', '©nam', '©ART', 'aART', '©alb', 'covr'].includes(atom)) {
        const mapped = atom === '©nam' ? 'title' : atom === '©ART' || atom === 'aART' ? 'artist'
          : atom === '©alb' ? 'album' : atom === 'covr' ? 'artwork' : undefined;
        await scan(payload + (atom === 'meta' ? 4 : 0), boundary, depth + 1, mapped);
      } else if (atom === 'data' && field && boundary - payload > 8 && boundary - payload <= (field === 'artwork' ? LIMIT / 2 : 16384)) {
        const data = await read(payload, boundary - payload);
        if (field === 'artwork') addPicture(tags, data.subarray(8));
        else tags[field] ??= text(data.subarray(8), data[3] === 2 ? 2 : 3);
      }
      pos = boundary;
    }
  }
  await scan(0, size, 0);
  return tags;
}

export async function readAudioTags(read: ReadBytes, size: number): Promise<AudioTags> {
  const head = await read(0, 12);
  if (head.length < 10) return {};
  if (latin(head.subarray(0, 3)) === 'ID3') {
    const length = sync(head, 6);
    if (length <= LIMIT) return id3(head, await read(10, length));
  }
  if (latin(head.subarray(0, 4)) === 'fLaC') return flac(read);
  if (latin(head.subarray(0, 4)) === 'OggS') return ogg(read);
  if (latin(head.subarray(4, 8)) === 'ftyp') return mp4(read, size);
  return {};
}
