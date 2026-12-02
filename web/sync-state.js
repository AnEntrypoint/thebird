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
