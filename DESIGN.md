# DESIGN.md — Study Buddy (`SmartEdu 3D`)

## 1. Visual Direction: Warm Tactile Editorial Studio
The design system of Study Buddy replaces AI slop (neon gradients, glowing borders, dark cyber glass, unaligned cards) with a warm, child-accessible, tactile editorial aesthetic inspired by physical storybooks, matte clay toys, and archival paper.

### 1.1 Strict Anti-Slop Rules
1. **Zero Neon or Sci-Fi Gradients:** Strictly no purple/cyan linear gradients, glowing outer halos, or ungrounded drop shadows.
2. **Zero Off-Center or Floating Orphans:** Every overlay bar, navigation dock, drawer, and modal aligns to a mathematically centered container (`max-w-7xl mx-auto`).
3. **Zero Unstyled Raw Inputs or Clipped Dropdowns:** All select dropdowns render in high-level portals with clean borders, keyboard support, and clear contrast.
4. **No Border-Accent on Rounded Elements:** Tactile physical buttons use subtle 1.5px solid borders with crisp non-clashing tactile offsets.

---

## 2. Color Palette & Semantic Tokens

### 2.1 2D UI & 3D Materials Tokens
| Token Role | CSS Custom Property | Hex Value | WCAG 2.2 AA Contrast Compliance | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Primary Canvas Surface** | `--bg-canvas` | `#F7F4EB` | Base Anchor | Main app shell & 3D canvas backdrop |
| **Elevated Card Surface** | `--bg-card` | `#EFECE2` | `> 11:1` against `--text-primary` | Study drawers, cards, schedule panels |
| **Interactive Pill / Input** | `--bg-elevated` | `#FFFFFF` | `> 14:1` against `--text-primary` | Inputs, form fields, book pages, speech bubble |
| **Primary Ink** | `--text-primary` | `#1E242B` | `> 12.5:1` against `--bg-canvas` | Headings, lesson notes, labels |
| **Secondary Ink** | `--text-secondary` | `#4A5562` | `> 6.2:1` against `--bg-canvas` | Captions, subtitles, metadata |
| **Primary Brand Accent** | `--accent-terracotta` | `#C85A32` | `> 4.6:1` against white text | Primary CTAs, active nodes, book spines |
| **Mastery & Progress Accent**| `--accent-sage` | `#2E6F5E` | `> 5.8:1` against white text | Completed lessons, mastered level nodes |
| **Highlight & Streak Accent**| `--accent-ochre` | `#D99B26` | `> 4.5:1` against dark ink | Streak badges, antenna tips, ribbons |
| **Structural Hairline Border**| `--border-subtle` | `#D8D2C5` | `> 3:1` Non-text UI contrast | Card borders, dividers, shelf lines |

### 2.2 3D Robot Kid & Open Book Palette
- **Robot Body Shell:** `#F9F8F6` (Matte ceramic milk)
- **Robot Visor Screen:** `#1B2028` (Deep midnight slate)
- **Robot LED Eyes & Smile:** `#64C5B1` (Soft mint cyan)
- **Twin Antenna Tips (Glow):** `#D99B26` (Warm marigold ochre)
- **Ear-Pods & Stems:** `#4A7C9B` (Sky cobalt)
- **Open Book Page Spread:** `#FAF6EE` (Warm archival paper) with `#D8D2C5` page edges
- **Open Book Cloth Covers:**
  - Terracotta Clay: `#C85A32`
  - Forest Sage: `#2E6F5E`
  - Marigold Ochre: `#D99B26`
  - Slate Blue: `#3B5B76`
  - Plum Clay: `#7A495A`

---

## 3. Typographic Hierarchy
- **Display & Headings (`--font-display`):** `Plus Jakarta Sans`, font-weight `700`, tight letter-spacing (`-0.02em`), fluid clamp scaling (`clamp(1.5rem, 3vw, 2.25rem)`).
- **Body & Lesson Notes (`--font-sans`):** `Plus Jakarta Sans` / `DM Sans`, minimum `16px` (`1rem`), line-height `1.65`, maximum measure `65ch`.
- **Monospace, Badges & KaTeX (`--font-mono`):** `JetBrains Mono` for marks (`1M`, `2M`, `4M`, `8M`), timers, and formula subscripts.

---

## 4. Spatial Geometry & Viewport Architecture
- Locked app shell (`100vw x 100dvh`), eliminating double-scrollbars while retaining interior scrollable drawers.
- Layer 0: Fullscreen 3D WebGL Canvas (`inset-0`, `z-0`).
- Layer 10: Top Navigation HUD (`max-w-6xl mx-auto mt-4 px-6`, `z-10`) & Quick Dock.
- Layer 30: Slide-over content workspaces & centered modal sheets (`z-30`).
