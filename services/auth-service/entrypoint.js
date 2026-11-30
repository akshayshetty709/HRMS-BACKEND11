const fs = require('fs');
const path = require('path');

const paths = [
  path.join(__dirname, 'dist/main.js'),
  path.join(__dirname, 'dist/src/main.js')
];

let found = false;
for (const p of paths) {
  if (fs.existsSync(p)) {
    console.log(`Starting application from: ${p}`);
    require(p);
    found = true;
    break;
  }
}

if (!found) {
  console.error('Could not find main.js in dist/ or dist/src/');
  console.error('Current directory contents:', fs.readdirSync('.'));
  if (fs.existsSync('dist')) {
    console.error('dist directory contents:', fs.readdirSync('dist'));
    if (fs.existsSync('dist/src')) {
      console.error('dist/src directory contents:', fs.readdirSync('dist/src'));
    }
  }
  process.exit(1);
}
