import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mkdir, existsSync } from 'fs/promises';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const sizes = [16, 32, 48, 64, 128, 180, 192, 256, 384, 512];
const publicDir = join(__dirname, '..', 'public');
const iconPath = join(publicDir, 'icon.svg');

async function ensureDirExists(dir) {
  try {
    await mkdir(dir, { recursive: true });
  } catch (error) {
    if (error.code !== 'EEXIST') {
      throw error;
    }
  }
}

async function generateFavicons() {
  try {
    // Ensure public directory exists
    await ensureDirExists(publicDir);

    // Generate ICO file (Windows)
    await sharp(iconPath)
      .resize(32, 32)
      .toFile(join(publicDir, 'favicon.ico'));

    console.log('Generated favicon.ico');

    // Generate PNG files in various sizes
    for (const size of sizes) {
      const filename = `favicon-${size}x${size}.png`;
      const outputPath = join(publicDir, filename);
      
      await sharp(iconPath)
        .resize(size, size)
        .toFile(outputPath);
      
      console.log(`Generated ${filename}`);

      // Generate Apple Touch Icon (180x180)
      if (size === 180) {
        await sharp(iconPath)
          .resize(180, 180)
          .toFile(join(publicDir, 'apple-touch-icon.png'));
        
        console.log('Generated apple-touch-icon.png');
      }

      // Generate Android Chrome Icons
      if (size === 192 || size === 512) {
        const androidFilename = `android-chrome-${size}x${size}.png`;
        await sharp(iconPath)
          .resize(size, size)
          .toFile(join(publicDir, androidFilename));
        
        console.log(`Generated ${androidFilename}`);
      }
    }

    console.log('\n✅ All favicon files generated successfully!');
  } catch (error) {
    console.error('Error generating favicons:', error);
    process.exit(1);
  }
}

// Run the generator
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  generateFavicons();
}

export default generateFavicons;
