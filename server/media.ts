import path from 'path';

export const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB (Supabase storage bucket cap / direct upload)
export const MAX_AUDIO_DURATION_SECONDS = 600; // 10 min
export const MAX_VIDEO_DURATION_SECONDS = 300; // 5 min

export const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
]);

export const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
]);

export const ALLOWED_AUDIO_EXT_RE = /\.(mp3|wav|webm|ogg|m4a|aac|mp4)$/i;
export const ALLOWED_VIDEO_EXT_RE = /\.(mp4|webm|mov|ogv)$/i;

export interface DetectedAudioOrVideo {
  mediaKind: 'audio' | 'video';
  mimeType: string;
  extension: string;
  browserPlayableNote?: string;
}

/**
 * Inspect actual binary magic bytes for audio and video containers so spoofed
 * extensions or text/executable payloads are strictly rejected.
 */
export function detectAudioOrVideoSignature(
  buffer: Buffer,
  declaredMime: string,
  originalName: string,
  expectedKind?: 'audio' | 'video'
): DetectedAudioOrVideo | null {
  if (!buffer || buffer.length < 12) return null;

  const mime = (declaredMime || '').toLowerCase().split(';')[0].trim();
  const ext = path.extname(originalName || '').toLowerCase();

  // 1. WAV: RIFF....WAVE
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    if (expectedKind === 'video') return null;
    return { mediaKind: 'audio', mimeType: 'audio/wav', extension: 'wav' };
  }

  // 2. OGG: OggS
  if (buffer.subarray(0, 4).toString('ascii') === 'OggS') {
    const isVid = expectedKind === 'video' || mime.startsWith('video/') || ext === '.ogv';
    return {
      mediaKind: isVid ? 'video' : 'audio',
      mimeType: isVid ? 'video/ogg' : 'audio/ogg',
      extension: isVid ? 'ogv' : 'ogg',
    };
  }

  // 3. MP3: ID3 tag or MPEG frame sync (0xFF 0xFB / 0xF3 / 0xF2 / 0xE0+)
  const isId3 = buffer.subarray(0, 3).toString('ascii') === 'ID3';
  const isMp3Sync = buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0;
  if (isId3 || isMp3Sync) {
    if (expectedKind === 'video') return null;
    return { mediaKind: 'audio', mimeType: 'audio/mpeg', extension: 'mp3' };
  }

  // 4. WebM / Matroska EBML header: 0x1A 0x45 0xDF 0xA3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    const isAudioOnly =
      expectedKind === 'audio' ||
      (mime.startsWith('audio/') && expectedKind !== 'video');
    return {
      mediaKind: isAudioOnly ? 'audio' : 'video',
      mimeType: isAudioOnly ? 'audio/webm' : 'video/webm',
      extension: 'webm',
    };
  }

  // 5. ISO BMFF (MP4 / M4A / MOV): offset 4 == 'ftyp'
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii').toLowerCase();
    const isQuickTime = brand.startsWith('qt') || ext === '.mov' || mime === 'video/quicktime';
    const isAudioM4a =
      expectedKind === 'audio' ||
      brand === 'm4a ' ||
      ext === '.m4a' ||
      mime === 'audio/mp4' ||
      mime === 'audio/x-m4a';

    if (isAudioM4a && expectedKind !== 'video') {
      return { mediaKind: 'audio', mimeType: 'audio/mp4', extension: 'm4a' };
    }
    if (isQuickTime) {
      return {
        mediaKind: 'video',
        mimeType: 'video/quicktime',
        extension: 'mov',
        browserPlayableNote:
          'MOV containers play natively in Safari and can be downloaded on browsers that do not decode QuickTime codecs.',
      };
    }
    return { mediaKind: 'video', mimeType: 'video/mp4', extension: 'mp4' };
  }

  return null;
}
