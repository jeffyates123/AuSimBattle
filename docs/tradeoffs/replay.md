# Replay trade-offs

The replay is the screen that loads a results turn and steps through initial deployment and each battle round.

## Load

A results file supplies the rounds. The previous month’s setup supplies the battlefield. If that setup is missing, the replay still runs on a blank field of the same size.

**Load Turn** and **Setup** sit on the title row, above the chip buttons. **Setup** stays on that row and greys out when no setup is in memory. **Load Turn** reads a setup or replay file. A setup-only file opens the planner. A replay-only file stays on the replay. A file that holds both asks `Do you want setup SIM for this turn or Replay SIM from last turn`. The old **Load Setup** and **Load Replay** buttons are gone. Beside **Setup**, the screen shows a bold turn label such as `124 D Jan 1813`, not the file name. The board fits the browser window the same way as the planner. Laptop fits the 45 columns. Wide keeps 33-pixel cells and fills a wider window. Help keeps its 240-pixel side panel, and the board shrinks beside it.

When a results file holds more than one battle, the screen asks which battle to show.

## Map and chips

Chips use the same army colours and troop tints as the planner. **No**, **Ty**, **EF**, **Ord**, and **Form** change the chip text. Flight prints as flight.

**Hide**, **Rg**, **Move**, **Tips**, **Path**, **Zoom**, **Help**, and **Num** match the planner where the replay can support them. **Rg** and **Move** turn each other off so the map stays readable. **Tips** starts off. **Path** starts off and uses the same stored choice as the planner **Movement path** setting. With **Path** on and no federation chosen, the map says `Click a federation`. Click or hover a federation to draw its squares from initial deployment through the current round. The overlay uses the live cell size, so the path sits on those squares when the rows shrink. Combat marks show who is firing, who is fired on, and who is in hand-to-hand, either for the hovered federation or for every federation. **All Combat** still shows those tags. **Num** shows or hides height numbers and keeps the same stored choice as the planner. **Zoom** asks for a rectangle, then shows only that rectangle. Press **Zoom**, then drag a rectangle on the map. **Z** toggles Zoom. **N** toggles Num. Left and Right step rounds. Space plays or pauses. **H**, **R**, **M**, and **T** match Hide, Rg, Move, and Tips. The title wraps so the left edge stays on screen.

## Range and march

**Rg** draws current army firing range. Firing range faces the enemy, the same way as the planner. Hover hides those army lines and shows only that federation: current range, a dashed range from the bound start, and bright hidden squares. **Move** draws a dashed orange army march from where the federations are now. Hover hides the army march and draws a solid gold march from the bound start.

Army march follows the current round so it stays with the chips. Hover march stays on the bound start so the player can compare where the federation could have gone with where it went.

A federation in flight uses 60 percent of its movement points in each half-round, so the round budget is twice that half-round amount. The overlay still uses ordinary any-direction reach. It does not force flight to move only backward.

The replay map marks fortress entrenchments from the planner launch and `ii` marks on the current results round. Those squares use the entrenchment march cost. Strategic points show `A1`–`B3` and the holding army. The round line shows only the army the setup turn was loaded for, as `Army A: Hold n/3, Taken n/3` or the same for Army B. Hold is that army’s own points. Taken is the enemy points that army stands on. The round line still shows a capture win at two own points and two enemy points. The winner stays on that line from the start when the file has one. A hand-to-hand ring is drawn only when both federations could stand on the other’s square.

## Help

Help starts off. **F1** toggles Help. Left and Right step rounds. Space plays or pauses. With Help on, click a federation to see the order and formation from the current round. On **Laptop** the Help panel text is smaller, and smaller again below 1100 pixels. The results listing does not print additional orders or destinations, so the panel cannot show those.

## What this screen does not do

The replay does not edit orders. It does not write a SIM sheet. It does not invent additional orders that the results turn never printed. It does not run combat. Capture win on the round line is a hold count, not a resolved battle result.
