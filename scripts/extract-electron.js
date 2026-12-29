console.log("start");
const extract = require("extract-zip");
const path = require("path");
const fs = require("fs");

const zip = path.join(
  process.env.LOCALAPPDATA,
  "electron",
  "Cache",
  "41a5d68646d956d50e13830e121ea0b3d6ab378b6a0ce422aefc1ff214707879",
  "electron-v39.8.10-win32-x64.zip"
);
const dir = path.join(__dirname, "..", "node_modules", "electron", "dist");

extract(zip, { dir })
  .then(() => {
    const exe = path.join(dir, "electron.exe");
    console.log("exe", fs.existsSync(exe), exe);
    fs.writeFileSync(path.join(__dirname, "..", "node_modules", "electron", "path.txt"), "electron.exe");
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
