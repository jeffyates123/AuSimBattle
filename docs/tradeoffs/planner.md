# Planner trade-offs

The planner is the screen that loads a battlefield setup, places federations, writes SIM orders, and saves a SIM sheet.

## Load and drafts

A setup is loaded from a `.txt` or `.pdf` turn. A matching SIM sheet can fill the sheet. A stored draft can restore the last placements and orders.

The planner keeps setup and replay in memory together. Loading a new setup clears the previous replay, then looks for that setup’s next-month results file. That keeps opponent fill tied to the battle that belongs to the loaded setup.

Replay fill places unplaced opposing federations from the replay initial deployment. A federation that already has a planner placement keeps that placement. If the opposing army has a stored draft, the draft is loaded first and the replay fills only what is still unplaced. The fill runs once for that load, so removing a filled federation does not put it back on the next army switch. Those fills stay in memory until that army is edited, so examining the opponent does not rewrite the player’s draft.

## Placement and selection

Federations are placed from the tray onto the setup zone. One federation occupies a start square. Destination squares may hold several chips.

Shift-click selects a tray range or a map box. Ctrl-click adds or removes one own federation. Group settings write one value onto the selection. Follow orders still skip giving a federation itself as the leader.

**Zoom** asks for a rectangle and enlarges those cells. The older **Set-up** crop of the setup zone was replaced so the player can inspect any part of the field.

## Orders

Right-click opens settings. A single federation can **Copy + Paint all orders**. Copy writes Start, Order, Additional Order, Formation, and the alternative fields. Battalion group, start square, and destinations stay. A field the target cannot use is left unchanged. If the copied order cannot take its additional order, that pair stays as it was.

Choosing a settings field walks the later fields in order. **Apply** keeps the choices so far and stops. **Cancel** closes the current list without writing that field.

Order, additional order, formation, start attack, and alternative condition open a list of allowed codes with a short name. An order row also shows the full rules sentence, so Attack if in Reach can be told from Attack on Sight before the code is written. Cavalry on 11 or 12, artillery on 13, and additional orders 0, 29, and 30 show a hint on that row. Help stays available beside the list, and hovering a row fills the Help panel with that choice.

A line under the map writes the selected federation’s order as one sentence, including additional order, formation, and destination. An alternative order is written as one sentence, such as `If beginning of battle round 12, Staged Retreat, keeping 5 coordinates`.

Paint settings writes one field at a time and does not walk the later fields. Painting an order that needs an additional order asks for that additional order first.

## Range and march

**RG** draws each army’s firing range and a dashed orange army march. Hover hides those army lines and shows only the hovered federation: firing range, bright squares hidden by line of sight, and a solid gold march.

March uses terrain costs, climb cost, and full movement for orders 13 and 34. Those orders are a controlled withdrawal, not flight. Fire, dig, and pontoon orders still march to the work or firing square.

Line of sight follows the Strategikon: woods and villages block, bushes add blockage, a ridge blocks only when it is more than one level above both ends, and a fortress wall counts as height +5.

## What this screen does not do

The planner does not run the simulated battle. It does not show half-round combat. It does not copy destinations with **Copy + Paint**. Enemy chips stay read-only. Help still starts off; the order list itself carries the rules sentence even when Help is closed.
