# Planner trade-offs

The planner is the screen that loads a battlefield setup, places federations, writes SIM orders, and saves a SIM sheet.

## Load and drafts

A setup is loaded from a `.txt` or `.pdf` turn. A matching SIM sheet can fill the sheet. A stored draft can restore the last placements and orders.

The planner keeps setup and replay in memory together. Loading a new setup clears the previous replay, then looks for that setup’s next-month results file. That keeps opponent fill tied to the battle that belongs to the loaded setup.

Replay fill places unplaced opposing federations from the replay initial deployment. A federation that already has a planner placement keeps that placement. If the opposing army has a stored draft, the draft is loaded first and the replay fills only what is still unplaced. The fill runs once for that load, so removing a filled federation does not put it back on the next army switch. Those fills stay in memory until that army is edited, so examining the opponent does not rewrite the player’s draft.

## Placement and selection

Federations are placed from the tray onto the setup zone. One federation occupies a start square. Destination squares may hold several chips. The map starts on **XY**. The current coordinate field in the orders bar is gently highlighted, starting with **XY** and moving to **D1**, **D2**, **AD1**, or **AD2** when that view is chosen. **AD1** and **AD2** also draw a soft dotted line around that field and around every federation that has that alternative destination assigned. **D1**, **D2**, **AD1**, and **AD2** show that destination when it is set. A federation with no value for the selected destination stays shown on the last filled square earlier in **XY**, **D1**, **D2**, **AD1**, **AD2**, slightly faded. A blank **D1** still shows **XY**, even if **D2** is filled, so a previous **AD1** does not sit on another federation’s **D1**. Other chip buttons change the chip text and leave the chips on that last coordinate view.

Shift-click selects a tray range or a map box. Ctrl-click adds or removes one own federation. A click on a map square with no federation clears the federation selection. Dragging one chip in a map selection of more than one moves the whole group by the same offset. The drag image shows that whole group. Right-click an editable order button, including **XY**, **Ord**, **D1**, and **AD2**, to open **Clear this fed** and **Clear all feds**. **Clear this fed** clears that value on the selected federation. **Clear all feds** clears that same value on every own federation. Group settings write one value onto the selection. Follow orders still skip giving a federation itself as the leader.

**Zoom** asks for a rectangle and enlarges those cells. The older **Set-up** crop of the setup zone was replaced so the player can inspect any part of the field. **100% Wd** fits the board to the window width and leaves cell height unchanged. On a wide screen that widens the cells. On a laptop it shrinks them so the 45 columns stay on screen. A window already narrower than the usual board starts in that fitted width. **50% Wd** returns the usual 33×22 cells. **Save SIM** through **Clear All** sit in three lines on the Header sheet, to the right of the deployment area, all the same width, and the Header box keeps its usual height. The bold turn label sits on the right of the title bar.

**Undo** sits under **RG**. **Help** sits under **Tips**. Undo reverses the last change to a federation order row, including place, move, remove, battalion group, destinations, and group writes. A settings walk is one undo step. Repeated **Undo**, or **Ctrl+Z**, walks back through earlier changes. **Ctrl+Y** redoes the last undo. A new order change after an undo clears the redo history. View controls such as **Tips**, **Help**, and chip display do not create an undo step.

## Orders

Right-click opens settings. **Ctrl+C** copies one selected own federation. The copy stays until the next **Ctrl+C**. **Ctrl+V** pastes onto the selected federation or federations. Paste writes the order-row fields except **XY**, **D1**, **D2**, **AD1**, and **AD2**. Those coordinates stay as they are. An empty copied order field clears that field on the target. A field the target cannot use is left unchanged. If the copied order cannot take its additional order, that pair stays as it was.

Choosing a settings field walks the later fields in order. **Apply changes** appears only after that walk has written a different order-row value. It keeps the choices so far and stops. **Cancel** closes the current list without writing that field.

Order, additional order, formation, start attack, and alternative condition open a list of allowed codes with a short name. With **Help** on, an order row also shows the full rules sentence, so Attack if in Reach can be told from Attack on Sight before the code is written, and cavalry on 11 or 12, artillery on 13, and additional orders 0, 29, and 30 show a hint on that row. Help stays available beside the list, and hovering a row fills the Help panel with that choice.

A line under the map writes the selected federation’s order as one sentence, including additional order, formation, and destination. An alternative order is written as one sentence, such as `If beginning of battle round 12, Staged Retreat, keeping 5 coordinates`.

Paint settings writes one field at a time and does not walk the later fields. Painting an order that needs an additional order asks for that additional order first. Follow orders 41–48 and 51–58 write the leader’s **Fed No** as the additional order. The planner first looks at the setup square that order needs, facing the enemy: 55 takes the federation directly in front. If that square is empty, the next click selects the leader.

## Range and march

**RG** draws each army’s firing range and a dashed orange army march. Hover hides those army lines and shows only the hovered federation: firing range, bright squares hidden by line of sight, and a solid gold march.

March uses terrain costs, climb cost, and full movement for orders 13 and 34. Those orders are a controlled withdrawal, not flight. Fire, dig, and pontoon orders still march to the work or firing square.

Line of sight follows the Strategikon: woods and villages block, bushes add blockage, a ridge blocks only when it is more than one level above both ends, and a fortress wall counts as height +5.

## What this screen does not do

The planner does not run the simulated battle. It does not show half-round combat. Copy and paste leave the start square unchanged. Enemy chips stay read-only. Help still starts off, and the order list then shows the short names without the rules sentence.
