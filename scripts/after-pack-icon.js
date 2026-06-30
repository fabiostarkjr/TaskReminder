'use strict';

const path = require('path');

/**
 * Embute o ícone do calendário no .exe após o empacotamento.
 * Necessário porque signAndEditExecutable=false evita o winCodeSign (symlinks no Windows).
 */
exports.default = async function afterPack(context) {
  const { rcedit } = await import('rcedit');
  const exe = path.join(
    context.appOutDir,
    `${context.packager.appInfo.productFilename}.exe`
  );
  const icon = path.join(context.packager.projectDir, 'assets', 'icons', 'icon.ico');

  await rcedit(exe, {
    icon,
    'version-string': {
      FileDescription: context.packager.appInfo.productName,
      ProductName: context.packager.appInfo.productName,
      InternalName: context.packager.appInfo.productName
    }
  });

  console.log(`Ícone aplicado em: ${exe}`);
};
