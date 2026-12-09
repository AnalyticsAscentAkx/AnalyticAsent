import rehypeShiki from '@leafac/rehype-shiki'
import nextMDX from '@next/mdx'
import { Parser } from 'acorn'
import jsx from 'acorn-jsx'
import escapeStringRegexp from 'escape-string-regexp'
import { readFileSync } from 'fs'
import * as path from 'path'
import { recmaImportImages } from 'recma-import-images'
import remarkGfm from 'remark-gfm'
import { remarkRehypeWrap } from 'remark-rehype-wrap'
import rehypeUnwrapImages from 'rehype-unwrap-images'
import shiki from 'shiki'
import { unifiedConditional } from 'unified-conditional'

/** @type {import('next').NextConfig} */
const nextConfig = {
  pageExtensions: ['js', 'jsx', 'ts', 'tsx', 'mdx'],
  // The afterlabel engine commit, read from the synced files' header, so an opt-in contribution can say which
  // parser read it. Empty when the header is missing.
  env: {
    AFTERLABEL_ENGINE_SHA:
      /at ([0-9a-f]{40}) /.exec(readFileSync('src/lib/afterlabel/engine/index.ts', 'utf8').split('\n')[0])?.[1] ?? '',
  },
  // onnxruntime-web (under the Afterlabel text recognition) names its 27 MB WebAssembly file with new URL(),
  // which webpack would copy into the build; Cloudflare Pages refuses files over 25 MiB. The library loads it
  // from its CDN at run time instead (transformers.js sets the path), so the reference is left alone.
  webpack(config) {
    config.module.rules.push({ test: /[\\/]onnxruntime-web[\\/]/, parser: { url: false } })
    return config
  },
  // /afterlabel was a static file (public/afterlabel.html) until 2026-10-23 and is now a Next route. The old
  // URL was never linked but may be bookmarked.
  // /client-analytics and /data-services are pre-rebuild pages Google still crawls and reports as 404;
  // /clinet-analytics is a typo of the first that picked up a link somewhere.
  async redirects() {
    return [
      { source: '/afterlabel.html', destination: '/afterlabel', permanent: true },
      { source: '/client-analytics', destination: '/work', permanent: true },
      { source: '/clinet-analytics', destination: '/work', permanent: true },
      { source: '/data-services', destination: '/services', permanent: true },
    ]
  },
}

function remarkMDXLayout(source, metaName) {
  let parser = Parser.extend(jsx())
  let parseOptions = { ecmaVersion: 'latest', sourceType: 'module' }

  return (tree) => {
    let imp = `import _Layout from '${source}'`
    let exp = `export default function Layout(props) {
      return <_Layout {...props} ${metaName}={${metaName}} />
    }`

    tree.children.push(
      {
        type: 'mdxjsEsm',
        value: imp,
        data: { estree: parser.parse(imp, parseOptions) },
      },
      {
        type: 'mdxjsEsm',
        value: exp,
        data: { estree: parser.parse(exp, parseOptions) },
      },
    )
  }
}

export default async function config() {
  let highlighter = await shiki.getHighlighter({
    theme: 'css-variables',
  })

  let withMDX = nextMDX({
    extension: /\.mdx$/,
    options: {
      recmaPlugins: [recmaImportImages],
      rehypePlugins: [
        [rehypeShiki, { highlighter }],
        rehypeUnwrapImages,
        [
          remarkRehypeWrap,
          {
            node: { type: 'mdxJsxFlowElement', name: 'Typography' },
            start: ':root > :not(mdxJsxFlowElement)',
            end: ':root > mdxJsxFlowElement',
          },
        ],
      ],
      remarkPlugins: [
        remarkGfm,
        [
          unifiedConditional,
          [
            new RegExp(`^${escapeStringRegexp(path.resolve('src/app/blog'))}`),
            [[remarkMDXLayout, '@/app/blog/wrapper', 'article']],
          ],
          [
            new RegExp(`^${escapeStringRegexp(path.resolve('src/app/work'))}`),
            [[remarkMDXLayout, '@/app/work/wrapper', 'caseStudy']],
          ],
        ],
      ],
    },
  })

  return withMDX(nextConfig)
}
