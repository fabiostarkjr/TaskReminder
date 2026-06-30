'use strict';

const path = require('path');
const { nativeImage } = require('electron');

const APP_ICON = path.join(__dirname, '..', '..', 'assets', 'icons', 'twenty.png');

function getAppIconPath() {
  return APP_ICON;
}

function getTrayIcon() {
  let img = nativeImage.createFromPath(APP_ICON);
  if (img.isEmpty()) return nativeImage.createEmpty();
  return img.resize({ width: 16, height: 16 });
}

module.exports = { getAppIconPath, getTrayIcon };
