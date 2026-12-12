# sample-property

A site built from the shared template.

- `npm run content -w @perch/site-sample-property` fetches content from Strapi (needs `STRAPI_URL` and `BUILD_EXPORT_SECRET`).
- `npm run dev -w @perch/site-sample-property` starts Vite. The PHP handlers are mocked in development (unlock password: `demo`).
- `npm run build -w @perch/site-sample-property` fetches content, builds the app and generates the PHP files into `dist/`.
- `npm run build:fixture -w @perch/site-sample-property` builds from `fixtures/export.json` without Strapi.

The folder name must match the **slug** of the Site entry in Strapi.
