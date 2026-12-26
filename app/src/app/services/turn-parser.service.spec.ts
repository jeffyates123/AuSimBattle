import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TurnParserService } from './turn-parser.service';

describe('TurnParserService battlefield', () => {
  const parser = new TurnParserService();

  it('paints the Warsaw sim 204 battlefield', () => {
    const text = readFileSync(resolve(process.cwd(), '../124W0213.txt'), 'utf8');
    const battle = parser.parse(text);

    expect(battle.simNumber).toBe(204);
    expect(battle.deploymentAreaA).toBe('Conf. of the Rhine');
    expect(battle.deploymentAreaB).toBe('Duchy of Warsaw');
    expect(battle.header.army).toBe('Army B');
    expect(battle.battleBrief.opponents).toBe('Conf. of the Rhine vs Duchy of Warsaw');
    expect(battle.battleBrief.battlefieldCoordinates).toBe('44 / 27');
    expect(battle.battleBrief.mainTerrain).toBe('G');
    expect(battle.battleBrief.fortress).toEqual({
      ownerName: 'Conf. of the Rhine',
      side: 'A',
      size: 'large',
    });
    expect(battle.battleBrief.deploymentAreaA.maxFederations).toBe(99);
    expect(battle.battleBrief.deploymentAreaB.maxFederations).toBe(81);
    expect(battle.battleBrief.deploymentAreaA.strategicPoints).toEqual([
      { x: 12, y: 3 },
      { x: 23, y: 2 },
      { x: 17, y: 5 },
    ]);
    expect(battle.battleBrief.deploymentAreaB.strategicPoints).toEqual([
      { x: 28, y: 36 },
      { x: 18, y: 39 },
      { x: 35, y: 35 },
    ]);
    expect(battle.mapCells).toHaveLength(45 * 40);

    const highGround = battle.mapCells.find((cell) => cell.x === 20 && cell.y === 1);
    expect(highGround?.token).toBe('$7');
    expect(highGround?.height).toBe(7);
    expect(highGround?.feature).toBe('special');

    const village = battle.mapCells.find((cell) => cell.x === 13 && cell.y === 2);
    expect(village?.token).toBe('#8');
    expect(village?.feature).toBe('village');

    const bush = battle.mapCells.find((cell) => cell.x === 16 && cell.y === 6);
    expect(bush?.token).toBe('b7');
    expect(bush?.feature).toBe('bush');

    const woods = battle.mapCells.find((cell) => cell.x === 30 && cell.y === 10);
    expect(woods?.token).toBe('W7');
    expect(woods?.feature).toBe('woods');

    const armyA = battle.armies.find((army) => army.side === 'A');
    const armyB = battle.armies.find((army) => army.side === 'B');
    expect(armyA?.name).toBe('Conf. of the Rhine');
    expect(armyB?.name).toBe('Duchy of Warsaw');
    expect(armyA?.units[0]).toMatchObject({ id: 1, troopCode: 'Fu', effectiveness: 8.2, start: null });
    expect(armyA?.units.some((unit) => unit.troopCode === 'GR')).toBe(true);
    expect(armyA?.units.some((unit) => unit.troopCode === 'La')).toBe(true);
    expect(armyB?.units[0]).toMatchObject({ id: 1, troopCode: 'Gc', start: null });
    expect(armyB?.units[3]).toMatchObject({ id: 4, troopCode: 'Fu', start: null });
    expect(armyB?.units.some((unit) => unit.id === 3)).toBe(true);
    expect(armyB?.units.some((unit) => unit.id === 4)).toBe(true);
    expect(battle.commanderComc).toBe(18);
  });

  it('reads Field Marshal NEY command capability from the France setup', () => {
    const text = readFileSync(resolve(process.cwd(), '../Austerlitz-Sim-Battle-Turns/136_F/136F0109_S.txt'), 'utf8');
    const battle = parser.parse(text);
    expect(battle.header.state).toBe('France');
    expect(battle.commanderComc).toBe(18);
  });

  it('paints a Denmark battlefield that has blank lines between rows', () => {
    const text = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const battle = parser.parse(text);

    expect(battle.simNumber).toBe(196);
    expect(battle.header.army).toBe('Army A');
    expect(battle.commanderComc).toBe(20);
    expect(battle.battleBrief.mainTerrain).toBe('B');
    expect(battle.battleBrief.fortress).toBeNull();
    expect(battle.battleBrief.deploymentAreaA.maxFederations).toBe(102);
    expect(battle.battleBrief.deploymentAreaB.maxFederations).toBe(78);
    expect(battle.mapCells).toHaveLength(45 * 40);
    expect(battle.mapCells[0]?.token).toBe('.2');
    const denmark = battle.armies.find((army) => army.side === 'A');
    expect(denmark?.units.find((unit) => unit.id === 1)).toMatchObject({ troopCode: 'GR', effectiveness: 8, men: 3200 });
    expect(denmark?.units.find((unit) => unit.id === 5)?.men).toBe(3014);
    expect(denmark?.units.find((unit) => unit.id === 9)?.effectiveness).toBe(8.5);
    expect(denmark?.units.find((unit) => unit.id === 9)?.men).toBe(2823);
    expect(denmark?.units.find((unit) => unit.id === 10)?.effectiveness).toBe(8.7);
    expect(denmark?.units.find((unit) => unit.id === 22)?.effectiveness).toBe(9.2);
  });

  it('reads effectiveness when later battalions are empty', () => {
    const text = readFileSync(resolve(process.cwd(), '../136H1008.txt'), 'utf8');
    const battle = parser.parse(text);
    const holland = battle.armies.find((army) => army.name === 'Holland');
    const portugal = battle.armies.find((army) => army.name === 'Kingdom of Portugal');

    expect(holland?.units.find((unit) => unit.id === 1)).toMatchObject({ troopCode: 'Mu', effectiveness: 6, men: 1584 });
    expect(holland?.units.find((unit) => unit.id === 46)?.effectiveness).toBe(4);
    expect(portugal?.units.find((unit) => unit.id === 9)?.effectiveness).toBe(5.5);
    expect(portugal?.units.find((unit) => unit.id === 28)?.effectiveness).toBe(3.5);
    expect(portugal?.units.find((unit) => unit.id === 1)?.troopCode).toBe('GR');
    expect(portugal?.units.some((unit) => unit.troopCode === 'Mc')).toBe(false);
  });

  it('selects Army B when the state is deployment area B under a shorter name', () => {
    const warsaw = readFileSync(resolve(process.cwd(), '../124W0213.txt'), 'utf8');
    const shortened = warsaw.replace(/Game:\s*AU-124\s+Duchy of Warsaw/g, 'Game: AU-124                Warsaw');
    expect(parser.parse(shortened).header.army).toBe('Army B');

    const denmark = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8');
    const britain = denmark.replace(/Game:\s*AU-124\s+Denmark/g, 'Game: AU-124                        Gt. Britain');
    expect(parser.parse(britain).header.army).toBe('Army B');
  });

  it('selects the side named on the loaded turn when the areas are reversed', () => {
    const text = readFileSync(resolve(process.cwd(), '../348B0009_2.txt'), 'utf8');
    const battle = parser.parse(text);

    expect(battle.header.state).toBe('Conf. of the Rhine');
    expect(battle.deploymentAreaA).toBe('France');
    expect(battle.deploymentAreaB).toBe('Conf. of the Rhine');
    expect(battle.header.army).toBe('Army B');
  });

  it('keeps a fortress on the line after main terrain for Army A', () => {
    const warsaw = readFileSync(resolve(process.cwd(), '../124W0213.txt'), 'utf8');
    const medium = warsaw.replace('Conf. of the Rhine has a large fortress', 'Duchy of Warsaw has a medium fortress');
    expect(parser.parse(medium).battleBrief.fortress).toEqual({
      ownerName: 'Duchy of Warsaw',
      side: 'A',
      size: 'medium',
    });
  });

  it('keeps the player name and drops the credit warning on the same line', () => {
    const text = readFileSync(resolve(process.cwd(), '../124D0113.txt'), 'utf8').replace(/\r\n/g, '\n');
    const warned = text.replace(
      /^\s*Mr Fred Blogs.*$/m,
      '     Mr Jeff Yates.                          Send some credit before',
    );
    expect(parser.parse(warned).header.playerName).toBe('Jeff Yates');
    expect(parser.parse(text).header.playerName).toBe('Fred Blogs');
  });

  it('rejects a turn file with no battlefield', () => {
    expect(() => parser.parse('no battle here')).toThrow(/Battle field/);
  });
});
