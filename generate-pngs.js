const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

async function generatePNGs() {
  const conversions = [
    // Logo sizes
    { input: 'showcase/public/logo.svg', output: 'showcase/public/logo-512.png', size: 512 },
    { input: 'showcase/public/logo.svg', output: 'showcase/public/logo-256.png', size: 256 },
    { input: 'showcase/public/logo.svg', output: 'showcase/public/logo-192.png', size: 192 },
    { input: 'showcase/public/logo.svg', output: 'showcase/public/logo-128.png', size: 128 },
    { input: 'showcase/public/logo.svg', output: 'showcase/public/logo-64.png', size: 64 },
    { input: 'showcase/public/logo.svg', output: 'showcase/public/logo-32.png', size: 32 },
    { input: 'showcase/public/logo.svg', output: 'showcase/public/logo-16.png', size: 16 },
    
    // Favicons
    { input: 'showcase/public/favicon.svg', output: 'showcase/public/favicon-32.png', size: 32 },
    { input: 'showcase/public/favicon.svg', output: 'showcase/public/favicon-16.png', size: 16 },
    { input: 'showcase/public/favicon.svg', output: 'showcase/public/apple-touch-icon.png', size: 180 },
    
    // Hero illustration
    { input: 'showcase/src/assets/hero-illustration.svg', output: 'showcase/src/assets/hero-illustration.png', width: 800, height: 600 },
    
    // Open Graph image
    { input: 'showcase/public/logo.svg', output: 'showcase/public/og-image.png', size: 1200 },
  ];

  console.log('🎨 Generating PNG assets...\n');

  for (const conv of conversions) {
    try {
      let sharpInstance = sharp(conv.input);
      
      if (conv.size) {
        sharpInstance = sharpInstance.resize(conv.size, conv.size, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        });
      } else if (conv.width && conv.height) {
        sharpInstance = sharpInstance.resize(conv.width, conv.height, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        });
      }
      
      await sharpInstance.png().toFile(conv.output);
      console.log(`✓ ${conv.output}`);
    } catch (error) {
      console.error(`✗ Failed to generate ${conv.output}: ${error.message}`);
    }
  }

  console.log('\n✅ All PNG assets generated successfully!');
}

generatePNGs();
