# Portfolio: bhikkhuni.net redesign case study

A case study of the bhikkhuni.net website redesign for Alliance for Bhikkhunis. The content is modeled and managed in **Contentful**, a headless CMS. The page is built from that content and published with **GitHub Pages**.

```
Contentful (content is edited and published)  ──>  GitHub Actions (builds the page)  ──>  GitHub Pages (public website)
```

## How it works

- The content model and all content were created by hand in the Contentful web app.
- `scripts/build.js` asks Contentful's Content Delivery API for the published Portfolio page and the entries and images it references. It then writes one static, accessible HTML page.
- `.github/workflows/deploy.yml` runs the build and publishes the result to GitHub Pages.
- Images are served by Contentful's Images API, resized and converted to WebP for each screen size.

## Content model

| Content type (ID) | Fields | Purpose |
|---|---|---|
| Portfolio page (`portfolio`) | title, slug, author, subtitle, intro, metrics →, sections →, skillsHeading, skills →, status, liveSiteUrl, linkedinUrl, seoDescription, socialImage | Assembles the page from reusable entries. A new case study is a new entry with its own slug. |
| Case study section (`caseStudySection`) | heading, before, after, beforeImage, beforeCaption, afterImage, afterCaption | One before/after story. Editors reorder sections by dragging references. |
| Metric (`metric`) | value, label | Headline numbers, kept short by validation |
| Skill (`skill`) | name, description | Skill areas with evidence. They can be reused and reordered for each application. |

The editorial rules live in the model itself:
- Validations set length limits, a 50–160 character SEO description, a lowercase slug pattern, `https://` URLs and image-only media fields, and limit each reference field to the right content type.
- Help text under each field gives editors guidance.
- Each asset's description is used as its alt text.

## Setup

1. **Contentful:** go to Settings → API keys and create a key. Copy the **Space ID** and the **Content Delivery API access token**. This token can only read published content.
2. **GitHub:** go to Settings → Secrets and variables → Actions and add two repository secrets:
   - `CONTENTFUL_SPACE_ID`
   - `CONTENTFUL_DELIVERY_TOKEN`
3. Go to Settings → Pages and set the source to **GitHub Actions**.
4. Go to Actions → **Build and publish website** → **Run workflow**. The site's address is shown under the deploy step.

The workflow builds the entry with the slug `bhikkhuni-net-redesign`. To show a different one, change `PORTFOLIO_SLUG` in `.github/workflows/deploy.yml`.

## Updating content

Edit and publish in Contentful, then run **Build and publish website** again. The workflow also runs whenever a file in this repository changes.

**Optional: rebuild automatically when you publish.**

1. Create a fine-grained GitHub token. Limit it to this repository, with **Contents: Read and write**.
2. In Contentful, go to Settings → Webhooks and add a webhook:
   - **URL:** `POST https://api.github.com/repos/OWNER/portfolio/dispatches`
   - **Triggers:** Publish and Unpublish, for both Entry and Asset
   - **Headers:** a secret header `Authorization: Bearer <token>`, and a header `Accept: application/vnd.github+json`
   - **Content type:** `application/json`
   - **Custom payload:** `{"event_type":"contentful-publish"}`

## Troubleshooting

| What you see | Likely cause |
|---|---|
| "No published Portfolio page found" | The content type ID isn't `portfolio`, the slug doesn't match, or the entry isn't published |
| "Contentful answered 401" | Wrong Space ID or delivery token in the secrets |
| A field, section or image is missing on the page | A Field ID differs from the table above, or an entry or asset is still a draft |

## Build locally (optional)

You'll need Node.js 18 or newer.

1. Copy `.env.example` to `.env` and fill it in.
2. Run `npm run build`.
3. Open `dist/index.html` in your browser.
