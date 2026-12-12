import zlib from 'node:zlib';
import type { NextFunction, Request, Response } from 'express';

const COMPRESSIBLE_CONTENT_TYPE_RE =
  /^(?:text\/|application\/(?:javascript|x-javascript|ecmascript|json|manifest\+json|ld\+json|xml)|image\/svg\+xml)/i;

const SKIP_BINARY_EXTENSION_RE =
  /\.(?:png|jpe?g|webp|avif|gif|ico|woff2?|mp4|webm|mov|mp3|m4a|ogg|wav|pdf|zip)$/i;

function selectEncoding(acceptEncodingHeader: string | string[] | undefined): 'br' | 'gzip' | null {
  const raw = Array.isArray(acceptEncodingHeader)
    ? acceptEncodingHeader.join(',')
    : String(acceptEncodingHeader || '').toLowerCase();
  if (!raw) return null;
  if (/\bbr\b/.test(raw)) return 'br';
  if (/\bgzip\b/.test(raw)) return 'gzip';
  return null;
}

function appendVaryHeader(res: Response, headerName: string): void {
  const existing = res.getHeader('Vary');
  if (!existing) {
    res.setHeader('Vary', headerName);
    return;
  }
  const currentList = String(existing)
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  if (!currentList.some((v) => v.toLowerCase() === headerName.toLowerCase())) {
    currentList.push(headerName);
    res.setHeader('Vary', currentList.join(', '));
  }
}

/**
 * Lightweight built-in zlib HTTP compression middleware for text/JSON/JS/CSS/SVG responses.
 * Explicitly skips 206 byte-range responses, already-compressed media/PDFs, and small payloads (<1 KiB).
 */
export function createCompressionMiddleware(minBytes = 1024) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method === 'HEAD' || SKIP_BINARY_EXTENSION_RE.test(req.path || '')) {
      next();
      return;
    }

    const encoding = selectEncoding(req.headers['accept-encoding']);
    appendVaryHeader(res, 'Accept-Encoding');
    if (!encoding) {
      next();
      return;
    }

    const originalWrite = res.write.bind(res);
    const originalEnd = res.end.bind(res);
    let streamEnded = false;
    let compressor: zlib.BrotliCompress | zlib.Gzip | null = null;
    let decided = false;
    let passthrough = false;
    const bufferedChunks: Buffer[] = [];
    let bufferedBytes = 0;

    const shouldCompress = (): boolean => {
      if (res.statusCode === 204 || res.statusCode === 206 || res.statusCode === 304) {
        return false;
      }
      if (res.getHeader('Content-Encoding')) return false;
      const cc = String(res.getHeader('Cache-Control') || '');
      if (cc.toLowerCase().includes('no-transform')) return false;
      const contentType = String(res.getHeader('Content-Type') || '');
      if (!COMPRESSIBLE_CONTENT_TYPE_RE.test(contentType)) return false;
      const contentLengthHeader = res.getHeader('Content-Length');
      if (contentLengthHeader !== undefined) {
        const len = Number(contentLengthHeader);
        if (Number.isFinite(len) && len < minBytes) return false;
      }
      return true;
    };

    const startCompressor = () => {
      res.removeHeader('Content-Length');
      res.setHeader('Content-Encoding', encoding);
      compressor =
        encoding === 'br'
          ? zlib.createBrotliCompress({
              params: {
                [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
              },
            })
          : zlib.createGzip({ level: 6 });

      compressor.on('data', (chunk: Buffer) => {
        originalWrite(chunk);
      });
      compressor.on('end', () => {
        if (!streamEnded) {
          streamEnded = true;
          originalEnd();
        }
      });
      // Forward backpressure: when the compressor drains, let the writer (e.g. a pipe from a file stream) resume.
      compressor.on('drain', () => {
        res.emit('drain');
      });
      compressor.on('error', () => {
        passthrough = true;
      });
    };

    const flushBufferedAsRaw = () => {
      passthrough = true;
      for (const chunk of bufferedChunks) {
        originalWrite(chunk);
      }
      bufferedChunks.length = 0;
    };

    (res as Response & { write: typeof res.write }).write = ((
      chunk: unknown,
      encodingOrCb?: BufferEncoding | ((error?: Error | null) => void),
      cb?: (error?: Error | null) => void
    ): boolean => {
      const enc = typeof encodingOrCb === 'string' ? encodingOrCb : undefined;
      const callback = typeof encodingOrCb === 'function' ? encodingOrCb : cb;
      const buf = Buffer.isBuffer(chunk)
        ? chunk
        : typeof chunk === 'string'
        ? Buffer.from(chunk, enc || 'utf8')
        : chunk instanceof Uint8Array
        ? Buffer.from(chunk)
        : null;

      if (!buf) {
        return originalWrite(chunk as string, encodingOrCb as BufferEncoding, cb);
      }

      if (passthrough) {
        return originalWrite(buf, callback);
      }
      if (compressor) {
        return compressor.write(buf, callback);
      }

      if (!decided) {
        bufferedChunks.push(buf);
        bufferedBytes += buf.length;
        if (bufferedBytes >= minBytes) {
          decided = true;
          if (shouldCompress()) {
            startCompressor();
            for (const item of bufferedChunks) {
              compressor!.write(item);
            }
            bufferedChunks.length = 0;
            callback?.(null);
            return true;
          }
          flushBufferedAsRaw();
        }
        callback?.(null);
        return true;
      }

      return originalWrite(buf, callback);
    }) as typeof res.write;

    (res as Response & { end: typeof res.end }).end = ((
      chunk?: unknown,
      encodingOrCb?: BufferEncoding | (() => void),
      cb?: () => void
    ): Response => {
      const enc = typeof encodingOrCb === 'string' ? encodingOrCb : undefined;
      const callback = typeof encodingOrCb === 'function' ? encodingOrCb : cb;

      let finalBuf: Buffer | null = null;
      if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
        finalBuf = Buffer.isBuffer(chunk)
          ? chunk
          : typeof chunk === 'string'
          ? Buffer.from(chunk, enc || 'utf8')
          : chunk instanceof Uint8Array
          ? Buffer.from(chunk)
          : Buffer.from(String(chunk), 'utf8');
      }

      if (passthrough) {
        return originalEnd(finalBuf as unknown as string, callback);
      }

      if (compressor) {
        if (finalBuf && finalBuf.length > 0) {
          compressor.write(finalBuf);
        }
        if (callback) res.once('finish', callback);
        compressor.end();
        return res;
      }

      if (finalBuf && finalBuf.length > 0) {
        bufferedChunks.push(finalBuf);
        bufferedBytes += finalBuf.length;
      }

      decided = true;
      if (bufferedBytes >= minBytes && shouldCompress()) {
        startCompressor();
        if (callback) res.once('finish', callback);
        for (const item of bufferedChunks) {
          compressor!.write(item);
        }
        bufferedChunks.length = 0;
        compressor!.end();
        return res;
      }

      const combined = bufferedChunks.length > 0 ? Buffer.concat(bufferedChunks) : undefined;
      bufferedChunks.length = 0;
      return combined ? originalEnd(combined, callback) : originalEnd(callback);
    }) as typeof res.end;

    next();
  };
}
