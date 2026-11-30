const APP = 'fx';
const CARD_ID = 'fx-program';
const PROGRAM_STATUS_OSC = 7501;

const decodeMessage = (encoded) => {
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)));
  } catch {
    return '';
  }
};

export const parseProgramStatus = (data) => {
  const fields = Object.fromEntries(data.split(':').map((part) => {
    const at = part.indexOf('=');
    return at < 0 ? [part, ''] : [part.slice(0, at), part.slice(at + 1)];
  }));
  if (fields.app !== APP || typeof fields.state !== 'string') return null;
  return { state: fields.state, kind: fields.kind ?? null, message: fields.msg ? decodeMessage(fields.msg) : '' };
};

export const statusText = ({ state, kind, message }) => {
  if (state === 'blocked') return `fx: waiting for ${kind ?? 'input'}${message ? `: ${message}` : ''}`;
  return `fx: ${state}`;
};

const showStatus = (text) => {
  const features = globalThis.THEBIRD_FEATURES;
  const spec = { title: 'fx', status: text };
  if (features.list().some((feature) => feature.id === CARD_ID)) features.update(CARD_ID, spec);
  else features.register(CARD_ID, spec, { source: 'thebird' });
};

export const applyProgramStatus = (payload) => {
  const status = parseProgramStatus(payload);
  if (status) showStatus(statusText(status));
};

export function registerFxProgressStatus(term) {
  term.parser.registerOscHandler(PROGRAM_STATUS_OSC, (data) => {
    applyProgramStatus(data);
    return true;
  });
}
