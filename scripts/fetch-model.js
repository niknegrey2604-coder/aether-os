// Скачивает модель распознавания речи GigaAM v4 (MIT) в формате sherpa-onnx
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const name = "sherpa-onnx-nemo-transducer-punct-giga-am-v4-ru-en-2026-11-28";
const dir = path.join(__dirname, "..", "models"), out = path.join(dir, "asr");
if (fs.existsSync(path.join(out, "encoder.int8.onnx"))) process.exit(0);
fs.mkdirSync(out, { recursive: true });
execSync(`curl -L -o m.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/${name}.tar.bz2 && tar -xf m.tar.bz2`, { cwd: dir, stdio: "inherit" });
for (const f of ["encoder.int8.onnx", "decoder.onnx", "joiner.onnx", "tokens.txt"]) fs.renameSync(path.join(dir, name, f), path.join(out, f));
fs.renameSync(path.join(dir, name, "LICENSE"), path.join(out, "LICENSE.txt"));
fs.rmSync(path.join(dir, name), { recursive: true }); fs.rmSync(path.join(dir, "m.tar.bz2"));
