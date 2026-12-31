import { FederationOrder } from '../models/battle';
import { ArmySide, Coordinate } from '../models/turn';

export type FedNoScheme = 'frontToBack' | 'clearTheWay' | 'clearTheWayDetachments';

export interface FedNumberingUnit {
  unitId: number;
  start: Coordinate;
  currentFedNo: number;
  speed: number;
  orderRow: FederationOrder | null;
}

export interface FedNoProblemItem {
  unitId: number;
  message: string;
}

type Projection = Map<number, Coordinate[]>;
type EdgeMap = Map<number, Set<number>>;

const MAX_ROUNDS = 10;

export function computeFedNoOrder(
  units: FedNumberingUnit[],
  side: ArmySide,
  scheme: FedNoScheme,
): number[] {
  if (!units.length) {
    return [];
  }
  if (scheme === 'frontToBack') {
    return [...units]
      .sort((left, right) => frontToBackCompare(side, left.start, right.start) || left.currentFedNo - right.currentFedNo)
      .map((item) => item.unitId);
  }
  const projected = projectRounds(units, MAX_ROUNDS);
  const order = clearTheWayOrder(units, side, projected);
  if (scheme === 'clearTheWayDetachments') {
    return detachmentPackedOrder(order, units);
  }
  return order;
}

export function fedNoProblems(
  placedIds: number[],
  fedNoByUnit: Map<number, number>,
  maxAllowed: number,
): FedNoProblemItem[] {
  const problems: FedNoProblemItem[] = [];
  if (!placedIds.length) {
    return problems;
  }
  const byNo = new Map<number, number[]>();
  const active = [...placedIds].sort((left, right) => left - right);
  for (const unitId of active) {
    const no = fedNoByUnit.get(unitId);
    if (no === undefined) {
      problems.push({ unitId, message: `Federation ${unitId} has no Fed No.` });
      continue;
    }
    if (!Number.isInteger(no) || no < 1 || no > maxAllowed) {
      problems.push({ unitId, message: `Federation ${unitId} Fed No ${no} must be between 1 and ${maxAllowed}.` });
      continue;
    }
    const list = byNo.get(no) ?? [];
    list.push(unitId);
    byNo.set(no, list);
  }
  for (const [fedNo, ids] of byNo) {
    if (ids.length < 2) {
      continue;
    }
    const joined = ids.join(', ');
    for (const unitId of ids) {
      problems.push({ unitId, message: `Fed No ${fedNo} is duplicated by federations ${joined}.` });
    }
  }
  const validNumbers = [...byNo.keys()].sort((left, right) => left - right);
  const expected = Array.from({ length: active.length }, (_, index) => index + 1);
  const continuous = expected.every((value, index) => validNumbers[index] === value) && validNumbers.length === expected.length;
  if (!continuous) {
    for (const unitId of active) {
      problems.push({
        unitId,
        message: `Fed No values must be continuous from 1 to ${active.length}.`,
      });
    }
  }
  return dedupeProblemItems(problems);
}

export function hasDuplicateFedNos(placedIds: number[], fedNoByUnit: Map<number, number>): boolean {
  const seen = new Set<number>();
  for (const unitId of placedIds) {
    const fedNo = fedNoByUnit.get(unitId);
    if (fedNo === undefined) {
      continue;
    }
    if (seen.has(fedNo)) {
      return true;
    }
    seen.add(fedNo);
  }
  return false;
}

function dedupeProblemItems(items: FedNoProblemItem[]): FedNoProblemItem[] {
  const seen = new Set<string>();
  const deduped: FedNoProblemItem[] = [];
  for (const item of items) {
    const key = `${item.unitId}:${item.message}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    deduped.push(item);
  }
  return deduped;
}

function projectRounds(units: FedNumberingUnit[], rounds: number): Projection {
  const out = new Map<number, Coordinate[]>();
  for (const unit of units) {
    const path: Coordinate[] = [{ x: unit.start.x, y: unit.start.y }];
    let current = { x: unit.start.x, y: unit.start.y };
    for (let round = 1; round <= rounds; round += 1) {
      const target = activeTarget(unit.orderRow, round, current);
      const squares = Math.max(1, Math.floor(unit.speed / 2));
      current = target ? stepToward(current, target, squares) : { ...current };
      path.push(current);
    }
    out.set(unit.unitId, path);
  }
  return out;
}

function activeTarget(orderRow: FederationOrder | null, round: number, current: Coordinate): Coordinate | null {
  if (!orderRow) {
    return null;
  }
  const startAttack = orderRow.primary.startAttack ?? 0;
  if (startAttack > 1 && round < startAttack) {
    return null;
  }
  const altRound = orderRow.alternative.condition;
  const useAlt = altRound !== null && altRound >= 1 && altRound <= MAX_ROUNDS && round >= altRound;
  const first = useAlt ? orderRow.alternative.destination1 : orderRow.primary.destination1;
  const second = useAlt ? orderRow.alternative.destination2 : orderRow.primary.destination2;
  if (first.x !== null && first.y !== null && !(current.x === first.x && current.y === first.y)) {
    return { x: first.x, y: first.y };
  }
  if (second.x !== null && second.y !== null) {
    return { x: second.x, y: second.y };
  }
  return null;
}

function stepToward(from: Coordinate, target: Coordinate, steps: number): Coordinate {
  let x = from.x;
  let y = from.y;
  for (let i = 0; i < steps; i += 1) {
    if (x === target.x && y === target.y) {
      break;
    }
    if (x < target.x) {
      x += 1;
    } else if (x > target.x) {
      x -= 1;
    }
    if (y < target.y) {
      y += 1;
    } else if (y > target.y) {
      y -= 1;
    }
  }
  return { x, y };
}

function clearTheWayOrder(units: FedNumberingUnit[], side: ArmySide, projected: Projection): number[] {
  const byId = new Map(units.map((unit) => [unit.unitId, unit]));
  const edges: EdgeMap = new Map(units.map((unit) => [unit.unitId, new Set<number>()]));
  const earliestMoveRound = new Map<number, number>();
  for (const unit of units) {
    const path = projected.get(unit.unitId) ?? [];
    for (let round = 1; round < path.length; round += 1) {
      const prev = path[round - 1];
      const next = path[round];
      if (prev.x !== next.x || prev.y !== next.y) {
        earliestMoveRound.set(unit.unitId, round);
        break;
      }
    }
  }
  for (let round = 1; round <= MAX_ROUNDS; round += 1) {
    const targets = new Map<string, number[]>();
    for (const unit of units) {
      const path = projected.get(unit.unitId);
      if (!path || round >= path.length) {
        continue;
      }
      const prev = path[round - 1];
      const next = path[round];
      if (prev.x !== next.x || prev.y !== next.y) {
        const key = `${next.x},${next.y}`;
        const list = targets.get(key) ?? [];
        list.push(unit.unitId);
        targets.set(key, list);
      }
    }
    for (const unit of units) {
      const path = projected.get(unit.unitId);
      if (!path || round >= path.length) {
        continue;
      }
      const prev = path[round - 1];
      const next = path[round];
      if (prev.x === next.x && prev.y === next.y) {
        continue;
      }
      for (const blocker of units) {
        if (blocker.unitId === unit.unitId) {
          continue;
        }
        const blockerPath = projected.get(blocker.unitId);
        if (!blockerPath || round >= blockerPath.length) {
          continue;
        }
        const blockerPrev = blockerPath[round - 1];
        const blockerNext = blockerPath[round];
        if (blockerPrev.x === next.x && blockerPrev.y === next.y) {
          if (blockerPrev.x !== blockerNext.x || blockerPrev.y !== blockerNext.y) {
            edges.get(blocker.unitId)?.add(unit.unitId);
          }
        }
      }
    }
    for (const ids of targets.values()) {
      if (ids.length < 2) {
        continue;
      }
      const sorted = [...ids].sort((leftId, rightId) => {
        const left = byId.get(leftId)!;
        const right = byId.get(rightId)!;
        return frontToBackCompare(side, left.start, right.start) || left.currentFedNo - right.currentFedNo;
      });
      const winner = sorted[0];
      for (const loser of sorted.slice(1)) {
        edges.get(winner)?.add(loser);
      }
    }
  }
  return topoSort(units, edges, side, earliestMoveRound);
}

function topoSort(
  units: FedNumberingUnit[],
  edges: EdgeMap,
  side: ArmySide,
  earliestMoveRound: Map<number, number>,
): number[] {
  const byId = new Map(units.map((unit) => [unit.unitId, unit]));
  const indegree = new Map<number, number>(units.map((unit) => [unit.unitId, 0]));
  for (const tos of edges.values()) {
    for (const to of tos) {
      indegree.set(to, (indegree.get(to) ?? 0) + 1);
    }
  }
  const queue = units
    .filter((unit) => (indegree.get(unit.unitId) ?? 0) === 0)
    .map((unit) => unit.unitId);
  const out: number[] = [];
  const compare = (leftId: number, rightId: number): number => {
    const leftRound = earliestMoveRound.get(leftId) ?? 99;
    const rightRound = earliestMoveRound.get(rightId) ?? 99;
    if (leftRound !== rightRound) {
      return leftRound - rightRound;
    }
    const left = byId.get(leftId)!;
    const right = byId.get(rightId)!;
    return frontToBackCompare(side, left.start, right.start) || left.currentFedNo - right.currentFedNo;
  };
  while (queue.length) {
    queue.sort(compare);
    const id = queue.shift()!;
    out.push(id);
    for (const to of edges.get(id) ?? []) {
      const next = (indegree.get(to) ?? 0) - 1;
      indegree.set(to, next);
      if (next === 0) {
        queue.push(to);
      }
    }
  }
  if (out.length !== units.length) {
    const used = new Set(out);
    const tail = units
      .filter((unit) => !used.has(unit.unitId))
      .sort((left, right) => compare(left.unitId, right.unitId))
      .map((unit) => unit.unitId);
    out.push(...tail);
  }
  return out;
}

function detachmentPackedOrder(order: number[], units: FedNumberingUnit[]): number[] {
  const byId = new Map(units.map((unit) => [unit.unitId, unit]));
  const clearIndex = new Map(order.map((id, index) => [id, index]));
  const fedNoToUnit = new Map(units.map((unit) => [unit.currentFedNo, unit.unitId]));
  const followersByLeader = new Map<number, number[]>();
  const leaderByFollower = new Map<number, number>();
  const followOrderByUnit = new Map<number, number>();
  for (const unit of units) {
    const orderCode = unit.orderRow?.primary.order ?? null;
    const leaderFedNo = unit.orderRow?.primary.additionalOrder ?? null;
    if (!isFollowOrder(orderCode) || leaderFedNo === null) {
      continue;
    }
    const leaderUnitId = fedNoToUnit.get(leaderFedNo);
    if (!leaderUnitId || leaderUnitId === unit.unitId) {
      continue;
    }
    const list = followersByLeader.get(leaderUnitId) ?? [];
    list.push(unit.unitId);
    followersByLeader.set(leaderUnitId, list);
    leaderByFollower.set(unit.unitId, leaderUnitId);
    followOrderByUnit.set(unit.unitId, orderCode!);
  }
  const used = new Set<number>();
  const packed: number[] = [];
  const followerCompare = (leftId: number, rightId: number): number => {
    const leftPriority = successorPriority(followOrderByUnit.get(leftId) ?? 99);
    const rightPriority = successorPriority(followOrderByUnit.get(rightId) ?? 99);
    if (leftPriority !== rightPriority) {
      return leftPriority - rightPriority;
    }
    return (clearIndex.get(leftId) ?? 999) - (clearIndex.get(rightId) ?? 999);
  };
  for (const unitId of order) {
    if (used.has(unitId)) {
      continue;
    }
    const leaderId = leaderByFollower.get(unitId);
    if (leaderId !== undefined && !used.has(leaderId) && clearIndex.has(leaderId)) {
      continue;
    }
    packed.push(unitId);
    used.add(unitId);
    const followers = [...(followersByLeader.get(unitId) ?? [])].sort(followerCompare);
    for (const followerId of followers) {
      if (used.has(followerId)) {
        continue;
      }
      packed.push(followerId);
      used.add(followerId);
      for (const chained of [...(followersByLeader.get(followerId) ?? [])].sort(followerCompare)) {
        if (!used.has(chained)) {
          packed.push(chained);
          used.add(chained);
        }
      }
    }
  }
  for (const unitId of order) {
    if (!used.has(unitId) && byId.has(unitId)) {
      packed.push(unitId);
    }
  }
  return packed;
}

function isFollowOrder(order: number | null | undefined): boolean {
  return !!order && ((order >= 41 && order <= 48) || (order >= 51 && order <= 58));
}

function successorPriority(order: number): number {
  const normalized = order >= 51 && order <= 58 ? order - 10 : order;
  switch (normalized) {
    case 45:
      return 1;
    case 46:
      return 2;
    case 44:
      return 3;
    case 47:
      return 4;
    case 43:
      return 5;
    case 48:
      return 6;
    case 42:
      return 7;
    case 41:
      return 8;
    default:
      return 20;
  }
}

function frontToBackCompare(side: ArmySide, left: Coordinate, right: Coordinate): number {
  if (side === 'A') {
    if (left.y !== right.y) {
      return right.y - left.y;
    }
    if (left.x !== right.x) {
      return right.x - left.x;
    }
    return 0;
  }
  if (left.y !== right.y) {
    return left.y - right.y;
  }
  if (left.x !== right.x) {
    return left.x - right.x;
  }
  return 0;
}
