// ---------- feel/voice-draws: each voice's own stream of draws, forked by its name ----------

import type { Randomness } from '../generative/randomness/index.ts';

// Each voice draws from its own fork, named by the voice, so a voice added changes no other's draws. A voice's fork is
// made once and drawn on, so it goes on from one call to the next instead of starting over.
export class VoiceDraws {
  readonly #randomness: Randomness;
  readonly #voices = new Map<string, Randomness>();

  constructor(randomness: Randomness) {
    this.#randomness = randomness;
  }

  of(voice: string): Randomness {
    const known = this.#voices.get(voice);
    if (known !== undefined) {
      return known;
    }
    const forked = this.#randomness.fork(`voice:${voice}`);
    this.#voices.set(voice, forked);
    return forked;
  }
}
