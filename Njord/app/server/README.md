## Server routines

This folder contains files that are executed in server threads, serving players. These threads do not do any game
related calculations and only support websocket-related things like connection/reconnection, authentication and
lightweight player-related functionality.

This folder should not import anything from `worker` folder and should communicate with workers only
through redis queues.
