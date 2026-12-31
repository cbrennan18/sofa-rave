// A shuffled loop: everyone comes out once before anyone comes out again. Whoever doesn't
// suit when their turn comes is held, and goes first once they do.
export function createLoop(names, random = Math.random) {
  let queue = []; // still to come in this loop
  const held = []; // passed over, longest waiting first
  let last = null;

  function reshuffle() {
    queue = names.filter((name) => !held.includes(name));
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    // whoever has just been goes to the back, so they are never twice in a row
    const at = queue.indexOf(last);
    if (at >= 0) queue.push(...queue.splice(at, 1));
  }

  function fromQueue(suits) {
    while (queue.length) {
      const name = queue.shift();
      if (suits(name)) return name;
      held.push(name);
    }
    return null;
  }

  // The next one who suits, or null if nobody does.
  return function next(suits = () => true) {
    const waiting = held.findIndex(suits);
    let name = waiting >= 0 ? held.splice(waiting, 1)[0] : fromQueue(suits);
    if (name === null) {
      reshuffle();
      name = fromQueue(suits);
    }
    if (name !== null) last = name;
    return name;
  };
}
