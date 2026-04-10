# 🎨 Zappy Showcase - Assets Documentation

## 📦 Generated Assets

All assets have been generated and are ready for use in the showcase website.

### 🎯 Logo Assets

**Location:** `showcase/public/`

| File | Size | Usage |
|------|------|-------|
| `logo.svg` | Scalable | Primary logo (vector) |
| `logo-512.png` | 512×512 | PWA, high-res displays |
| `logo-256.png` | 256×256 | General use |
| `logo-192.png` | 192×192 | Android Chrome icon |
| `logo-128.png` | 128×128 | General use |
| `logo-64.png` | 64×64 | General use |
| `logo-32.png` | 32×32 | General use |
| `logo-16.png` | 16×16 | Browser tab icon |

### 🖼️ Favicon Assets

**Location:** `showcase/public/`

| File | Size | Usage |
|------|------|-------|
| `favicon.svg` | Scalable | Modern browsers (vector) |
| `favicon-32.png` | 32×32 | Standard favicon |
| `favicon-16.png` | 16×16 | Small favicon |
| `apple-touch-icon.png` | 180×180 | iOS home screen |

### 🎨 Illustrations

**Location:** `showcase/src/assets/`

| File | Size | Usage |
|------|------|-------|
| `hero-illustration.svg` | 800×600 | Hero section background (vector) |
| `hero-illustration.png` | 800×600 | Fallback for older browsers |

### 📱 Social Media Assets

| File | Size | Usage |
|------|------|-------|
| `og-image.png` | 1200×1200 | Open Graph (Facebook, LinkedIn) |

### 🔧 Feature Icons

**Location:** `showcase/public/icons/`

| File | Size | Usage |
|------|------|-------|
| `workflow-icon.svg` | 100×100 | Workflow feature representation |
| `ai-icon.svg` | 100×100 | AI feature representation |
| `integration-icon.svg` | 100×100 | Integrations representation |

---

## 🎨 Design System

### Color Palette

**Primary Gradient:**
- Start: `#667eea` (Soft Blue)
- End: `#764ba2` (Deep Purple)

**AI Gradient:**
- Start: `#9333ea` (Purple)
- End: `#ec4899` (Pink)

**Integration Gradient:**
- Start: `#3b82f6` (Blue)
- End: `#06b6d4` (Cyan)

### Logo Design

The Zappy logo features:
- **Circular badge** with gradient background
- **Lightning bolt** in white (representing speed & automation)
- **Decorative circles** around the edges (representing connections/integrations)
- **Glow effect** for modern, tech-forward appearance

### Usage Guidelines

**Logo:**
- Minimum size: 32×32px
- Preferred: SVG for scalability
- Clear space: 20% of logo width on all sides
- Don't stretch or distort
- Don't change colors

**Favicon:**
- Use SVG for modern browsers
- Provide PNG fallbacks for compatibility
- Apple touch icon: 180×180px minimum

**Social Media:**
- Open Graph image: 1200×630px minimum
- Twitter card: Same as Open Graph
- Use high-quality, branded imagery

---

## 📋 HTML Meta Tags

All meta tags are properly configured in `index.html`:

```html
<!-- Basic -->
<title>Zappy - AI-Powered Workflow Automation</title>
<meta name="description" content="..." />

<!-- Favicon -->
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/manifest.json" />

<!-- Open Graph -->
<meta property="og:image" content="/og-image.png" />

<!-- Twitter -->
<meta property="twitter:image" content="/og-image.png" />
```

---

## 🔄 Regenerating Assets

If you need to regenerate assets, run:

```bash
# From project root
node generate-pngs.js
```

This will generate all PNG files from the SVG source files.

### Adding New Icons

1. Create SVG in `showcase/public/icons/`
2. Use consistent size (100×100 viewBox)
3. Use gradient fills for consistency
4. Run `generate-pngs.js` if PNG needed

---

## 📱 PWA Manifest

The `manifest.json` file is configured for Progressive Web App support:

```json
{
  "name": "Zappy - AI-Powered Workflow Automation",
  "short_name": "Zappy",
  "theme_color": "#667eea",
  "background_color": "#0f172a",
  "display": "standalone"
}
```

This allows users to:
- Add to home screen on mobile
- Install as desktop app
- Get app-like experience

---

## ✨ Best Practices

1. **Always use SVG** for logos and icons (scalable, crisp at any size)
2. **Provide PNG fallbacks** for older browsers
3. **Use appropriate sizes** for different contexts
4. **Maintain aspect ratios** when resizing
5. **Optimize file sizes** for web performance
6. **Test on multiple devices** (iOS, Android, desktop)

---

## 🎯 Asset Checklist

- [x] Logo (SVG + multiple PNG sizes)
- [x] Favicon (SVG + PNG)
- [x] Apple Touch Icon
- [x] Open Graph Image
- [x] Hero Illustration
- [x] Feature Icons
- [x] PWA Manifest
- [x] Meta Tags in HTML

---

<div align="center">

**All assets are ready! 🎨✨**

</div>
