// The order presets play in: shuffled once per launch, so "previous" always goes back,
// and leaving out any that have failed.
function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function createPlaylist(names, random = Math.random) {
  const order = shuffle([...names], random);
  let at = 0;
  return {
    current: () => order[at],
    // 1 is the next preset, -1 the one before.
    step(direction) {
      at = (at + direction + order.length) % order.length;
    },
    // Drops the current preset and moves to the one in that direction.
    remove(direction = 1) {
      order.splice(at, 1);
      if (direction < 0) at -= 1;
      if (at < 0) at = order.length - 1;
      if (at >= order.length) at = 0;
    },
  };
}
