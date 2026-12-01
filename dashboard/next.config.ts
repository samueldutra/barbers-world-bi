import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === 'development'
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://ajxmbhfmitehmxvjkcdk.supabase.co'
const supabaseWs = supabaseUrl.replace(/^http/, 'ws')

/**
 * Content-Security-Policy sem nonce (mantém as páginas estáticas): scripts só do próprio
 * domínio + Google Maps; bloqueia plugins, <base> e formulários pra fora, e o app não pode
 * ser embutido em iframe. 'unsafe-inline' em script é exigido pelo Next sem nonce.
 * Imagens liberadas em https: porque as fotos de produto vêm de CDNs variados (Bling, Nuvemshop).
 * Google Maps (Prospecção): domínios da doc de CSP da Maps JavaScript API.
 * vercel.live / pusher: barra de comentários dos previews da Vercel.
 * @see node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} blob: https://*.googleapis.com https://*.gstatic.com https://*.google.com https://vercel.live`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://vercel.live",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com https://vercel.live https://assets.vercel.com",
  `connect-src 'self' ${supabaseUrl} ${supabaseWs} https://*.googleapis.com https://*.gstatic.com https://*.google.com https://vercel.live wss://ws-us3.pusher.com`,
  "worker-src 'self' blob:",
  "frame-src 'self' https://*.google.com https://vercel.live",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ')

/**
 * Security headers — mesma configuração do datapro-findash + CSP.
 * @see https://nextjs.org/docs/advanced-features/security-headers
 */
const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
];

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.bling.com.br' },
      // Imagens dos produtos copiadas pro Supabase Storage (bucket produtos-imagens).
      { protocol: 'https', hostname: 'ajxmbhfmitehmxvjkcdk.supabase.co', pathname: '/storage/v1/object/public/**' },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
  poweredByHeader: false,
};

export default nextConfig;
