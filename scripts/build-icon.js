'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const png = path.join(__dirname, '..', 'assets', 'icons', 'twenty.png');
const ico = path.join(__dirname, '..', 'assets', 'icons', 'icon.ico');

const buf = execSync(`npx --yes png-to-ico "${png}"`, { encoding: 'buffer', maxBuffer: 10 * 1024 * 1024 });
fs.writeFileSync(ico, buf);
console.log(`Ícone gerado: ${ico} (${buf.length} bytes)`);
