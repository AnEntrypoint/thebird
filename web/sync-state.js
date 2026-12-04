const parentOf = (path) => path.slice(0, path.lastIndexOf('/'));
const onDisk = (root, rel) => `${root}/${rel.replace(/\/$/, '')}`;

export const walkTree = (fs, dir, root = dir, out = {}) => {
  for (const entry of fs.readdir(dir)) {
    const full = `${dir}/${entry.name}`;
    const rel = full.slice(root.length + 1);
    if (entry.isDirectory) {
      out[`${rel}/`] = '';
      walkTree(fs, full, root, out);
    } else out[rel] = fs.readBase64(full);
  }
  return out;
};

export const reconcile = (fs, root, known, reply) => {
  const sent = reply.files ?? {};
  if (reply.all !== undefined) {
    const alive = new Set(reply.all);
    for (const rel of Object.keys(known ?? {}).sort((a, b) => b.length - a.length)) {
      if (alive.has(rel) || rel in sent) continue;
      const full = onDisk(root, rel);
      if (!fs.exists(full)) continue;
      if (rel.endsWith('/')) fs.removeDirIfEmpty(full);
      else fs.unlink(full);
    }
  }
  for (const [rel, data] of Object.entries(sent)) {
    const full = onDisk(root, rel);
    if (rel.endsWith('/')) fs.mkdir(full);
    else {
      fs.mkdir(parentOf(full));
      fs.write(full, data);
    }
  }
  return walkTree(fs, root);
};

export const scopedTree = (fs, dir, options = {}, root = dir, out = {}, budget = { files: 0, bytes: 0 }) => {
  if (root !== '/workspace' && !root.startsWith('/workspace/')) throw new Error(`workspace sync refuses ${root}: only /workspace is synced`);
  const { skip = [], maxFiles = 2000, maxBytes = 16 * 1024 * 1024 } = options;
  const skipped = new Set(skip);
  for (const entry of fs.readdir(dir)) {
    if (skipped.has(entry.name)) continue;
    const full = `${dir}/${entry.name}`;
    const rel = full.slice(root.length + 1);
    if (entry.isDirectory) {
      out[`${rel}/`] = '';
      scopedTree(fs, full, { skip, maxFiles, maxBytes }, root, out, budget);
    } else {
      const data = fs.readBase64(full);
      budget.files += 1;
      budget.bytes += (data.length * 3) / 4;
      if (budget.files > maxFiles) throw new Error(`workspace sync limit: more than ${maxFiles} files under ${root} (${skip.join(', ')} are not synced)`);
      if (budget.bytes > maxBytes) throw new Error(`workspace sync limit: more than ${maxBytes} bytes under ${root} (${skip.join(', ')} are not synced)`);
      out[rel] = data;
    }
  }
  return out;
};
