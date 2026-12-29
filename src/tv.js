// What Esc does, kept away from Electron so it can be tested.
export function escapeAction({ fullscreen, tv }) {
  if (fullscreen) return 'leave';
  return tv ? 'quit' : null;
}
