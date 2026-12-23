# Admin trade-offs

`/admin` lists battles stored by the beta server.

The page is a local list of stored setup and results copies. It uses the same Help button as the other screens. It does not edit a battle, restore a draft, or open the planner.

Stored copies start after a production build and the server. A development serve does not write those copies. That keeps day-to-day planner work from filling the store, and it means `/admin` is empty until a built app has loaded a turn.
