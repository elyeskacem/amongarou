// Hands rooms and live play to the Worker, so both addresses share the same games.
export const onRequest = ({ request, env }) => env.GAME.fetch(request);
