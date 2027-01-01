import { hub } from '../hub';
import { enemyInfo } from '../content/enemies';
import { levels, type Fixture, type PersonId, type PuzzleId } from '../content/levels';
import { people } from '../content/people';
import { ammoKinds, weaponInfo, weaponOrder } from '../content/weapons';
import {
  act, ahead, anchorsLeft, bearing, begin, buy, canFire, describeTile, destinations, enemyAt, fixtureAt, fixtureName, gridOf, hubService, isAlive, liftStops, objective, perks,
  rememberCreatures, rideLift, sceneryCue, shopOffers, solve, sting, surroundings, takePerk, targets, threatReport, tileAt, upgradeCost, visibleThreats, whereAmI,
  type Command, type Outcome,
} from '../core/rules';
import {
  database, describeRow, gaugeAnswer, gaugeChoices, gaugePairs, gaugeReadings, gaugeSeries, lockerNumbers, metals, pourFault, puzzleHints,
  runQuery, sql, startBreakers, throwBreaker, valveTargets, vaultLocker, type Query,
} from '../core/puzzles';
import { createGame, difficulties, hasFlag, thingAt, worldOf, type Difficulty, type Game, type PerkId } from '../core/state';
import { gap, isWalkable, relativeFacing } from '../core/grid';
import { creatureGuide, notebook, notebookPages, type NotebookSection } from '../core/notebook';
import { inventory } from '../render/hud';
import type { Item, mountMenu } from './menu';
import type { Saves } from './saves';
import { credits, ending, howToPlay } from './story';

type Menu = ReturnType<typeof mountMenu>;
export interface Stage {
  /** Draws a state. The outcome says what just happened, for sound and movement. */
  present(game: Game, outcome?: Outcome): void;
  music(name: string): void;
  title(on: boolean): void;
}

export function startGame(menu: Menu, stage: Stage, saves: Saves, seedOf: () => number) {
  let game = createGame(0);
  /** Lines waiting to be shown over the scene until the next action. */
  let news = '';

  // ---- Title ----
  function title(at?: number) {
    const saved = saves.load();
    if (saved) game = saved;
    stage.title(true);
    stage.music('d_dm2int');
    stage.present(game);
    const items: Item[] = [
      ...(saved ? [{ label: 'Continue', spoken: `Continue. ${levels[saved.level].name}, level ${saved.player.level}`, run: () => resume(saved) }] : []),
      { label: 'New game', run: () => chooseDifficulty() },
      { label: 'How to play', run: () => read(howToPlay, 'title', () => title(items.findIndex(i => i.label === 'How to play'))) },
      { label: 'Settings', run: () => menu.openSettings(() => title(items.findIndex(i => i.label === 'Settings'))) },
      { label: 'Credits', run: () => read(credits, 'title', () => title(items.findIndex(i => i.label === 'Credits'))) },
      ...(hub ? [{ label: 'Exit to hub', run: hub.exit }] : []),
    ];
    menu.show({ id: 'title', title: 'Hell Descent', lettered: true, items, at });
  }
  function chooseDifficulty() {
    const saved = saves.load();
    menu.show({ id: 'difficulty', title: 'Choose a difficulty', lettered: true, text: saved ? 'Starting again replaces your saved game.' : undefined, items: [
      ...(Object.keys(difficulties) as Difficulty[]).map(id => ({ label: difficulties[id].name, spoken: `${difficulties[id].name}. ${difficulties[id].note}`, run: () => newGame(id) })),
      { label: 'Back', run: () => title() },
    ] });
  }
  function newGame(difficulty: Difficulty) {
    const outcome = begin(createGame(seedOf(), difficulty));
    game = outcome.game;
    enter(outcome);
  }
  function resume(saved: Game) {
    // Older saves have no bestiary. Start with real sightings on resume.
    game = rememberCreatures(saved);
    if (game !== saved) saves.save(game);
    stage.title(false);
    stage.music(levels[game.level].music);
    stage.present(game);
    if (game.player.health <= 0) return died();
    if (game.finished) return finished();
    play(-1, `${levels[game.level].name}. ${objective(game)} `);
  }
  function enter(outcome: Outcome) {
    game = outcome.game;
    stage.title(false);
    stage.music(levels[game.level].music);
    stage.present(game, outcome);
    saves.save(game);
    hub?.achieve(game);
    saves.checkpoint(game);
    read(outcome.messages.join('\n\n') + '\n\nObjective: ' + objective(game), 'detail', () => play(-1), 'Continue');
  }
  function read(text: string, id: string, back: () => void, label = 'Back') {
    menu.show({ id: id === 'title' ? 'reading-title' : id, title: '', lettered: id === 'title', text, items: [{ label, run: back }] });
  }

  // ---- Exploring ----
  /** Applies an outcome and returns to the actions, unless something needs reading first. */
  function apply(outcome: Outcome, at: number, then?: () => void): void {
    game = outcome.game;
    stage.present(game, outcome);
    saves.save(game);
    hub?.achieve(game);
    news = outcome.messages.join(' ');
    if (game.player.health <= 0) return died();
    if (game.finished) return finished();
    if (outcome.open) return use(outcome.open);
    if (then) return then();
    play(at, news);
  }
  const go = (command: Command, at: number) => () => apply(act(game, command), at);

  function mainAction(): Item {
    const inRange = targets(game), threats = inRange.filter(e => !enemyInfo(e.kind).inert), front = ahead(game);
    if (threats.length && !canFire(game)) return { label: 'No ammo: change weapon', run: () => weapons() };
    if (inRange.length > 1 && threats.length) return { label: 'Attack…', spoken: `Attack. ${inRange.length} targets`, run: chooseTarget };
    const only = threats[0];
    if (only) return { label: 'Attack ' + enemyInfo(only.kind).name.replace(/^The /, 'the ') + (only.kind === 'undertow' && anchorsLeft(game) ? ' (shielded)' : ''), run: go({ type: 'attack', target: only.id }, 0) };
    if (!enemyAt(game, front.x, front.y)) {
      const thing = thingAt(game.level, front.x, front.y), closed = tileAt(game, front.x, front.y) === 'wall';
      const hinted = thing?.type === 'secret' && describeTile(game, front) === 'loose panel';
      if (closed && (thing?.type === 'door' || hinted)) return { label: hinted ? 'Push panel' : 'Open door',
        blocked: thing?.type === 'door' && ((!!thing.pass && !game.player.passes.includes(thing.pass)) || (!!thing.flag && !hasFlag(game, thing.flag))),
        run: go({ type: 'use' }, 0) };
      const fixture = fixtureAt(game, front.x, front.y);
      if (fixture) {
        const verb = fixture.what === 'person' ? (fixture.captive ? 'Rescue ' : 'Talk to ') : fixture.what === 'note' ? 'Read ' : fixture.what === 'anchor' ? 'Shut down ' : fixture.what === 'seal' || fixture.what === 'bore' ? 'Close ' : 'Use ';
        const name = fixtureName(fixture).split(',')[0];
        return { label: verb + (fixture.what === 'person' ? name : name.charAt(0).toLowerCase() + name.slice(1)), run: go({ type: 'use' }, 0) };
      }
    }
    if (inRange.length && canFire(game)) {
      if (game.level === 'intake' && inRange.length > 1) return { label: 'Shoot…', run: chooseTarget };
      const cue = sceneryCue(game, inRange[0]);
      return { label: 'Shoot ' + enemyInfo(inRange[0].kind).name.toLowerCase() + (cue ? ', ' + cue : ''), run: go({ type: 'attack', target: inRange[0].id }, 0) };
    }
    return { label: 'Wait', run: go({ type: 'wait' }, 0) };
  }
  function play(at: number, say?: string) {
    if (game.perksDue) return choosePerk(at, say);
    const threatened = visibleThreats(game).length > 0, { player } = game;
    const stepBlocked = (back: boolean) => { const p = ahead(game, back ? relativeFacing(player.facing, 2) : player.facing);
      return !isWalkable(gridOf(game), p.x, p.y) || !!enemyAt(game, p.x, p.y); };
    const report = threatReport(game);
    const front = 'Ahead, ' + describeTile(game, ahead(game)) + '.';
    menu.show({ id: 'actions', title: 'Explore', at, important: !!say, text: say || undefined,
      say: undefined, items: [
        mainAction(),
        { label: 'Forward', blocked: stepBlocked(false), run: go({ type: 'walk' }, 1) },
        { label: 'Turn left', run: go({ type: 'rotate', direction: 'left' }, 2) },
        { label: 'Turn right', run: go({ type: 'rotate', direction: 'right' }, 3) },
        threatened ? { label: 'Step back', blocked: stepBlocked(true), run: go({ type: 'step', direction: 'back' }, 4) } : { label: 'Go to…', spoken: 'Go to', run: () => travel(0) },
        { label: 'Weapon: ' + weaponInfo(player.weapon).name, run: weapons },
        { label: 'Kit', run: () => kit() },
        { label: 'Menu', run: () => pause() },
      ].map((item, i) => i === at ? { ...item, spoken: `${report || front} ${item.spoken ?? item.label}` } : item) });
  }
  function chooseTarget() {
    const list = targets(game).slice(0, 7);
    menu.show({ id: 'targets', title: 'Choose a target', items: [...list.map(e => {
      const cue = sceneryCue(game, e);
      const detail = cue || e.health + ' health' + (e.aiming ? ', aiming' : '');
      return {
        label: `${enemyInfo(e.kind).name}, ${gap(e, game.player)} ${bearing(game, e)}, ${detail}`,
        run: go({ type: 'attack', target: e.id }, 0),
      };
    }), { label: 'Back', run: () => play(0) }] });
  }
  function travel(page: number) {
    const all = destinations(game), list = all.slice(page * 6, page * 6 + 6), more = all.length > 6;
    if (!all.length) return play(4, 'Nowhere new in reach.');
    menu.show({ id: 'travel', title: 'Go to', items: [
      ...list.map(d => ({ label: `${d.label}, ${d.steps ? d.steps + (d.steps === 1 ? ' step' : ' steps') : 'here'}`, run: () => apply(act(game, { type: 'travel', to: d.to }), 0) })),
      ...(more ? [{ label: 'More', run: () => travel((page + 1) * 6 >= all.length ? 0 : page + 1) }] : []),
      { label: 'Back', run: () => play(4) },
    ] });
  }
  function weapons() {
    menu.show({ id: 'weapons', title: 'Weapons', items: [...weaponOrder.filter(id => game.player.weapons.includes(id)).map(id => {
      const w = weaponInfo(id), bonus = game.player.power, ready = canFire(game, id);
      return { label: `${w.name} ${w.min + bonus}–${w.max + bonus}${w.ammo ? `, ${game.player.ammo[w.ammo]} ${ammoKinds[w.ammo].name}` : ''}${ready ? '' : ' (not enough)'}`,
        spoken: `${w.name}. Damage ${w.min + bonus} to ${w.max + bonus}. ${w.ammo ? game.player.ammo[w.ammo] + ' ' + ammoKinds[w.ammo].name + '. ' : ''}${w.note}`,
        blocked: !ready, run: go({ type: 'equip', weapon: id }, 0) };
    }), { label: 'Back', run: () => play(5) }] });
  }
  function kit(at?: number) {
    const { player } = game;
    menu.show({ id: 'kit', title: 'Kit', at, items: [
      { label: `Use medkit (${player.medkits})`, spoken: `Use medkit. You have ${player.medkits}. Health ${player.health} of ${player.maxHealth}`,
        blocked: !player.medkits || player.health >= player.maxHealth, run: go({ type: 'medkit' }, 0) },
      { label: 'Wait a turn', run: go({ type: 'wait' }, 0) },
      { label: 'Map', spoken: 'Map and surroundings', run: () => read([whereAmI(game), threatReport(game), surroundings(game)].filter(Boolean).join(' '), 'map', () => kit(2)) },
      { label: 'Objective', run: () => read(objective(game), 'detail', () => kit(3)) },
      { label: 'Carrying', run: () => read(`Health ${player.health} of ${player.maxHealth}. Armour ${player.armour}. Credits ${player.credits}.${inventory(player)}`, 'detail', () => kit(4)) },
      { label: 'Last message', run: () => read(news || 'Nothing yet.', 'detail', () => kit(5)) },
      { label: 'Creatures', run: () => bestiary() },
      { label: 'Back', run: () => play(6) },
    ] });
  }
  function bestiary(page = 0) {
    const pages = notebookPages(creatureGuide(game));
    const back = { label: 'Back', run: () => kit(6) };
    if (!pages.length) return menu.show({ id: 'detail', title: 'Creature field guide',
      text: 'No creatures recorded yet. Creatures you see will appear here.', items: [back] });
    const current = pages[page];
    menu.show({ id: 'detail', title: 'Creature field guide',
      text: current.title + ' · Page ' + (page + 1) + ' of ' + pages.length + '\n' + current.text,
      items: [
        ...(page + 1 < pages.length ? [{ label: 'Next page', run: () => bestiary(page + 1) }] : []),
        ...(page > 0 ? [{ label: 'Previous page', run: () => bestiary(page - 1) }] : []),
        back,
      ] });
  }
  function pause(at?: number) {
    menu.show({ id: 'pause', title: 'Paused', at, items: [
      { label: 'Resume', run: () => play(7) },
      { label: 'Settings', run: () => menu.openSettings(() => pause(1)) },
      { label: 'How to play', run: () => read(howToPlay, 'detail', () => pause(2)) },
      { label: 'Progress', run: () => read(progress(), 'detail', () => pause(3)) },
      { label: 'Field notebook', run: () => openNotebook() },
      { label: 'Restart level', run: () => menu.show({ id: 'sure', title: 'Go back to when you arrived here?', items: [{ label: 'Keep playing', run: () => pause(5) }, { label: 'Restart level', run: retry }] }) },
      { label: 'Save and quit', run: () => { saves.save(game); title(); } },
      ...(hub ? [{ label: 'Exit to hub', spoken: 'Save and exit to hub', run: () => { saves.save(game); hub?.exit(); } }] : []),
    ] });
  }
  const sections: Record<NotebookSection, string> = { notes: 'Read notes', doors: 'Known locked doors', rescues: 'Rescue records' };
  function openNotebook(at?: number) {
    const entries = notebook(game);
    menu.show({ id: 'notebook', title: 'Field notebook', at,
      text: 'Your discoveries only. Read a note to keep it here. Checking the notebook does not take a turn.',
      items: [
        ...(Object.keys(sections) as NotebookSection[]).map((section, i) => ({
          label: sections[section] + ' (' + entries[section].length + ')',
          run: () => readNotebook(section, 0, i),
        })),
        { label: 'Back', run: () => pause(4) },
      ] });
  }
  function readNotebook(section: NotebookSection, page: number, backIndex: number) {
    const pages = notebookPages(notebook(game)[section]);
    const back = { label: 'Back', run: () => openNotebook(backIndex) };
    if (!pages.length) return menu.show({ id: 'detail', title: sections[section],
      text: section === 'notes' ? 'No notes recorded yet. Read a note in the world to keep it here.' :
        section === 'doors' ? 'No encountered doors currently need a pass or an unresolved mechanism.' : 'No missing or rescued people recorded yet.',
      items: [back] });
    const current = pages[page];
    const items: Item[] = [
      ...(page + 1 < pages.length ? [{ label: 'Next page', run: () => readNotebook(section, page + 1, backIndex) }] : []),
      ...(page > 0 ? [{ label: 'Previous page', run: () => readNotebook(section, page - 1, backIndex) }] : []),
      back,
    ];
    menu.show({ id: 'detail', title: sections[section], text: current.title + ' · Page ' + (page + 1) + ' of ' + pages.length + '\n' + current.text, items });
  }
  function progress(): string {
    const alive = worldOf(game).enemies.filter(e => isAlive(e) && !enemyInfo(e.kind).inert).length;
    const rescued = game.flags.filter(f => f.startsWith('rescued-')).length;
    return `${levels[game.level].name}. ${alive} creatures left here. Across the game: ${game.stats.kills} defeated, ${game.stats.secrets} secrets found, ${rescued} of 4 people rescued, ${game.turn} turns.`;
  }
  function choosePerk(at: number, say?: string) {
    menu.show({ id: 'perk', title: 'Level up', text: `${say ? say + ' ' : ''}Choose an improvement.`, items: (Object.keys(perks) as PerkId[]).map(id => ({
      label: `${perks[id].name}: ${perks[id].note}`, run: () => { game = takePerk(game, id); saves.save(game); stage.present(game); play(at, perks[id].name + '.'); } })) });
  }
  function died() {
    menu.show({ id: 'dead', title: 'You have died', text: `${news} Nothing is lost for good.`, items: [
      { label: 'Try this level again', run: retry }, { label: 'Quit to title', run: () => { const back = saves.loadCheckpoint(); if (back) saves.save(rememberCreatures(back, game.encountered)); title(); } },
    ] });
  }
  function retry() {
    const back = saves.loadCheckpoint();
    if (!back) return title();
    game = rememberCreatures({ ...back, stats: { ...back.stats, deaths: back.stats.deaths + (game.player.health <= 0 ? 1 : 0) } }, game.encountered);
    saves.checkpoint(game);
    saves.save(game);
    stage.present(game);
    play(-1, 'Back to where you arrived. ' + objective(game));
  }
  function finished() {
    stage.music('d_victor');
    read(`${ending}\n\n${progress()}`, 'detail', () => { saves.clear(); game = createGame(0); title(); }, 'The end');
  }

  // ---- Things you use ----
  function use(fixture: Fixture): void {
    switch (fixture.what) {
      case 'lift': return lift();
      case 'note': return read(`${fixture.title}. ${fixture.text}`, 'detail', () => play(0));
      case 'puzzle': return puzzle(fixture.id);
      case 'cabinet': return apply(hubService(game, 'cabinet'), 0);
      case 'person': return person(fixture.id);
    }
  }
  function lift() {
    const stops = liftStops(game), locked = stops.filter(stop => stop.locked);
    menu.show({ id: 'lift', title: 'Lift',
      text: locked.length ? locked.map(stop => `${stop.label} is locked. ${stop.locked}`).join(' ') : undefined,
      items: [...stops.map(stop => ({
        label: stop.label + (stop.locked ? ' (locked)' : ''), spoken: stop.label + (stop.locked ? '. ' + stop.locked : ''),
        blocked: !!stop.locked,
        run: () => enter(rideLift(game, stop.level)),
      })), { label: 'Stay here', run: () => play(0) }] });
  }
  function person(id: PersonId): void {
    const { name, greeting } = people[id], back = { label: 'Back', run: () => play(0) };
    if (id === 'quartermaster') return shop();
    if (id === 'archivist') {
      const open = ([['breakers', 'intake-power'], ['valves', 'pumps-drained'], ['query', 'vault-card'], ['pour', 'red-cast'], ['gauge', 'gauge-read']] as [PuzzleId, string][]).filter(([, flag]) => !hasFlag(game, flag));
      return menu.show({ id: 'person', title: name, text: greeting, items: [
        { label: 'Ask what to do next', run: () => read(objective(game), 'detail', () => person(id)) },
        { label: 'Ask about a puzzle', run: () => read(open.length ? puzzleHints[open[0][0]] : '"You have solved everything I know about."', 'detail', () => person(id)) }, back] });
    }
    const label = id === 'medic' ? 'Get patched up' : id === 'machinist' ? `Improve weapons, ${upgradeCost(game)} credits` : 'Take supplies';
    const blocked = id === 'medic' ? game.player.health >= game.player.maxHealth
      : id === 'machinist' ? game.player.credits < upgradeCost(game) : hasFlag(game, 'foreman-gift');
    menu.show({ id: 'person', title: name, text: `${name}. ${greeting} You have ${game.player.credits} credits.`, items: [
      { label, blocked, run: () => apply(hubService(game, id), 0, () => id === 'machinist' ? person(id) : play(0, news)) }, back] });
  }
  function shop(at?: number) {
    menu.show({ id: 'shop', title: `Vance's stock`, at, text: `${news && at !== undefined ? news + ' ' : people.quartermaster.greeting + ' '}You have ${game.player.credits} credits.`, items: [
      ...shopOffers(game).map((offer, i) => ({ label: `${offer.label}, ${offer.cost}`, spoken: `${offer.label}, ${offer.cost} credits`, blocked: !!offer.blocked, run: () => apply(buy(game, offer), 0, () => shop(i)) })),
      ...(hasFlag(game, 'fallen') ? [{ label: 'Get patched up', blocked: game.player.health >= game.player.maxHealth, run: () => apply(hubService(game, 'medic'), 0, () => shop(0)) }] : []),
      { label: 'Back', run: () => play(0) },
    ] });
  }

  // ---- Puzzles. Nothing moves while you think, and progress is kept if you leave. ----
  const leave: Item = { label: 'Leave', run: () => play(0) };
  const remember = (id: string, value: readonly (number | string)[]) => { game = { ...game, puzzles: { ...game.puzzles, [id]: value } }; saves.save(game); };
  const won = (id: 'breakers' | 'valves' | 'lockers' | 'pour' | 'gauge') => apply(solve(game, id), 0);
  function puzzle(id: PuzzleId, at?: number, say = ''): void {
    const lead = say ? say + ' ' : '';
    switch (id) {
      case 'breakers': {
        if (hasFlag(game, 'intake-power')) return play(0, 'The power is on.');
        const state = (game.puzzles.breakers as number[] | undefined) ?? startBreakers(game.seed);
        const words = state.map((on, i) => `${i + 1} ${on ? 'on' : 'off'}`).join(', ');
        return menu.show({ id: 'puzzle', title: 'Breakers', at, text: `${lead}Turn all four breakers on. Each one also throws its neighbours. Now: ${words}.`, items: [
          ...state.map((on, i) => ({ label: `${i + 1}: ${on ? 'ON' : 'off'}`, spoken: `Breaker ${i + 1}, ${on ? 'on' : 'off'}`, run: () => {
            const next = throwBreaker(state, i);
            remember('breakers', next);
            if (next.every(Boolean)) won('breakers'); else puzzle('breakers', i);
          } })), leave] });
      }
      case 'valves': {
        if (hasFlag(game, 'pumps-drained')) return play(0, 'The hall is drained.');
        const valves = (game.puzzles.valves as number[] | undefined) ?? [0, 0, 0], names = ['A', 'B', 'C'];
        const goal = valveTargets(game.seed), now = gaugeReadings(valves);
        const gauges = gaugePairs.map(([a, b], i) => `${names[a]} plus ${names[b]} reads ${now[i]}, needs ${goal[i]}`).join('. ');
        return menu.show({ id: 'puzzle', title: 'Valves', at, text: `${lead}Three valves, 0 to 3. Each gauge adds two of them. ${gauges}.`, items: [
          ...valves.map((v, i) => ({ label: `Valve ${names[i]}: ${v}`, run: () => {
            const next = valves.map((w, n) => n === i ? (w + 1) % 4 : w);
            remember('valves', next);
            if (gaugeReadings(next).every((r, n) => r === goal[n])) won('valves'); else puzzle('valves', i);
          } })), leave] });
      }
      case 'query': return query({}, undefined, 'Who was the last person into the vault, and which locker is theirs?');
      case 'lockers': {
        if (hasFlag(game, 'vault-card')) return play(0, 'The locker is empty now.');
        return menu.show({ id: 'puzzle', title: 'Staff lockers', at, text: `${lead}Whose locker holds the vault card? The locks are wired, so a wrong guess will sting.`, items: [
          ...lockerNumbers.map((n, i) => ({ label: 'Locker ' + n, run: () => {
            if (n === vaultLocker(game.seed)) return won('lockers');
            const hurt = sting(game, `Locker ${n} is not it.`);
            apply(hurt, 0, () => puzzle('lockers', i, hurt.messages[0]));
          } })), leave] });
      }
      case 'pour': {
        if (hasFlag(game, 'red-cast')) return play(0, 'The furnace is cooling.');
        const order = (game.puzzles.pour as string[] | undefined) ?? [];
        return menu.show({ id: 'puzzle', title: 'Furnace', at, text: `${lead}Pour four metals in the right order. The crew left three notes around the Foundry. In the pot: ${order.join(', ').toLowerCase() || 'nothing yet'}.`, items: [
          ...metals.filter(m => !order.includes(m)).map(m => ({ label: m, run: () => {
            const next = [...order, m];
            if (next.length < metals.length) { remember('pour', next); return puzzle('pour'); }
            const fault = pourFault(next);
            remember('pour', []);
            if (!fault) return won('pour');
            const hurt = sting(game, fault);
            apply(hurt, 0, () => puzzle('pour', undefined, hurt.messages[0]));
          } })), ...(order.length ? [{ label: 'Empty the pot', run: () => { remember('pour', []); puzzle('pour'); } }] : []), leave] });
      }
      case 'gauge': {
        if (hasFlag(game, 'gauge-read')) return play(0, 'The gauge is open and empty.');
        return menu.show({ id: 'puzzle', title: 'Depth gauge', at, text: `${lead}The gauge clicks through numbers: ${gaugeSeries.join(', ')}. What comes next?`, items: [
          ...gaugeChoices.map(n => ({ label: String(n), run: () => {
            if (n === gaugeAnswer) return won('gauge');
            const hurt = sting(game, `${n} is wrong.`);
            apply(hurt, 0, () => puzzle('gauge', undefined, hurt.messages[0]));
          } })), leave] });
      }
    }
  }
  /** Builds a real query one choice at a time: table, column, then value. */
  function query(q: Query, at?: number, say?: string): void {
    const db = database(game.seed), rows = runQuery(db, q);
    const start = { label: 'New query', run: () => query({}) };
    if (!q.table) return menu.show({ id: 'query', title: 'Query terminal', at, text: `${say ? say + '\n' : ''}${sql(q)}\nChoose a table.`, items: [...Object.keys(db).map(table => ({ label: table, run: () => query({ table }) })), leave] });
    const results = rows.length ? rows.map(describeRow).join('\n') : 'No rows.';
    if (!q.column) return menu.show({ id: 'query', title: 'Query terminal', text: `${sql(q)}\n${results}\nFilter by a column?`, items: [...Object.keys(db[q.table][0]).map(column => ({ label: 'WHERE ' + column, run: () => query({ ...q, column }) })), start, leave] });
    if (!q.value) {
      const values = [...new Set(db[q.table].map(row => row[q.column!]))].sort();
      return menu.show({ id: 'query', title: 'Query terminal', text: `${sql(q)}\nChoose a value.`, items: [...values.map(value => ({ label: value, run: () => query({ ...q, value }) })), start, leave] });
    }
    menu.show({ id: 'query', title: 'Query terminal', text: `${sql(q)}\n${results}`, items: [start, leave] });
  }

  title();
  return { get game() { return game; } };
}
