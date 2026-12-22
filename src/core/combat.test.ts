import { describe, expect, it } from 'vitest';
import { attackAhead, targetAhead } from './combat';
import { spawnEnemy, damageEnemy } from './enemies';
import { createRun } from './run-state';
import { look } from './grid';
import { starterSector } from './sector';

describe('directional combat', () => {
  const state = look(createRun(42),'east');
  const near = spawnEnemy('near','guard',2,1);
  const far = spawnEnemy('far','imp',4,1);
  it('selects nearest living enemy directly ahead, independent of list order', () => {
    expect(targetAhead(state,starterSector,[far,near])).toBe(near);
    expect(targetAhead(state,starterSector,[damageEnemy(near,20),far])).toBe(far);
    expect(targetAhead(state,starterSector,[far],2)).toBeUndefined();
  });
  it('rejects targets behind walls and outside facing', () => {
    const south = look({...state,player:{...state.player,x:2}},'south');
    expect(targetAhead(south,starterSector,[spawnEnemy('hidden','guard',2,3)])).toBeUndefined();
    expect(targetAhead(state,starterSector,[spawnEnemy('side','guard',1,2)])).toBeUndefined();
  });
  it('spends one bullet and turn, applies damage only to selected target', () => {
    const result = attackAhead(state,starterSector,[far,near]);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('Expected hit');
    expect(result.state.turn).toBe(1);
    expect(result.state.player.bullets).toBe(23);
    expect(result.target.health).toBe(20-result.damage);
    expect(result.enemies[0]).toBe(far);
    expect(near.health).toBe(20);
  });
  it('rejects absent targets and empty weapons without changing state', () => {
    expect(attackAhead(state,starterSector,[])).toMatchObject({ok:false,state,reason:'no-target'});
    const empty = {...state,player:{...state.player,bullets:0}};
    expect(attackAhead(empty,starterSector,[near])).toMatchObject({ok:false,state:empty,reason:'empty'});
  });
});
