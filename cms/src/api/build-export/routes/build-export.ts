export default {
  routes: [
    {
      method: 'GET',
      path: '/build-export/:siteSlug',
      handler: 'build-export.export',
      config: {
        // Auth is a dedicated bearer secret checked in the controller, not a Strapi user/token.
        auth: false,
        policies: [],
        middlewares: [],
      },
    },
  ],
};
