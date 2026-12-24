## Worker routines

Files contained in this folder are executed inside separate worker-like node server (or servers) allowing
horizontal scaling of game-controlling part.

Worker instance is a separate application that connects to redis server and listens to what's happening in queues
and updates game states as required. Worker files should not be imported in `server` folder.

Game and round state managers are expected to be synchronous. All asynchronicity should happen between requests
and reaction triggers in external code.

Game and round state managers are subjects to rewrite in rust/wasm if further speed up is required.
