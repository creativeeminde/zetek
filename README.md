# StudioHub

A clean, multi-file static web refactor of the original single-file `hub.html` application.
All original markup, CSS cascade order, `!important` overrides, animations, dark mode logic, Supabase/R2/ImageKit integrations, `localStorage` keys, event handlers, and features are preserved verbatim with **no bundler and no framework rewrite**.

## Project Structure

```text
index.html                              # Head meta/preconnects, CDN scripts, theme init, HTML views/modals, stylesheet & deferred script imports
styles/
  01-base-models.css                    # Fonts, scrollbars, card view, runway carousel, leaderboard, hero
  02-responsive-mobile.css              # Mobile & small-tablet responsive overrides
  03-dreamflow.css                      # Dreamflow workflow editor & cinema overlay player
  04-queens-poses.css                   # Queens view & Poses masonry/lightbox views
  05-onlyclips-mobile.css               # OnlyClips mobile layout & scroll fixes
  06-closeup-feed-equipment.css         # Integrated Close Up, OnlyClips actions, Feed, Equipment, Model media toggles
  07-gooning-favorites-compare-stats.css# Gooning Wall, Favorites, Compare, Statistics
  08-nav-feed.css                       # Primary navigation, Feed layout/rails, embedded Feed hero banner
  09-equipment-closeup-runway-clips.css # Equipment canvas, Close Up ratings, Runway presentation, Models Interface, Home, Reel
  10-body-overrides.css                 # Late cascade overrides originally embedded inside <body> (loaded last to preserve !important order)
scripts/
  media-utils.js                        # Safe video hover/play utilities
  lazy-engine.js                        # Lazy loading & render state engine
  config.js                             # Supabase URL/key/client initialization & global state
  app-init.js                           # DOMContentLoaded listeners, tag library, multi-category picker
  features-enhancements.js              # Hotness rings, recently visited, auto-tagging, similar models, snap-to-grid, keyboard nav, series, confetti
  r2-uploader.js                        # Cloudflare R2 upload helper
  nav-more.js                           # Header "More" dropdown toggle
  media-performance.js                  # Pause off-view media without removing DOM nodes
  views/
    models-gallery.js                   # Models grid, card view toggle, tags, quick-tag thumbs
    clips.js                            # OnlyClips YouTube-style view, upload/player modals, leaderboard
    assets-closeup-runway.js            # All Assets, Close Up, Runway, Lightbox video progress bar
    infinite.js                         # Infinite canvas engine
    waves-hero.js                       # Waves & hero carousel
    playlists.js                        # Smart & manual playlists
    dreamflow.js                        # Dreamflow node-based workflow editor
    queens.js                           # Queens view (top-rated models)
    poses.js                            # Poses infinite-scroll view & upload modal
    mobile-patches.js                   # Mobile OnlyClips runtime patches
    closeup-patches.js                  # Close Up layout & menu reliability patches
    favorites.js                        # Favorites Hub
    history.js                          # Browsing history
    compare.js                          # Model comparison workspace
    statistics.js                       # Studio statistics dashboard
    gooning.js                          # Gooning Wall workspace
    clips-manager.js                    # OnlyClips taxonomy manager
    tournament.js                       # Tournament bracket view
    feed.js                             # Feed view, stats rail, hero position editor
    dreamflow-compilation.js            # Dreamflow compilation dashboard & fullscreen
    equipment.js                        # Equipment inspection view & fullscreen
    closeup-equipment-controls.js       # Close Up equipment link & +/- controls
    runway-fullscreen.js                # Runway fullscreen & aspect-ratio fitting
    clips-hierarchy.js                  # OnlyClips tag hierarchy & scroll-to-top
    models-interface.js                 # Fullscreen Models Interface overlay
    clips-fullscreen-zoom.js            # OnlyClips fullscreen zoom controls
    home-init.js                        # Home tile navigation init
    reel.js                             # Reel vertical video player
    clips-prefs.js                      # OnlyClips sort/featured preferences
```

## Run Locally (Static Server)

No build step is required. Serve the project root with any static HTTP server:

```bash
# Option 1: Python 3
python3 -m http.server 8080

# Option 2: Node (serve)
npx serve .

# Option 3: VS Code
# Right-click index.html -> "Open with Live Server"
```

Then open `http://localhost:8080` (or the port printed by your server).

## Deploy to GitHub Pages

1. Push the project root (`index.html`, `styles/`, `scripts/`, `.gitignore`, `README.md`) to a GitHub repository.
2. In the repository, go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Select your branch (e.g. `main`) and folder **`/ (root)`**, then click **Save**.
5. Wait ~1 minute for GitHub Pages to publish. Because all CSS and JS imports use relative paths (`styles/...` and `scripts/...`), the app works cleanly on both user sites (`username.github.io`) and project subpaths (`username.github.io/repo-name/`).

> **Note:** External services remain configured exactly as in the original file:
> - Tailwind CSS CDN (`cdn.tailwindcss.com`)
> - `@supabase/supabase-js@2` & `canvas-confetti@1.9.3` (jsDelivr CDN)
> - Google Fonts (`Inter`)
> - Supabase (`https://fwzffqwjprjuwidkrckb.supabase.co`), ImageKit (`https://ik.imagekit.io`), and Cloudflare R2 Worker/Public URLs.
>
> Make sure your GitHub Pages origin is allowed in your Supabase Auth/CORS and R2 Worker CORS settings if you restrict origins.

## Original Source Notes (Preserved Verbatim)

No app logic or markup was altered during refactoring. The following pre-existing quirks from the original `hub.html` were intentionally kept intact and noted here for reference:

1. **Unclosed `<style>` tag**: In the original `<head>`, the `.feed-insights` `<style>` block lacked a closing `</style>` tag immediately before `<style id="feed-unified-page-scroll">`. It has been cleanly extracted into `styles/08-nav-feed.css` as valid CSS.
2. **Escaped template literal in `dfRenderSequenceDots`** (`scripts/views/dreamflow.js`): Contains `\`-escaped `\${cls}` and `\${n.title || ''}` inside a template literal, so those render literally until intentionally fixed.
3. **Invalid CSS property typo** (`styles/01-base-models.css` / `.tag-suggestion-item`): Contains `gap-8px;` instead of `gap: 8px;`.
4. **Duplicate HTML ID**: `id="poseSafetyToggleWrap"` appears twice in `index.html`.
5. **Void tag closing markup**: 20 `</input>` closing tags exist in the original HTML markup (harmless in browsers, kept verbatim).
6. **Large embedded hero image**: `#feedView .feed-hero-photo` includes a base64-encoded JPEG data URI inside `styles/08-nav-feed.css` (~70 KB), preserved intact.
7. **Original reference backup**: The untouched original file remains at `public/assets/aistudio/hub_5797bfec.html`.
