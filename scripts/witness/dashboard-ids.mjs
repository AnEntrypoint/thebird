export function dashboardIds(indexHtml, appJs) {
  const lookedUp = [...appJs.matchAll(/getElementById\('([^']+)'\)/g)].map((match) => match[1]);
  const missing = lookedUp.filter((id) => !indexHtml.includes(`id="${id}"`));
  return { lookedUp, missing, ok: lookedUp.length > 0 && missing.length === 0 };
}
