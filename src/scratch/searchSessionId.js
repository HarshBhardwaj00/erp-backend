import fs from 'fs';
import path from 'path';

const searchDirectories = [
  'c:/Users/shour/OneDrive/Desktop/ERP-main (1)/ERP-main/backend/src',
  'c:/Users/shour/OneDrive/Desktop/ERP-main (1)/ERP-main/frontend/src'
];

const ignoreExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.ico', '.pdf', '.zip'];

const searchFiles = (dir, query) => {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      searchFiles(fullPath, query);
    } else {
      if (ignoreExtensions.some(ext => file.endsWith(ext))) continue;
      try {
        const content = fs.readFileSync(fullPath, 'utf8');
        if (content.includes(query)) {
          const lines = content.split('\n');
          lines.forEach((line, index) => {
            if (line.includes(query)) {
              console.log(`${fullPath}:${index + 1}: ${line.trim()}`);
            }
          });
        }
      } catch (err) {
        // ignore read errors
      }
    }
  }
};

console.log('🔍 Searching for "academicSessionId" in codebase...');
searchDirectories.forEach(dir => {
  if (fs.existsSync(dir)) {
    searchFiles(dir, 'academicSessionId');
  } else {
    console.log(`Directory does not exist: ${dir}`);
  }
});
console.log('Search complete.');
