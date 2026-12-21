# Silent Misses

A concept demo for [Restless](https://www.restless.ai). Not a real Restless feature.

**Try it: https://aerdman1.github.io/restless-silent-misses-demo/**

Some APIs answer 200 OK even when they ignored a field the agent sent. An agent asks for a label with a signature, uses a field name the API doesn't know, and gets a label with no signature. Nothing failed, so nobody finds out.

The fix is to check an agent's request against the API's spec before anything runs. If a field is wrong, the agent gets the right names and tries again.

[Stripe](https://docs.stripe.com/changelog/2011-06-21/exceptions-unrecognized-api-parameters) has done this since 2011. But turning it on for everyone can break code that works today. The idea here is to do it for agents only.

## The test

Haiku 5.5, Sonnet 5.6 and Opus 5.6 each got label-buying jobs and one HTTP tool, on a pretend shipping API. A run counts as right only if the label has what the person asked for.

| | Right, with old docs | Right, with no docs | Bought a wrong label |
|---|---|---|---|
| No check | 0 of 36 | 10 of 36 | 58 of 72 |
| A note in the reply | 18 of 36 | 25 of 36 | 57 of 72 |
| Check first | 36 of 36 | 33 of 36 | 0 of 72 |

With a note, 33 agents got it right only after buying a wrong label first. With the check on, the 3 that weren't right bought nothing.

Two more groups:

- **Current docs, 72 runs.** No agent bought a wrong label, with or without the check. So this is for agents that have old docs, or never read them.
- **No docs, check first, 36 runs.** The agent was also told that a wrong field is never ignored. 35 were right. The other sent an empty request, which the check can't catch.

It's a small test: one pretend API, old docs written for the test, and only Claude models. It doesn't show how often this happens in real traffic.

Real APIs do it too. [Ask GitHub for issues with `status=closed`](https://api.github.com/repos/cli/cli/issues?status=closed&per_page=3) and it answers 200 with open ones, because the field is called `state`.

## Files

- `api.js`: the pretend API and the check
- `runs.js`: every run
- `dashboard.js`, `tour.js`: the page and the guided tour
- `test/run.cjs`: runs the agents again

To run the page on your computer: `python3 -m http.server`, then open http://localhost:8000.
