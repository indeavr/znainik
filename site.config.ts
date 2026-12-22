import { siteConfig } from './lib/site-config'

export default siteConfig({
  // the site's root Notion page (required)
  rootNotionPageId: '191d629f9cd280f395f3c663e216be68',
  // the workspace of that page: public pages from any other one are a 404 here,
  // so a library moved to another workspace needs its new id (`space_id` of the root block)
  rootNotionSpaceId: 'a4e2eff39fda4c77a752c23e8306a35e',

  // basic site info (required)
  name: 'Извор · Азайра',
  domain: 'izvor.azaira.bg',
  author: 'MarDaRaTin',

  // open graph metadata (optional)
  description:
    'Есенции за осъзнат живот, творчество, образование и Дао. Открий статии, древни знания и интерактивни приказки в живата библиотека на Азайра.',
  language: 'bg',

  // social usernames (optional)
  // twitter: 'indeavr',
  // github: 'indeavr',
  // linkedin: 'donevskimartin',
  // mastodon: '#', // optional mastodon profile URL, provides link verification
  // newsletter: '#', // optional newsletter URL
  // youtube: '#', // optional youtube channel name or `channel/UCGbXXXXXXXXXXXXXXXXXXXXXX`

  // default notion icon and cover images for site-wide consistency (optional)
  // page-specific values will override these site-wide defaults
  defaultPageIcon: '/logo/logo-circle.png',
  defaultPageCover: null,
  defaultPageCoverPosition: 0.5,

  // whether or not to enable support for LQIP preview images (optional)
  isPreviewImageSupportEnabled: true,

  // whether or not redis is enabled for caching generated preview images (optional)
  // NOTE: if you enable redis, you need to set the `REDIS_HOST` and `REDIS_PASSWORD`
  // environment variables. see the readme for more info
  isRedisEnabled: false,

  // map of notion page IDs to URL paths (optional)
  // any pages defined here will override their default URL paths
  // example:
  //
  // pageUrlOverrides: {
  //   '/foo': '067dd719a912471ea9a3ac10710e7fdf',
  //   '/bar': '0be6efce9daf42688f65c76b89f8eb27'
  // }
  // Use Notion page “Slug” property for friendly paths like "/fest".
  // If a page has Slug = "fest", it will resolve automatically without overrides.

  // Old addresses that lead on to the page's own. Those made of a page's id need no entry.
  pageUrlAdditions: {
    '/-a': '27dd629f9cd2808c9a79e70e33430b1f'
  },

  // whether to use the default notion navigation style or a custom one with links to
  // important pages. To use `navigationLinks`, set `navigationStyle` to `custom`.
  // navigationStyle: 'default'
  navigationStyle: 'custom',
  navigationLinks: [
    {
      title: 'Азайра',
      url: 'https://azaira.bg'
    }
    // {
    //   title: 'Contact',
    //   pageId: '6a29ebcb935a4f0689fe661ab5f3b8d1'
    // }
  ],

  // Приказки — по избор hub страница с linked view на базите.
  // Ако липсва, сайтът зарежда директно публикуваните full-page бази
  // чрез collection ID-тата по-долу (Publish to web на всяка база).
  // storiesNotionPageId: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  //
  // Канонични data sources (collection IDs):
  storiesTalesCollectionId: '1d60ef973b29403794d54f3cab682954',
  storiesEpisodesCollectionId: '05a02d8f95e54be6a59a53b0fdef5522'
})
