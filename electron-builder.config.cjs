module.exports = {
  appId: "com.jacobodonnell.game-ideas",
  productName: "Game Ideas",
  directories: {
    output: "release",
    buildResources: "assets",
  },
  files: ["dist/**/*", "electron/**/*", "package.json"],
  extraMetadata: {
    main: "electron/main.cjs",
  },
  mac: {
    target: ["dmg", "zip"],
  },
  win: {
    target: "nsis",
  },
  linux: {
    target: "AppImage",
  },
}
