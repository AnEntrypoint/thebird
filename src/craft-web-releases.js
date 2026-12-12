export const CRAFT_WEB_APPS = {
  cadcraft: { title: 'CADCraft', kind: 'cad', extensions: ['.dxf', '.dwg'] },
  deckcraft: { title: 'DeckCraft', kind: 'slides', extensions: ['.deckcraft', '.pptx', '.odp'] },
  designcraft: { title: 'DesignCraft', kind: 'layout', extensions: [] },
  effectcraft: { title: 'EffectCraft', kind: 'motion', extensions: [] },
  figcraft: { title: 'FigCraft', kind: 'interface', extensions: [] },
  filmcraft: { title: 'FilmCraft', kind: 'video', extensions: ['.mp4', '.mov', '.mkv'] },
  gridcraft: { title: 'GridCraft', kind: 'sheet', extensions: ['.xlsx', '.xlsm', '.xls', '.csv', '.tsv', '.ods'] },
  lightcraft: { title: 'LightCraft', kind: 'photo-raw', extensions: [] },
  pdfcraft: { title: 'PDFCraft', kind: 'pdf', extensions: ['.pdf'] },
  photocraft: { title: 'PhotoCraft', kind: 'image', extensions: ['.pcraft'] },
  soundcraft: { title: 'SoundCraft', kind: 'audio', extensions: ['.wav', '.mp3', '.flac'] },
  vectorcraft: { title: 'VectorCraft', kind: 'vector', extensions: ['.svg', '.ai', '.eps'] },
  wordcraft: { title: 'WordCraft', kind: 'doc', extensions: ['.docx', '.doc', '.odt', '.rtf', '.md', '.txt'] },
};

export const webAssetName = (id, version) => id + '-web-' + version + '.zip';

export const versionOf = (tag) => String(tag ?? '').replace(/^v/, '');

export const pickWebRelease = (id, releases) => {
  for (const release of releases) {
    if (release.draft || release.prerelease) continue;
    const version = versionOf(release.tag_name);
    const asset = (release.assets ?? []).find((item) => item.name === webAssetName(id, version));
    if (asset) return { app: id, tag: release.tag_name, version, asset: asset.name, url: asset.browser_download_url, size: asset.size, digest: asset.digest ?? null };
  }
  return null;
};

export const releaseReposFor = (id) => ({ repo: 'storytold/' + id, api: 'https://api.github.com/repos/storytold/' + id + '/releases?per_page=30' });
