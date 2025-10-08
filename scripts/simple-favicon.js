const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Create public directory if it doesn't exist
const publicDir = path.join(__dirname, '..', 'public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

// SVG content for the favicon
const svgContent = `<svg width="512" height="512" viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="512" height="512" rx="128" fill="#4F46E5"/>
  <path d="M256 384C326.692 384 384 326.692 384 256C384 185.308 326.692 128 256 128C185.308 128 128 185.308 128 256C128 326.692 185.308 384 256 384Z" fill="white"/>
  <path d="M256 192C218.3 192 188 222.3 188 260C188 269.9 189.7 279.4 193.8 288H318.2C322.3 279.4 324 269.9 324 260C324 222.3 293.7 192 256 192ZM256 312C243.8 312 233.8 301.1 233.8 288H278.2C278.2 301.1 268.2 312 256 312Z" fill="#4F46E5"/>
</svg>`;

// Save SVG file
const svgPath = path.join(publicDir, 'icon.svg');
fs.writeFileSync(svgPath, svgContent);

console.log('Generated icon.svg');

// Function to generate PNG favicon using sharp
function generatePng(inputPath, outputPath, size) {
  try {
    const sharp = require('sharp');
    sharp(inputPath)
      .resize(size, size)
      .toFile(outputPath, (err) => {
        if (err) throw err;
        console.log(`Generated ${path.basename(outputPath)}`);
      });
  } catch (error) {
    console.error('Error generating favicon. Please install sharp: npm install --save-dev sharp');
    process.exit(1);
  }
}

// Generate favicon.ico (Windows)
generatePng(svgPath, path.join(publicDir, 'favicon.ico'), 32);

// Generate other favicon sizes
const sizes = [16, 32, 48, 64, 96, 128, 180, 192, 256, 384, 512];
sizes.forEach(size => {
  const filename = `favicon-${size}x${size}.png`;
  generatePng(svgPath, path.join(publicDir, filename), size);
  
  // Generate Apple Touch Icon
  if (size === 180) {
    generatePng(svgPath, path.join(publicDir, 'apple-touch-icon.png'), size);
  }
  
  // Generate Android Chrome Icons
  if (size === 192 || size === 512) {
    generatePng(svgPath, path.join(publicDir, `android-chrome-${size}x${size}.png`), size);
  }
});

console.log('\n✅ Favicon generation complete!');
