# Tougher rookies in a squadron duel

Spec: `docs/superpowers/specs/2026-12-21-squadron-duel-design.md` §4.1; the owner's of 25 December: a good pilot wins about
96% of rookie duels, where duels are meant to be won about 70% of the time by a good hand.

1. Find what makes a good hand's rookie duel so sure: who deals the damage, when, and where the rookies are looking.
2. Try flying changes in the sim, 288 duels a figure on GitHub: breaking away under fire, closing ranks after a loss,
   turning on a chaser, dodging sooner and longer.
3. Build the one that parts a good hand from an average one, as numbers of a dodge of their own (`wing.js`), for rookies
   in a duel only. Tests first: when they break, what they do not notice, who flies so.
4. Measure every roster and hand; tighten the test on the good hand's rookie duels to the new rate.
5. Spec, backlog, changelog, `docs/verify`, review.
