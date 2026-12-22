---
trigger: always_on
---

# Portfolio Preferences & Deployment Workflow

- **Desktop Preservation & Cross-Device Parity**: Never alter desktop (`> 960px`) layout or animations when tuning mobile/tablet breakpoints. Keep the same visual structure and scroll-driven effects (frost-fade skills reveal, 3-column bento photos / 2-column reels, curved `CONTACT ME` SVG + orbiting badges + flickering `THANK YOU`) active and readable on phones (`<= 680px`) and tablets (`<= 960px`) with zero horizontal overflow or overlap with `@itzfarhanq` / `.side-rail`.
- **Sticky Runway Navigation**: Clicking `#profile` or `#contact` in `.pill-nav` must scroll to the settled end of that section's sticky runway so all skill/social logos are visible immediately.
- **Orbit Ordering**: Stagger counter-clockwise orbiting badges from farthest-to-nearest (`Gmail -> YouTube -> Instagram`) so badges never cross or overlap mid-scroll.
- **Image & Logo Assets**: Export uploaded logos/images cleanly into `assets/images/` as WebP + PNG/JPG fallbacks (trimming whitespace accurately for `48x48` skill tiles) and disable unwanted click lightboxes/downloads on non-gallery portraits.
- **GitHub & Vercel on Windows**:
  - Use the GitHub plugin's `gh.cmd` (`C:\Users\Pika\.gemini\config\plugins\github\skills\github\scripts\gh.cmd auth git-credential`) when pushing `main` to `AnkushKashyap/itzfarhanq`.
  - Deploy to Vercel (`itzfarhanq`, `framework: null`) via `vercel-plugin_vercel` MCP `create_deployment` (`gitSource`) and verify `get_deployment` reports `READY`.
- **Visual Verification**: Always inspect desktop (`1440x900`), tablet (`768x1024`), and phone (`375x812`) screenshots in Chromium after layout or animation changes.
