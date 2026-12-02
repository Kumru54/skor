import tailwindcss from '@tailwindcss/vite';
import legacy from '@vitejs/plugin-legacy';
import react from '@vitejs/plugin-react';
import path from 'path';
import postcss from 'postcss';
import postcssCascadeLayers from '@csstools/postcss-cascade-layers';
import postcssColorMixFunction from '@csstools/postcss-color-mix-function';
import postcssOklabFunction from '@csstools/postcss-oklab-function';
import { fileURLToPath } from 'url';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function unwrapPseudoFunction(selector: string, fnName: string): string {
  const token = `:${fnName}(`;
  let out = selector;
  let guard = 0;
  while (out.includes(token) && guard++ < 20) {
    const start = out.indexOf(token);
    let depth = 0;
    let end = -1;
    for (let i = start + token.length - 1; i < out.length; i++) {
      if (out[i] === '(') depth++;
      else if (out[i] === ')') {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end === -1) break;
    const inner = out.slice(start + token.length, end);
    // Only unwrap simple single-branch selectors cleanly
    const replacement = inner.includes(',') ? inner.split(',')[0].trim() : inner;
    out = out.slice(0, start) + replacement + out.slice(end + 1);
  }
  return out;
}

/**
 * Downlevels Tailwind v4 CSS features (@layer, oklch(), color-mix(), in oklab,
 * @supports -webkit-hyphens root defaults, :where/:is) so older Android 11 /
 * armeabi-v7a System WebViews (Chrome 61+) render all colors, borders, gradients & layout properly.
 */
function legacyCssCompatPlugin(): Plugin {
  const processor = postcss([
    postcssOklabFunction({ preserve: false }),
    postcssColorMixFunction({ preserve: false }),
    postcssCascadeLayers(),
  ]);

  return {
    name: 'legacy-css-compat',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === 'asset' && file.fileName.endsWith('.css')) {
          const cssText =
            typeof file.source === 'string'
              ? file.source
              : Buffer.from(file.source).toString('utf8');
          const result = await processor.process(cssText, { from: file.fileName });
          const root = postcss.parse(result.css);

          root.walkAtRules((atRule) => {
            if (atRule.name === 'supports') {
              // Unwrap Tailwind's root --tw-* variable defaults block
              if (
                atRule.params.includes('-webkit-hyphens') ||
                atRule.params.includes('-moz-orient')
              ) {
                atRule.replaceWith(...(atRule.nodes || []));
              } else if (atRule.params.includes('color-mix(')) {
                // Remove color-mix @supports overrides (rgba fallback is already emitted before it)
                atRule.remove();
              }
            }
          });

          root.walkDecls((decl) => {
            if (decl.value.includes(' in oklab') || decl.value.includes(' in oklch') || decl.value.includes(' in lab') || decl.value.includes(' in lch') || decl.value.includes(' in hsl') || decl.value.includes(' in srgb')) {
              decl.value = decl.value.replace(/\s+in\s+(oklab|oklch|lab|lch|hsl|srgb)\b/g, '');
            }
            if (decl.prop === '--tw-ring-offset-width' && decl.value.trim() === '0') {
              decl.value = '0px';
            }
          });

          root.walkRules((rule) => {
            if (rule.selector.includes(':where(') || rule.selector.includes(':is(')) {
              // Keep standard CSS selectors without :where/:is for Chrome < 88
              let sel = unwrapPseudoFunction(rule.selector, 'where');
              sel = unwrapPseudoFunction(sel, 'is');
              rule.selector = sel;
            }
          });

          file.source = root.toString();
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      legacy({
        targets: ['chrome >= 61', 'android >= 6', 'ios >= 11'],
        modernTargets: ['chrome >= 61', 'chromeAndroid >= 61', 'ios >= 11'],
        modernPolyfills: true,
        renderLegacyChunks: true,
      }),
      legacyCssCompatPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icon.svg'],
        manifest: {
          id: '/',
          name: '3 Bant Bilardo Skorboard',
          short_name: '3Bant Skor',
          description:
            '3 top ve 3 bant bilardo için profesyonel turnuva skorboardu, şut saati (shot clock), mola takibi ve detaylı maç istatistikleri.',
          theme_color: '#09090b',
          background_color: '#09090b',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          lang: 'tr',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    build: {
      target: 'es2015',
      cssTarget: 'chrome61',
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
