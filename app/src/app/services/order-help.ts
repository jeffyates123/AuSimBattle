export interface OrderHelpSection {
  title: string;
  body: string;
}

export interface OrderHelpView {
  heading: string;
  sections: OrderHelpSection[];
}

const ORDER_HELP: Record<number, { name: string; description: string }> = {
  0: {
    name: 'No order',
    description:
      'A federation with no order stays on its position, does nothing, and waits to be attacked.',
  },
  1: {
    name: 'Simplified march',
    description:
      'The federation marches toward the given destination and ignores all enemy federations on its way. If no destination is given it stays on its current position and defends it. This is order 11 with additional order 30.',
  },
  2: {
    name: 'Simplified attack if in reach',
    description:
      'The federation moves toward the given destination and attacks all enemy troops in its line of sight at the beginning of a half-round if it can reach them with its movement points. This is order 11 with additional order 0.',
  },
  3: {
    name: 'Simplified attack on sight',
    description:
      'The same as simplified order 2, but it marches toward a sighted enemy even if it cannot reach that enemy with its movement points in that half-round. This is order 12 with additional order 0.',
  },
  4: {
    name: 'Simplified attack and reform',
    description:
      'The federation stays on its current position. If an enemy federation is in its line of sight at the beginning of a half-round it attacks it, then returns to its previous position. This is order 31 with additional order 0.',
  },
  5: {
    name: 'Simplified staged retreat',
    description:
      'The federation moves toward the given destination. If it sights an enemy federation closer than 5 coordinates, it moves back toward its own set-up area and stays 5 coordinates from the enemy. This is order 13 with additional order 5.',
  },
  11: {
    name: 'Attack if in Reach',
    description:
      'Will attack all troop types indicated in the additional order if they are within its simulated battle movement range in one of the half-rounds. Troops, especially cavalry, given this order will always look for new targets and could be wiped out in a defensive battle. To keep federations attacking the enemy but within reach of friendly defences, use order 31 instead.',
  },
  12: {
    name: 'Attack on Sight',
    description:
      'Will attack all troop types indicated in the additional order if they are in line of sight during a half-round. The enemy distance does not affect this order: if they are seen, the battalion group will attempt to attack.',
  },
  13: {
    name: 'Staged Retreat',
    description:
      'If enemy federations are closer than x coordinates from the current position, in the direction of the enemy set-up area, the federation pulls back x coordinates toward its own set-up area. The distance x is written in the additional order. If no number is specified, the federation attempts to keep a distance of 5. Artillery given this order will not fire even if they remain stationary for a full turn. This order should only be used with infantry or cavalry.',
  },
  21: {
    name: 'Attack All Enemy Strategic Points',
    description:
      'Move towards the enemy strategic points. The additional order specifies the order of the points to be attacked.',
  },
  22: {
    name: 'Attack Unguarded Enemy Strategic Points',
    description:
      'Move towards the enemy strategic points if they are not occupied by enemy federations. The additional order specifies the order of the points to be attacked.',
  },
  23: {
    name: 'Defend Own Strategic Points',
    description:
      'Move towards own strategic points. The additional order specifies the order of the points.',
  },
  24: {
    name: 'Recover Own Strategic Points',
    description:
      'Move towards own strategic points if they are captured by the enemy. The additional order specifies the order of the points.',
  },
  31: {
    name: 'Attack and Reform',
    description:
      'The federation attacks the troop type indicated in the additional order if it is within its simulated battle movement range during its own half-round. After the attack it returns to its previous position, if that position is listed as destination 1.',
  },
  32: {
    name: 'Indiscriminate Fire Upon Enemy',
    description:
      'The federation moves to the first indicated destination and shoots toward the second destination if an enemy federation or a fortress wall is situated there. If no destination 2 is given it remains stationary and shoots toward destination 1. If the starting coordinates are the same as destination 1, it stands where it was set up and fires at destination 2. The last destination is fired at, not reached, so alternative condition 41 cannot be used with this order. Federations choose a new target if there are no enemy troops or fortress walls at the targeted coordinate, or if the line of sight is blocked.',
  },
  33: {
    name: 'Selective Fire Upon Enemy',
    description:
      'The federation moves toward the indicated destination and tries to shoot at the troop types indicated in the additional order. If the specified troop type is not found, the federation finds other targets. To leave a federation on its starting coordinate and still fire, write that starting coordinate as destination 1.',
  },
  34: {
    name: 'Retreat from Battlefield',
    description:
      'The federation retreats until it reaches the furthest position back, then flees from the battlefield from round 15 onwards. It tries to avoid hand-to-hand combat and stay away from the enemy while retreating and while waiting to leave. The army takes extra casualties, on top of those suffered in the battle, when fleeing the field.',
  },
  36: {
    name: 'Dig Entrenchments',
    description:
      'Pioneers only. The pioneer federation tries to move to the indicated destination and dig entrenchments there.',
  },
  37: {
    name: 'Build Pontoon Bridge',
    description:
      'Pioneers only. The pioneer federation moves to the indicated destination and builds a pontoon bridge across neighbouring river coordinates.',
  },
  38: {
    name: 'Move and Destroy Entrenchments',
    description:
      'Pioneers only. The pioneer federation moves toward the indicated destination, but if at the beginning of a half-round an enemy entrenchment is in its line of sight it moves toward that and tries to destroy it.',
  },
  39: {
    name: 'Move and Destroy Pontoon Bridges',
    description:
      'Pioneers only. The pioneer federation moves toward the indicated destination, but if at the beginning of a half-round an enemy pontoon bridge is in its line of sight it moves toward it and tries to destroy it.',
  },
  41: { name: 'Follow in front of', description: detachmentHelp('in front of', false) },
  42: { name: 'Follow ahead and left of', description: detachmentHelp('ahead and left of', false) },
  43: { name: 'Follow right of', description: detachmentHelp('right of', false) },
  44: { name: 'Follow behind and right of', description: detachmentHelp('behind and right of', false) },
  45: { name: 'Follow behind of', description: detachmentHelp('behind of', false) },
  46: { name: 'Follow behind and left of', description: detachmentHelp('behind and left of', false) },
  47: { name: 'Follow left of', description: detachmentHelp('left of', false) },
  48: { name: 'Follow ahead and right of', description: detachmentHelp('ahead and right of', false) },
  51: { name: 'Swap and follow in front of', description: detachmentHelp('in front of', true) },
  52: { name: 'Swap and follow ahead and left of', description: detachmentHelp('ahead and left of', true) },
  53: { name: 'Swap and follow right of', description: detachmentHelp('right of', true) },
  54: { name: 'Swap and follow behind and right of', description: detachmentHelp('behind and right of', true) },
  55: { name: 'Swap and follow behind of', description: detachmentHelp('behind of', true) },
  56: { name: 'Swap and follow behind and left of', description: detachmentHelp('behind and left of', true) },
  57: { name: 'Swap and follow left of', description: detachmentHelp('left of', true) },
  58: { name: 'Swap and follow ahead and right of', description: detachmentHelp('ahead and right of', true) },
};

const TROOP_FILTERS: Record<number, string> = {
  0: 'all troop types',
  1: 'infantry moving in a column',
  2: 'infantry moving in a line formation',
  3: 'skirmishing infantry',
  4: 'infantry in a square formation',
  5: 'fleeing infantry',
  7: 'infantry in line formation or in a column',
  8: 'skirmishing infantry or infantry in a line or column formation',
  9: 'infantry in any formation',
  11: 'cavalry in a column formation',
  12: 'cavalry in a line formation',
  13: 'skirmishing cavalry',
  15: 'fleeing cavalry',
  19: 'cavalry in any formation',
  21: 'artillery',
  28: 'all fleeing enemy federations',
  29: 'all troop types',
  30: 'no reaction to any troop type',
};

const STRATEGIC_SEQUENCES: Record<number, string> = {
  1: '1st, then 2nd, then 3rd strategic point',
  2: '1st, then 3rd, then 2nd strategic point',
  3: '2nd, then 1st, then 3rd strategic point',
  4: '2nd, then 3rd, then 1st strategic point',
  5: '3rd, then 1st, then 2nd strategic point',
  6: '3rd, then 2nd, then 1st strategic point',
};

const FORMATIONS: Record<number, string> = {
  0: 'Formation 0 stays 0.',
  1: 'Column (Co). The federation takes part in the battle in column.',
  2: 'Line (Li). The federation takes part in the battle in line.',
  3: 'Skirmishing (Sk). The federation takes part in the battle skirmishing.',
  4: 'Square (Sq). The federation takes part in the battle in square.',
};

const CONDITIONS: Record<number, string> = {
  30: 'Head-count of the federation has sunk below 750 men.',
  31: 'Head-count of the federation has sunk below 1000 men.',
  32: 'Head-count of the federation has sunk below 1250 men.',
  33: 'Head-count of the federation has sunk below 1500 men.',
  34: 'Head-count of the federation has sunk below 1750 men.',
  35: 'Head-count of the federation has sunk below 2000 men.',
  36: 'Head-count of the federation has sunk below 2250 men.',
  37: 'Head-count of the federation has sunk below 2500 men.',
  38: 'Head-count of the federation has sunk below 2750 men.',
  39: 'Head-count of the federation has sunk below 3000 men.',
  41: 'The last destination has been reached.',
  45: 'Own army has gained an advantage. An advantage is when your forces capture an enemy strategic point.',
  46: 'The enemy army has gained an advantage. An advantage to the enemy is when the enemy forces capture one of your strategic points.',
};

function detachmentHelp(position: string, swap: boolean): string {
  const follow =
    `This federation follows the leading federation and stands ${position} that leader. Left and right assume the army is facing the enemy. The following federation copies the leader's orders. The additional order is the leading federation number. If the leader is killed or flees, the followers continue with the leader's original orders, and the next consecutive federation number in the detachment becomes leader.`;
  if (!swap) {
    return follow;
  }
  return `${follow} If the leading federation is involved in hand-to-hand combat, this follower changes position with the leader until the enemy is destroyed or flees.`;
}

export function orderHelp(order: number | null | undefined): { name: string; description: string } {
  if (order === null || order === undefined) {
    return { name: 'No order', description: ORDER_HELP[0].description };
  }
  return ORDER_HELP[order] ?? { name: `Order ${order}`, description: 'This order code is not in the simulated-battle rules catalog.' };
}

export function orderNeedsAdditional(order: number | null | undefined): boolean {
  if (order === null || order === undefined) {
    return false;
  }
  return (
    order === 11 ||
    order === 12 ||
    order === 13 ||
    (order >= 21 && order <= 24) ||
    order === 31 ||
    order === 33 ||
    (order >= 41 && order <= 48) ||
    (order >= 51 && order <= 58)
  );
}

export function additionalOrderChoices(order: number): Array<{ value: number; description: string }> {
  if (order === 11 || order === 12 || order === 31 || order === 33) {
    return Object.entries(TROOP_FILTERS)
      .map(([value, description]) => ({ value: Number(value), description }))
      .sort((left, right) => left.value - right.value);
  }
  if (order >= 21 && order <= 24) {
    return Object.entries(STRATEGIC_SEQUENCES)
      .map(([value, description]) => ({ value: Number(value), description }))
      .sort((left, right) => left.value - right.value);
  }
  if (order === 13) {
    return Array.from({ length: 10 }, (_, index) => {
      const value = index + 1;
      return { value, description: `Keep a distance of ${value} coordinates from the enemy.` };
    });
  }
  return [];
}

export function additionalOrderHelp(order: number | null | undefined, additional: number | null | undefined): string {
  if (order === null || order === undefined) {
    return 'No additional order.';
  }
  if (order === 32 || order === 34 || (order >= 36 && order <= 39)) {
    return 'This order does not need an additional order.';
  }
  if (additional === null || additional === undefined) {
    if (order === 13) {
      return 'No distance is written, so the federation attempts to keep a distance of 5.';
    }
    return 'No additional order is written.';
  }
  if (order === 11 || order === 12 || order === 31 || order === 33) {
    return TROOP_FILTERS[additional] ?? `Additional order ${additional}.`;
  }
  if (order >= 21 && order <= 24) {
    return STRATEGIC_SEQUENCES[additional] ?? `Additional order ${additional}.`;
  }
  if (order === 13) {
    return `Keep a distance of ${additional} coordinates from the enemy.`;
  }
  if ((order >= 41 && order <= 48) || (order >= 51 && order <= 58)) {
    return `Follow leading federation ${additional}.`;
  }
  return `Additional order ${additional}.`;
}

export function formationHelp(formation: number | null | undefined): string {
  if (formation === null || formation === undefined) {
    return 'No formation is written.';
  }
  return FORMATIONS[formation] ?? `Formation ${formation}.`;
}

export function conditionHelp(condition: number | null | undefined): string {
  if (condition === null || condition === undefined) {
    return 'No alternative condition is written.';
  }
  if (condition >= 1 && condition <= 25) {
    return `Beginning of battle round ${condition}.`;
  }
  return CONDITIONS[condition] ?? `Condition ${condition}.`;
}

export function coordinateHelp(label: string, point: { x: number | null; y: number | null } | null | undefined): string {
  if (!point || point.x === null || point.y === null) {
    return `${label}: none.`;
  }
  return `${label}: ${point.x}/${point.y}.`;
}

export type TroopFamily = 'infantry' | 'cavalry' | 'artillery';

export interface OrderIntentInput {
  order: number | null;
  additionalOrder: number | null;
  formation: number | null;
  destination1: { x: number | null; y: number | null } | null;
  destination2: { x: number | null; y: number | null } | null;
  troopFamily?: TroopFamily;
}

export function orderChoiceDetail(order: number): string {
  return orderHelp(order).description;
}

export function orderChoiceWarning(order: number, family: TroopFamily | null): string | null {
  if ((order === 11 || order === 12) && family === 'cavalry') {
    return 'Cavalry given this order will look for new targets and could be wiped out. Order 31 keeps them nearer the defence.';
  }
  if (order === 13 && family === 'artillery') {
    return 'Artillery given staged retreat will not fire, even if it stays still for a full turn.';
  }
  if ((order === 11 || order === 12) && family !== 'cavalry') {
    return order === 12
      ? 'This federation will march toward any sighted enemy it is ordered to attack.'
      : 'This federation will attack any matching enemy it can reach, then look for another target.';
  }
  return null;
}

export function additionalChoiceWarning(order: number, additional: number): string | null {
  if (order === 11 || order === 12 || order === 31 || order === 33) {
    if (additional === 0 || additional === 29) {
      return 'This attacks every troop type.';
    }
    if (additional === 30) {
      return 'This ignores every troop type, so the federation will not attack.';
    }
  }
  return null;
}

export function orderIntentSentence(input: OrderIntentInput): string {
  const order = input.order ?? 0;
  const help = orderHelp(order);
  const formation = formationPhrase(input.formation);
  const destination = destinationPhrase(order, input.destination1, input.destination2);
  const additional = additionalPhrase(order, input.additionalOrder);
  const warning = orderChoiceWarning(order, input.troopFamily ?? null);
  const parts = [`${help.name}${additional}`, formation, destination].filter((part) => part.length > 0);
  const sentence = parts.join(', ') + '.';
  return warning ? `${sentence} ${warning}` : sentence;
}

export function alternativeOrderSentence(
  condition: number | null,
  order: number | null,
  additionalOrder: number | null,
  formation: number | null,
  destination1: { x: number | null; y: number | null } | null,
  destination2: { x: number | null; y: number | null } | null,
  troopFamily?: TroopFamily,
): string | null {
  if (condition === null && order === null) {
    return null;
  }
  const when = condition === null ? 'If the alternative condition is met' : `If ${lowerFirst(conditionHelp(condition).replace(/\.$/, ''))}`;
  if (order === null) {
    return `${when}, no alternative order is written.`;
  }
  return `${when}, ${orderIntentSentence({
    order,
    additionalOrder,
    formation,
    destination1,
    destination2,
    troopFamily,
  })}`;
}

function additionalPhrase(order: number, additional: number | null): string {
  if (!orderNeedsAdditional(order)) {
    return '';
  }
  if (additional === null) {
    return order === 13 ? ', keeping 5 coordinates' : ', with no additional order';
  }
  if (order === 11 || order === 12 || order === 31 || order === 33) {
    return `, attacking ${additionalOrderHelp(order, additional)}`;
  }
  if (order >= 21 && order <= 24) {
    return `, using ${additionalOrderHelp(order, additional)}`;
  }
  if (order === 13) {
    return `, keeping ${additional} coordinates`;
  }
  if ((order >= 41 && order <= 48) || (order >= 51 && order <= 58)) {
    return ` ${additional}`;
  }
  return `, additional order ${additional}`;
}

function formationPhrase(formation: number | null): string {
  if (formation === null) {
    return 'with no formation written';
  }
  if (formation === 0) {
    return 'keeping formation 0';
  }
  if (formation === 1) {
    return 'in column';
  }
  if (formation === 2) {
    return 'in line';
  }
  if (formation === 3) {
    return 'skirmishing';
  }
  if (formation === 4) {
    return 'in square';
  }
  return `in formation ${formation}`;
}

function destinationPhrase(
  order: number,
  destination1: { x: number | null; y: number | null } | null,
  destination2: { x: number | null; y: number | null } | null,
): string {
  const first = pointText(destination1);
  const second = pointText(destination2);
  if (order === 0 || order === 4) {
    return first ? `holding toward ${first}` : 'staying on its current position';
  }
  if (!first) {
    return 'no destination is written, so it stays on its current position';
  }
  if (second) {
    return `marching toward ${first}, then ${second}`;
  }
  return `marching toward ${first}`;
}

function pointText(point: { x: number | null; y: number | null } | null): string | null {
  if (!point || point.x === null || point.y === null) {
    return null;
  }
  return `${point.x}/${point.y}`;
}

function lowerFirst(text: string): string {
  return text.length ? text[0].toLowerCase() + text.slice(1) : text;
}
