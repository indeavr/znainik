import path from 'node:path'
import { env } from 'node:process'
import { fileURLToPath } from 'node:url'

import bundleAnalyzer from '@next/bundle-analyzer'

// Analyze only when explicitly requested; keep normal builds lightweight.
const withBundleAnalyzer = bundleAnalyzer({ enabled: env.ANALYZE === 'true' })
const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Next.js config factory.
 *
 * Avoids direct `process.env` usage to satisfy lint rules and uses
 * phase-aware configuration to select a writable dist directory in dev
 * and the default `.next` in other phases (compatible with Vercel).
 */
/**
 * Creates the Next.js configuration based on the current phase.
 *
 * - Uses a writable `distDir` in development to avoid permission issues.
 * - Falls back to `.next` for other phases, keeping Vercel compatibility.
 */
const createNextConfig = (phase) =>
  withBundleAnalyzer({
    env: {
      NEXT_PUBLIC_DEPLOYMENT_ENV:
        env.VERCEL_ENV ||
        (env.NODE_ENV === 'production' ? 'production' : 'development')
    },
    // Without an extension the file would go out as one for downloading; Apple
    // reads only JSON there.
    async headers() {
      return [
        {
          source: '/.well-known/apple-app-site-association',
          headers: [{ key: 'Content-Type', value: 'application/json' }]
        }
      ]
    },
    async redirects() {
      return [
        // The library moved to izvor.azaira.bg when it was renamed Извор. Pages on
        // the old address move for good, path and query kept. /api stays on both
        // addresses: Guardian Circle reads /api/articles there and refuses
        // redirects. /_next stays too, for tabs opened before the move.
        {
          source: '/:path((?!api/|_next/).*)',
          has: [{ type: 'host', value: 'znainik.azaira.bg' }],
          destination: 'https://izvor.azaira.bg/:path',
          permanent: true
        },
        // A saved copy opens from the device (public/zapazeni-sw.js); one that is
        // not saved here goes on to the live article.
        {
          source: '/zapazeni/:slug',
          destination: '/:slug',
          permanent: false
        },
        { source: '/index', destination: '/', permanent: true },
        { source: '/feed.xml', destination: '/feed', permanent: true },
        { source: '/dao/page', destination: '/dao', permanent: true },
        {
          source: '/dao/TaoTeChingOracle',
          destination: '/dao',
          permanent: true
        }
      ]
    },
    staticPageGenerationTimeout: 300,
    experimental: { cpus: 1, staticGenerationMaxConcurrency: 1 },
    // Use a writable distDir in development to avoid local permission issues,
    // default to `.next` in other phases for Vercel compatibility.
    distDir:
      env.NEXT_DIST_DIR ||
      (phase === 'phase-development-server' ? '.next-dev-writable-1' : '.next'),
    outputFileTracingRoot: dirname,
    images: {
      remotePatterns: [
        { protocol: 'https', hostname: 'www.notion.so' },
        { protocol: 'https', hostname: 'app.notion.com' },
        { protocol: 'https', hostname: 'img.notionusercontent.com' },
        { protocol: 'https', hostname: 's3-us-west-2.amazonaws.com' },
        { protocol: 'https', hostname: 'notion.so' },
        { protocol: 'https', hostname: 'images.unsplash.com' },
        { protocol: 'https', hostname: 'abs.twimg.com' },
        { protocol: 'https', hostname: 'pbs.twimg.com' },
        { protocol: 'https', hostname: 's3.us-west-2.amazonaws.com' }
      ],
      // AVIF alone: Safari names WebP first, and Vercel gives out the first format it knows, so
      // iPhones got files three times heavier. A browser without AVIF still gets a picture.
      formats: ['image/avif'],
      // 720 is the text of an article on an ordinary monitor, 960 to 1440 on phones and enlarged
      // screens. 2400 is a cover on a sharp screen, 512 a card on a phone. The rest are the
      // defaults, for pages that are already open.
      imageSizes: [16, 32, 48, 64, 96, 128, 256, 384, 512],
      deviceSizes: [
        640, 720, 750, 828, 960, 1080, 1200, 1320, 1440, 1920, 2048, 2400, 3840
      ],
      // The pictures of the articles are prepared at 100: the right size saves far more than
      // a worse picture would.
      qualities: [60, 75, 100],
      // A picture never changes under its address, so it is prepared once and kept for a month.
      minimumCacheTTL: 31 * 24 * 60 * 60,
      dangerouslyAllowSVG: true,
      contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;"
    },

    webpack: (config) => {
      // Workaround for ensuring that `react` and `react-dom` resolve correctly
      // when using a locally-linked version of `react-notion-x`.
      // @see https://github.com/vercel/next.js/issues/50391
      config.resolve.alias.react = path.resolve(dirname, 'node_modules/react')
      config.resolve.alias['react-dom'] = path.resolve(
        dirname,
        'node_modules/react-dom'
      )
      return config
    },

    // See https://react-tweet.vercel.app/next#troubleshooting
    transpilePackages: ['react-tweet']
  })

export default createNextConfig
