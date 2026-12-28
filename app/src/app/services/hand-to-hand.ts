import { MarchFamily } from './march-reach';
import { MapCell } from '../models/turn';

export function canStandOn(family: MarchFamily, feature: MapCell['feature']): boolean {
  if (feature === 'special' || feature === 'impassable') {
    return false;
  }
  if (feature === 'village') {
    return family === 'infantry';
  }
  if (feature === 'woods') {
    return family === 'infantry' || family === 'light-cavalry';
  }
  if (feature === 'bush') {
    return family === 'infantry' || family === 'cavalry' || family === 'light-cavalry';
  }
  return true;
}

export function meleeBlockReason(
  attacker: MarchFamily,
  defender: MarchFamily,
  attackerFeature: MapCell['feature'],
  defenderFeature: MapCell['feature'],
): string | null {
  if (!canStandOn(attacker, defenderFeature)) {
    return `${familyName(attacker)} cannot enter the ${featureName(defenderFeature)}`;
  }
  if (!canStandOn(defender, attackerFeature)) {
    return `${familyName(defender)} cannot enter the ${featureName(attackerFeature)}`;
  }
  return null;
}

export function orthogonalAdjacent(ax: number, ay: number, bx: number, by: number): boolean {
  return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
}

function familyName(family: MarchFamily): string {
  if (family === 'light-cavalry') {
    return 'Light cavalry';
  }
  if (family === 'cavalry') {
    return 'Cavalry';
  }
  if (family === 'artillery') {
    return 'Artillery';
  }
  return 'Infantry';
}

function featureName(feature: MapCell['feature']): string {
  if (feature === 'woods') {
    return 'woods';
  }
  if (feature === 'bush') {
    return 'bushes';
  }
  if (feature === 'village') {
    return 'village';
  }
  if (feature === 'water') {
    return 'river';
  }
  if (feature === 'pontoon') {
    return 'pontoon';
  }
  if (feature === 'special' || feature === 'impassable') {
    return 'wall';
  }
  return 'open ground';
}
