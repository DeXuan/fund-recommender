'use strict';

/**
 * Python 解释器探测
 *
 * 生产服务器（Debian/Ubuntu）通常只有 python3，没有 python 别名。
 * 硬编码 spawn('python') 会 ENOENT 静默失败（招行理财数据曾因此停更多月）。
 * 按 PYTHON_BIN → 平台候选顺序探测。
 */
const fs = require('fs');
const path = require('path');

function resolvePythonBin() {
  if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN;
  const candidates = process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python'];
  for (const bin of candidates) {
    const dirs = (process.env.PATH || '').split(path.delimiter);
    const exts = process.platform === 'win32' ? ['.exe', '.cmd', ''] : [''];
    for (const dir of dirs) {
      if (!dir) continue;
      for (const ext of exts) {
        try {
          if (fs.existsSync(path.join(dir, bin + ext))) return bin;
        } catch {
          /* 忽略不可读目录 */
        }
      }
    }
  }
  return candidates[0];
}

module.exports = { resolvePythonBin, PYTHON_BIN: resolvePythonBin() };