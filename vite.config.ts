import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

function cleanViteEnv(value: string | undefined): string {
  if (!value) return '';
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  if (!trimmed || lower === 'null' || lower === 'undefined' || lower === 'none' || lower === 'nil') {
    return '';
  }
  return trimmed;
}

function isValidHttpUrl(candidate: string): boolean {
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      Boolean(host) &&
      host !== 'null' &&
      host !== 'undefined' &&
      host !== 'base'
    );
  } catch {
    return false;
  }
}

export default defineConfig(({mode}) => {
  const env = {...loadEnv(mode, process.cwd(), ''), ...process.env};
  const projectRef = cleanViteEnv(env.ADVENT_SUPABASE_PROJECT_REF || env.ADVENT_SUPABASE_PROJECT_REF_2);
  const urlCandidates = [
    env.VITE_SUPABASE_URL,
    env.SUPABASE_URL,
    env.NEXT_PUBLIC_ADVENT_SUPABASE_URL,
    env.ADVENT_SUPABASE_URL,
    env.ADVENT_SUPABASE_URL_2,
    projectRef && /^[a-z0-9-]+$/i.test(projectRef) ? `https://${projectRef}.supabase.co` : '',
  ];
  const supabaseUrl = urlCandidates.map(cleanViteEnv).find((c) => isValidHttpUrl(c)) || '';
  const keyCandidates = [
    env.VITE_SUPABASE_ANON_KEY,
    env.SUPABASE_ANON_KEY,
    env.NEXT_PUBLIC_ADVENT_SUPABASE_ANON_KEY,
    env.NEXT_PUBLIC_ADVENT_SUPABASE_PUBLISHABLE_KEY,
    env.ADVENT_SUPABASE_PUBLISHABLE_KEY,
    env.ADVENT_SUPABASE_PUBLISHABLE_KEY_2,
    env.ADVENT_SUPABASE_ANON_KEY,
    env.ADVENT_SUPABASE_ANON_KEY_2,
  ];
  const supabaseAnonKey = keyCandidates.map(cleanViteEnv).find(Boolean) || '';

  return {
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(supabaseAnonKey),
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {
              recursive: true,
              force: true,
              filter: (source) => !/\.jpe?g$/i.test(source),
            });
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
              return 'vendor-react';
            }
            if (id.includes('/motion/') || id.includes('/framer-motion/')) {
              return 'vendor-motion';
            }
            if (id.includes('/lucide-react/')) {
              return 'vendor-icons';
            }
            if (id.includes('/@supabase/')) {
              return 'vendor-supabase';
            }
            if (id.includes('/pdf-lib/') || id.includes('/@pdf-lib/') || id.includes('/pdfjs-dist/')) {
              return 'vendor-pdf';
            }
            if (id.includes('/heic-decode/') || id.includes('/bmp-js/') || id.includes('/qrcode/')) {
              return 'vendor-media';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
      dedupe: ['react', 'react-dom', 'motion', 'motion/react'],
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'motion/react',
        'lucide-react',
        '@supabase/supabase-js',
        'qrcode',
        'pdfjs-dist',
        'pdf-lib',
        '@pdf-lib/fontkit',
        'bmp-js',
        'heic-decode',
      ],
    },
    envPrefix: ['VITE_', 'NEXT_PUBLIC_ADVENT_SUPABASE_'],
    server: {
      allowedHosts: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
